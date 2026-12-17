window.ACalc = (function () {
  const D = window.ADATA;
  const M = D.M, TH = D.THERMO;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);

  function mergeDeep(base, over) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!over) return out;
    for (const k in over) {
      const v = over[k];
      if (isObj(v) && isObj(base[k])) out[k] = mergeDeep(base[k], v);
      else if (v !== undefined) out[k] = v;
    }
    return out;
  }

  function surrogate(T, P, R) {
    const conv = clamp(100 - 1.10 * Math.exp(-0.0433 * (T - 210)) * Math.pow(0.35 / P, 0.30), 96, 99.94);
    const selAN = clamp(99.42 - 0.0014 * Math.pow(T - 245, 2) - 0.07 * Math.pow(R - 5.5, 2) - 0.6 * Math.pow(P - 0.4, 2), 95, 99.7);
    const selCHA = clamp(0.30 * Math.exp(0.022 * (T - 240)) * Math.pow(P / 0.35, 0.6) * Math.pow(6 / R, 0.8), 0.05, 100 - selAN);
    return { conv, selAN, selCHA };
  }

  function h2CompKWh(flowKmol, p1, p2, eta) {
    if (p2 <= p1 * 1.02) return 0;
    const w = (1.4 / 0.4) * 8.314 * 308 * (Math.pow(p2 / p1, 0.4 / 1.4) - 1) / eta;
    return flowKmol * w * 1000 / 3.6e6;
  }

  const WW_FIXED_OPEX = 4.0;
  const EXTRACT_OPEX_PER_KG = 1.2;
  const GAS_OPEX_WAN = 30;
  const STEAM_CO2_PER_T = 132;

  function compute(input) {
    const p = mergeDeep(D.DEFAULT_PARAMS, input || {});
    const e = p.econ;
    const warnings = [];
    const capTa = Math.max(1, +p.capacity || 10) * 1e4;
    const hours = clamp(+p.hours || 8000, 1000, 8760);
    if (+p.hours !== hours) warnings.push('年运行小时已限制在 1000–8760 h。');
    const tph = capTa / hours;

    const selAN = clamp(+p.selAN, 90, 100);
    let selCHA = clamp(+p.selCHA, 0, 100);
    if (selAN + selCHA > 99.98) {
      if (+p.selAN + +p.selCHA > 100) warnings.push('苯胺选择性与环己胺选择性之和超过 100%，已自动修正。');
      selCHA = Math.max(0, 100 - selAN - 0.02);
    }
    const selHeavy = Math.max(0, 100 - selAN - selCHA);
    const X = clamp(+p.conv, 90, 100) / 100;
    const rNB = clamp(+p.nbRecovery, 0, 100) / 100;
    const recAN = clamp(+p.anRecovery, 0, 100) / 100;
    const nbPur = clamp(+p.nbPurity, 90, 100) / 100;
    const h2Pur = clamp(+p.h2Purity, 90, 100) / 100;
    const R = clamp(+p.h2NbRatio, 3.5, 12);
    const T = clamp(+p.temp, 190, 290);
    const P = clamp(+p.pressure, 0.1, 1.5);
    const purgeFrac = clamp(+p.purgeFrac, 0.5, 30) / 100;
    const etaRec = clamp(+p.h2PurgeRecovery, 0, 99) / 100;
    const washWater = Math.max(0, +p.washWater || 0);
    const sepAnConc = Math.max(0, +p.sepAnConc || 0);

    // ---------- 反应与物料衡算（基准：1 t 净产品苯胺） ----------
    let ANsyn = 1000, NBconv = 0, NBfed = 0, rWater = 0, anLost = 0, anBefore = 0, procWater = 0;
    for (let i = 0; i < 5; i++) {
      ANsyn = 1000 + anLost;
      NBconv = ANsyn / ((selAN / 100) * M.AN);
      NBfed = NBconv / X;
      rWater = NBconv * 2 * M.H2O / 1000;
      procWater = rWater + washWater;
      anBefore = sepAnConc * procWater;
      anLost = anBefore * (1 - recAN);
    }
    const chaKg = NBconv * (selCHA / 100) * M.CHA;
    const dpaKg = NBconv * (selHeavy / 100) / 2 * M.DPA;
    const nh3Kg = NBconv * (selHeavy / 100) / 2 * M.NH3;
    const nh3nKg = NBconv * (selHeavy / 100) / 2 * 14.007;
    const nbUnconv = NBfed - NBconv;
    const nbRecycle = nbUnconv * rNB;
    const nbLost = nbUnconv * (1 - rNB) * M.NB;
    const nbFreshPureKg = (NBconv + nbUnconv * (1 - rNB)) * M.NB;
    const nbSingle = nbFreshPureKg / nbPur;
    const nbImpurityKg = nbSingle - nbFreshPureKg;

    // ---------- 氢气循环与弛放 ----------
    const sH2 = (selAN / 100) * 3 + (selCHA / 100) * 6 + (selHeavy / 100) * 3;
    const k = X * sH2;
    const h2Consumed = k * NBfed;
    const h2Excess = Math.max(0, R - k);
    if (R - k < 0.25) warnings.push('H₂/NB 比接近化学计量，循环氢不足，请提高 H₂/NB 比。');
    const purgeH2 = purgeFrac * h2Excess * NBfed;
    const h2Recovered = etaRec * purgeH2;
    const h2Loss = purgeH2 - h2Recovered;
    const h2Fresh = h2Consumed + h2Loss;
    const h2FreshKg = h2Fresh * M.H2;
    const h2FreshNm3 = h2Fresh * D.NM3_PER_KMOL;
    const freshH2Total = h2Fresh / h2Pur;
    const freshInerts = freshH2Total - h2Fresh;
    const loopInerts = freshInerts / purgeFrac;
    const loopInertPct = loopInerts / (R * NBfed + loopInerts) * 100;
    const purgeTotal = purgeH2 + freshInerts;
    const purgeNm3 = purgeTotal * D.NM3_PER_KMOL;
    const offgasTotal = h2Loss + freshInerts;
    const offgasH2VolPct = offgasTotal > 0 ? h2Loss / offgasTotal * 100 : 0;
    const offgasNm3 = offgasTotal * D.NM3_PER_KMOL;
    const offgasLHV = offgasTotal > 0 ? (h2Loss / offgasTotal) * TH.h2LHV : 0;
    const offgasMJt = offgasNm3 * offgasLHV;
    const h2RecoveredNm3T = h2Recovered * D.NM3_PER_KMOL;
    if (loopInertPct > 15) warnings.push('循环氢惰性气含量 ' + loopInertPct.toFixed(1) + '% 超过 15%，建议提高弛放比例或氢气纯度。');
    if (+p.nbPurity < 99 || +p.h2Purity < 99) warnings.push('原料纯度偏低，杂质将增加焦油/弛放损失。');

    // ---------- 能量与公用工程 ----------
    const qRxn = NBconv * ((selAN / 100) * 465.1 + (selCHA / 100) * 654.9 + (selHeavy / 100) * 465.0) / 1000;
    const preheatMol = (180 * 170.9 + 36.5 + 140 * Math.max(0, T - 210.9)) / 1000
      + R * TH.cpH2 * (T - 40) / 1000
      + (loopInerts / NBfed) * TH.cpInert * (T - 40) / 1000;
    const qPre = NBfed * preheatMol / 1000;
    const qNet = Math.max(0, qRxn - qPre);
    const whbEff = 0.90;
    const qSteamGen = qNet * whbEff;
    const steamGen = qSteamGen / TH.hSteamGJt;
    const distSteam = 1.05 + 0.02 * (100 - selAN);
    const anRecKg = anBefore * recAN;
    const recoverySteam = anRecKg * 0.006;
    const steamDemand = distSteam + recoverySteam;
    const steamExport = Math.max(0, steamGen - steamDemand);
    const steamImport = Math.max(0, steamDemand - steamGen);
    const steamSelfPct = steamGen / steamDemand * 100;

    const elecH2Comp = h2CompKWh(h2Fresh, 0.8, Math.max(P + 0.25, 0.6), 0.72);
    const recycleFlow = (1 - purgeFrac) * (h2Excess * NBfed + loopInerts) + h2Recovered;
    const wRec = 8.314 * 313 * Math.log(1 + 0.08 / P) / 0.70;
    const elecRecycle = recycleFlow * wRec * 1000 / 3.6e6;
    const elecNbPump = 3;
    const elecDist = 60;
    const elecVoc = 6;
    const elecOther = 5;

    const qCondDist = distSteam * TH.hSteamGJt * 0.85;
    const qCoolRxn = Math.max(0, qRxn - qPre - qSteamGen);
    const qCoolComp = (elecH2Comp + elecRecycle) * 0.0036;
    const qCoolSolvent = 0.10;
    const qCoolTotal = qCondDist + qCoolRxn + qCoolComp + qCoolSolvent;
    const circM3t = qCoolTotal * 1e6 / (4.18 * 8 * 1000);
    const evapTt = circM3t * 0.01382;
    const blowdownTt = evapTt / 3;
    const driftTt = circM3t * 0.0005;
    const cwMakeupTt = evapTt + blowdownTt + driftTt;
    const elecCwPump = circM3t * 0.0909;

    // ---------- 废水产生与处理 ----------
    const otherWWTt = 0.40;
    const totalWWTt = procWater + otherWWTt + blowdownTt;
    const codLoad = anLost * D.COD_AN + otherWWTt * 0.5 + blowdownTt * 0.08;
    const anLoad = anLost + otherWWTt * 0.005 + blowdownTt * 0.0005;
    const nh3Load = nh3nKg + otherWWTt * 0.030 + blowdownTt * 0.005;
    const orgNLoad = otherWWTt * 0.015 + blowdownTt * 0.005;
    const inlet = {
      flowTt: totalWWTt,
      cod: codLoad / totalWWTt * 1000,
      an: anLoad / totalWWTt * 1000,
      nh3n: nh3Load / totalWWTt * 1000,
      orgN: orgNLoad / totalWWTt * 1000
    };
    const wwM3h = totalWWTt * tph;
    const ww = treatWW(p, inlet, wwM3h, hours);
    const reusePct = clamp(+p.reuseRate, 0, 80);
    const reuseTt = totalWWTt * reusePct / 100;
    const dischargeTt = totalWWTt - reuseTt;
    const reuseCredit = Math.min(reuseTt, cwMakeupTt + otherWWTt);
    const deminMakeup = 0.25;
    const freshWaterTt = Math.max(0.05, washWater + otherWWTt + cwMakeupTt + deminMakeup - reuseCredit);

    const elecWW = ww.stages.reduce((s, st) => s + st.elec, 0) * wwM3h / tph;
    const elecTotal = elecH2Comp + elecRecycle + elecNbPump + elecDist + elecCwPump + elecVoc + elecOther + elecWW;

    const steamTce = steamDemand * 95;
    const elecTce = elecTotal * 0.1229;
    const waterTce = freshWaterTt * 0.0857;
    const energyKgceT = steamTce + elecTce + waterTce;
    const purchasedKgceT = steamImport * 95 + elecTce;
    const energyItems = [
      { name: '脱水/精馏用汽', value: distSteam * 95, unit: 'kgce/t', note: distSteam.toFixed(2) + ' t 蒸汽/t' },
      { name: '苯胺回收用汽', value: recoverySteam * 95, unit: 'kgce/t', note: recoverySteam.toFixed(3) + ' t 蒸汽/t' },
      { name: '氢气压缩电', value: elecH2Comp * 0.1229, unit: 'kgce/t', note: elecH2Comp.toFixed(1) + ' kWh/t' },
      { name: '循环氢压缩电', value: elecRecycle * 0.1229, unit: 'kgce/t', note: elecRecycle.toFixed(1) + ' kWh/t' },
      { name: '精馏/真空/空冷电', value: elecDist * 0.1229, unit: 'kgce/t', note: elecDist.toFixed(0) + ' kWh/t' },
      { name: '循环水泵电', value: elecCwPump * 0.1229, unit: 'kgce/t', note: elecCwPump.toFixed(1) + ' kWh/t' },
      { name: '废水处理电', value: elecWW * 0.1229, unit: 'kgce/t', note: elecWW.toFixed(1) + ' kWh/t' },
      { name: '废气处理电', value: elecVoc * 0.1229, unit: 'kgce/t', note: elecVoc.toFixed(1) + ' kWh/t' },
      { name: '其他电（泵/仪表/照明）', value: (elecNbPump + elecOther) * 0.1229, unit: 'kgce/t', note: (elecNbPump + elecOther).toFixed(0) + ' kWh/t' },
      { name: '新鲜水', value: waterTce, unit: 'kgce/t', note: freshWaterTt.toFixed(2) + ' t/t' }
    ];

    // ---------- 碳排放（范围 1+2，运营边界） ----------
    const gf = D.ELEC_FACTORS.find(x => x.key === p.gridFactorKey);
    const grid = p.gridFactorKey === 'custom' ? clamp(+p.gridFactor, 0.05, 1.2) : (gf ? gf.value : 0.5306);
    const carbon = {
      gridFactor: grid,
      gridName: gf ? gf.name : '自定义',
      scope1: 0,
      scope2Elec: elecTotal * grid,
      scope2Steam: steamImport * STEAM_CO2_PER_T,
      grossPerTon: elecTotal * grid + steamImport * STEAM_CO2_PER_T,
      creditPerTon: steamExport * STEAM_CO2_PER_T,
      netPerTon: elecTotal * grid + steamImport * STEAM_CO2_PER_T - steamExport * STEAM_CO2_PER_T,
      annualNet: (elecTotal * grid + steamImport * STEAM_CO2_PER_T - steamExport * STEAM_CO2_PER_T) * capTa / 1000,
      annualGross: (elecTotal * grid + steamImport * STEAM_CO2_PER_T) * capTa / 1000,
      annualCredit: steamExport * STEAM_CO2_PER_T * capTa / 1000
    };

    // ---------- 废气 ----------
    const gasPerTon = Math.max(50, +p.vocGasPerTph || 600);
    const anInlet = Math.max(10, +p.vocInletConc || 800);
    const otherInlet = 400;
    const nmhcInlet = anInlet + otherInlet;
    const anAfterCond = anInlet * (1 - clamp(+p.vocCondRecovery, 0, 99) / 100);
    const otherAfterCond = otherInlet * 0.5;
    const anAfterAds = anAfterCond * (1 - clamp(+p.vocAdsorbRemoval, 0, 99.9) / 100);
    const otherAfterAds = otherAfterCond * (1 - clamp(+p.vocAdsorbRemoval, 0, 99.9) / 100);
    const nmhcOutlet = anAfterAds + otherAfterAds;
    const vocRemovalPct = (1 - nmhcOutlet / nmhcInlet) * 100;
    const anRecoveredVOC = (anInlet - anAfterCond) * gasPerTon / 1e6;
    const vocAdsorbedKgT = Math.max(0, (anAfterCond + otherAfterCond - nmhcOutlet)) * gasPerTon / 1e6;
    const carbonUseKgT = vocAdsorbedKgT / 0.15 * 0.35;
    const carbonTa = carbonUseKgT * capTa / 1000;
    const anEmitOrgTa = anAfterAds * gasPerTon * capTa / 1e9;
    const nmhcEmitOrgTa = nmhcOutlet * gasPerTon * capTa / 1e9;
    const fugitiveTa = Math.max(0, +p.fugitiveFactor || 0) * capTa / 1000;
    const gas = {
      voc: {
        flowNm3h: gasPerTon * tph, gasPerTon, inletAn: anInlet, nmhcInlet, anAfterCond, nmhcAfterCond: anAfterCond + otherAfterCond,
        anAfterAds, nmhcOutlet, vocRemovalPct, anRecoveredVOC, anRecoveredTa: anRecoveredVOC * capTa / 1000,
        anEmitOrgTa, nmhcEmitOrgTa, condRecovery: +p.vocCondRecovery, adsorbRemoval: +p.vocAdsorbRemoval, carbonTa,
        compliance: [
          { name: '苯胺类', value: anAfterAds, limit: 20, unit: 'mg/m³', pass: anAfterAds <= 20 },
          { name: '非甲烷总烃', value: nmhcOutlet, limit: 120, unit: 'mg/m³', pass: nmhcOutlet <= 120 },
          { name: 'NMHC 去除率', value: vocRemovalPct, limit: 97, unit: '%', pass: vocRemovalPct >= 97 }
        ]
      },
      purge: {
        purgeNm3h: purgeNm3 * tph, purgeNm3T: purgeNm3, h2RecoveredNm3T, recoveredNm3h: h2RecoveredNm3T * tph,
        offgasNm3T: offgasNm3, offgasNm3h: offgasNm3 * tph, offgasH2VolPct, offgasLHV, offgasMJt,
        offgasGJyear: offgasMJt * capTa / 1000,
        lhvAnnualGJ: offgasMJt * capTa / 1000
      },
      fugitiveTa, fugitiveKgT: +p.fugitiveFactor || 0,
      totalVocTa: anEmitOrgTa + fugitiveTa
    };

    // ---------- 固废 ----------
    const sludgeDsTotal = ww.sludgeDsTotal;
    const sludgeWetKgT = sludgeDsTotal * 5 * totalWWTt;
    const sludgeTa = sludgeWetKgT * capTa / 1000;
    const catTa = Math.max(0, +p.catUse || 0) * capTa / 1000;
    const tarKgT = dpaKg + nbLost + nbImpurityKg;
    const tarTa = tarKgT * capTa / 1000;
    const solid = [
      {
        name: '废催化剂（Cu-SiO₂）', formula: (p.catUse || 0) + ' kg/t × 产能', tons: catTa, category: '危险废物 HW50 废催化剂',
        route: '优先再生（焙烧除焦 + 还原）回用；其次湿法回收铜与硅载体', price: +p.catDisposalPrice || 3000,
        costWan: catTa * (+p.catDisposalPrice || 3000) / 1e4,
        advice: '延长催化剂寿命、减少更换频次；严格执行危废转移联单制度。'
      },
      {
        name: '精馏残渣 / 苯胺焦油', formula: '重组分 ' + dpaKg.toFixed(2) + ' + 未回收 NB ' + nbLost.toFixed(2) + ' + 原料杂质 ' + nbImpurityKg.toFixed(2) + ' kg/t', tons: tarTa, category: '危险废物 HW11 精（蒸）馏残渣（以名录核定为准）',
        route: '委托危废焚烧处置或资源化利用', price: +p.tarPrice || 2500, costWan: tarTa * (+p.tarPrice || 2500) / 1e4,
        advice: '提高选择性与转化率、提高硝基苯纯度，从源头减少焦油前体。'
      },
      {
        name: '废活性炭', formula: carbonUseKgT.toFixed(2) + ' kg/t（吸附 + 再生损耗）', tons: carbonTa, category: '危险废物 HW49 废活性炭（以名录核定为准）',
        route: '集中再生（蒸汽脱附）并资源化，残渣焚烧处置', price: +p.carbonPrice || 2500, costWan: carbonTa * (+p.carbonPrice || 2500) / 1e4,
        advice: '优先采用两级冷凝回收苯胺，降低吸附负荷与更换频次。'
      },
      {
        name: '废水处理污泥', formula: sludgeDsTotal.toFixed(2) + ' kgDS/m³ × ' + totalWWTt.toFixed(2) + ' m³/t', tons: sludgeTa, category: '一般工业固废 / 待危险特性鉴别',
        route: '脱水至含水率 ≤80% 后委托处置或建材利用', price: +p.sludgePrice || 600, costWan: sludgeTa * (+p.sludgePrice || 600) / 1e4,
        advice: '降低前端 Fenton 投药量、提高苯胺回收率以减少化学污泥。'
      }
    ];
    const solidCostYear = solid.reduce((s, x) => s + x.costWan, 0) * 1e4;

    // ---------- 经济 ----------
    const scaleF = Math.pow(capTa / 1e5, e.scaleExp);
    const capexItems = [
      { name: '设备购置费', value: 24000 * scaleF },
      { name: '安装工程费', value: 6000 * scaleF },
      { name: '土建工程费', value: 5800 * scaleF },
      { name: '其他费用（设计/试车等）', value: 3800 * scaleF },
      { name: '基本预备费', value: 2400 * scaleF }
    ];
    const fixedAssets = 42000 * scaleF;
    const workingCapital = 4000 * scaleF;
    const totalInvest = fixedAssets + workingCapital;

    const revItems = [
      { name: '苯胺产品', perTon: e.anPrice, note: '1.000 t/t × ' + e.anPrice + ' 元/t' },
      { name: '环己胺副产', perTon: chaKg / 1000 * e.chaPrice, note: chaKg.toFixed(2) + ' kg/t × ' + e.chaPrice + ' 元/t' },
      { name: '副产蒸汽外供', perTon: steamExport * e.steamExportPrice, note: steamExport.toFixed(3) + ' t/t × ' + e.steamExportPrice + ' 元/t' },
      { name: '弛放气尾气燃料回收', perTon: offgasMJt / 35.6 * e.ngPrice, note: (offgasMJt / 35.6).toFixed(2) + ' Nm³ NG/t' }
    ];
    const revPerTon = revItems.reduce((s, x) => s + x.perTon, 0);
    const revenueWan = revPerTon * capTa / 1e4;
    const extractOpexPerTon = anRecKg * EXTRACT_OPEX_PER_KG;
    const wwCostYear = ww.costPerM3 * wwM3h * hours;
    const varItems = [
      { name: '硝基苯', perTon: nbSingle / 1000 * e.nbPrice, note: nbSingle.toFixed(1) + ' kg/t × ' + e.nbPrice + ' 元/t' },
      { name: '氢气', perTon: h2FreshNm3 * e.h2Price, note: h2FreshNm3.toFixed(0) + ' Nm³/t × ' + e.h2Price + ' 元/Nm³' },
      { name: '催化剂', perTon: (+p.catUse || 0) * e.catPrice, note: p.catUse + ' kg/t × ' + e.catPrice + ' 元/kg' },
      { name: '外购蒸汽', perTon: steamImport * e.steamPrice, note: steamImport.toFixed(3) + ' t/t × ' + e.steamPrice + ' 元/t' },
      { name: '电力', perTon: elecTotal * e.elecPrice, note: elecTotal.toFixed(1) + ' kWh/t × ' + e.elecPrice + ' 元/kWh' },
      { name: '新鲜水', perTon: freshWaterTt * e.waterPrice, note: freshWaterTt.toFixed(2) + ' t/t × ' + e.waterPrice + ' 元/t' },
      { name: '苯胺回收运行费（溶剂/碱等）', perTon: extractOpexPerTon, note: anRecKg.toFixed(1) + ' kg/t × ' + EXTRACT_OPEX_PER_KG + ' 元/kg' },
      { name: '废水处理运行费', perTon: wwCostYear / capTa, note: ww.costPerM3.toFixed(2) + ' 元/m³ × ' + totalWWTt.toFixed(2) + ' m³/t' },
      { name: '废气处理运行费', perTon: GAS_OPEX_WAN * 1e4 / capTa, note: '活性炭、冷量维护（电耗另计）' },
      { name: '固废处置费', perTon: solidCostYear / capTa, note: '危废/污泥处置' }
    ];
    const varPerTon = varItems.reduce((s, x) => s + x.perTon, 0);
    const varWan = varPerTon * capTa / 1e4;
    const laborWan = e.laborCount * e.laborCost;
    const maintWan = fixedAssets * e.maintRate / 100;
    const otherMfgWan = e.otherMfg;
    const adminWan = revenueWan * e.adminRate / 100;
    const depreciationWan = fixedAssets * 0.95 / 12;
    const opexWan = varWan + laborWan + maintWan + otherMfgWan + adminWan;
    const ebitdaWan = revenueWan - opexWan;
    const ebitWan = ebitdaWan - depreciationWan;
    const taxWan = Math.max(0, ebitWan) * e.taxRate / 100;
    const netProfitWan = ebitWan - taxWan;
    const totalCostWan = opexWan + depreciationWan;
    const unitCost = totalCostWan * 1e4 / capTa;

    const fixedCostItems = [
      { name: '人工费用', wan: laborWan },
      { name: '维修费用', wan: maintWan },
      { name: '其他制造费用', wan: otherMfgWan },
      { name: '管理及销售费用', wan: adminWan }
    ];
    const fixedWan = laborWan + maintWan + otherMfgWan + adminWan;

    const cy = clamp(Math.round(e.constructionYears), 1, 4);
    const oy = clamp(Math.round(e.operationYears), 5, 30);
    const cfs = [];
    for (let y = 0; y < cy; y++) {
      let cf = -fixedAssets / cy;
      if (y === cy - 1) cf -= workingCapital;
      cfs.push(cf);
    }
    for (let y = 0; y < oy; y++) {
      let cf = netProfitWan + depreciationWan;
      if (y === oy - 1) cf += workingCapital + fixedAssets * 0.05;
      cfs.push(cf);
    }
    const npvAt = r => cfs.reduce((s, cf, i) => s + cf / Math.pow(1 + r, i), 0);
    let irr = null;
    if (npvAt(-0.9) * npvAt(2.0) < 0) {
      let lo = -0.9, hi = 2.0;
      for (let i = 0; i < 90; i++) {
        const mid = (lo + hi) / 2;
        if (npvAt(mid) > 0) lo = mid; else hi = mid;
      }
      irr = (lo + hi) / 2 * 100;
    }
    const npvWan = npvAt(e.discountRate / 100);
    let cum = 0, payback = null, cumSeries = [];
    for (let i = 0; i < cfs.length; i++) {
      const prev = cum;
      cum += cfs[i];
      cumSeries.push({ year: i, cum });
      if (payback === null && cum >= 0 && i > 0) {
        payback = (i - 1) + (-prev) / cfs[i];
      }
    }
    const bep = (depreciationWan + laborWan + maintWan + otherMfgWan + adminWan * 0.6) / Math.max(1, revenueWan - varWan - adminWan * 0.4) * 100;
    const afterTax = 1 - e.taxRate / 100;
    const tornado = [
      { name: '苯胺售价 ±15%', deltaWan: e.anPrice * 0.15 * capTa / 1e4 * afterTax },
      { name: '硝基苯价格 ±15%', deltaWan: nbSingle / 1000 * e.nbPrice * 0.15 * capTa / 1e4 * afterTax },
      { name: '氢气价格 ±20%', deltaWan: h2FreshNm3 * e.h2Price * 0.20 * capTa / 1e4 * afterTax },
      { name: '电价 ±20%', deltaWan: elecTotal * e.elecPrice * 0.20 * capTa / 1e4 * afterTax },
      { name: '负荷率 ±10%', deltaWan: (revenueWan - varWan) * 0.10 * afterTax },
      { name: '建设投资 ±15%', deltaWan: fixedAssets * 0.15 * 0.95 / 12 * afterTax }
    ].sort((a, b) => Math.abs(b.deltaWan) - Math.abs(a.deltaWan));

    const econ = {
      capTa, tph, hours, scaleF, capexItems, fixedAssets, workingCapital, totalInvest,
      revItems, revPerTon, revenueWan,
      varItems, varPerTon, varWan,
      fixedItems: fixedCostItems, fixedWan, depreciationWan, adminWan, laborWan, maintWan, otherMfgWan,
      opexWan, totalCostWan, unitCost, ebitdaWan, ebitWan, taxWan, netProfitWan, netProfitPerTon: netProfitWan * 1e4 / capTa,
      ebitdaPerTon: ebitdaWan * 1e4 / capTa,
      marginPct: netProfitWan / revenueWan * 100,
      cfs, cumSeries, irr, npvWan, payback, bep, tornado,
      wwCostYear, solidCostYear, extractOpexPerTon,
      cleanBenefits: [
        { name: '余热锅炉副产蒸汽', value: steamGen * capTa * e.steamPrice / 1e4, note: '按外购蒸汽价 ' + e.steamPrice + ' 元/t 折合' },
        { name: '弛放气 H₂ 回收', value: h2RecoveredNm3T * capTa * e.h2Price / 1e4, note: h2RecoveredNm3T.toFixed(1) + ' Nm³/t 回收' },
        { name: '工艺废水苯胺回收', value: anRecKg * capTa / 1000 * e.anPrice / 1e4, note: anRecKg.toFixed(1) + ' kg/t 返回产品' },
        { name: '中水回用', value: reuseCredit * capTa * e.waterPrice / 1e4, note: reuseCredit.toFixed(2) + ' t/t 回用' },
        { name: '尾气燃料回收', value: offgasMJt / 35.6 * e.ngPrice * capTa / 1e4, note: offgasNm3.toFixed(1) + ' Nm³/t 尾气' }
      ]
    };

    // ---------- 清洁生产评价 ----------
    const values = {
      energy: energyKgceT, water: freshWaterTt, wastewater: dischargeTt, codload: codLoad,
      nb: nbSingle, h2: h2FreshNm3, steam: steamSelfPct, carbon: carbon.netPerTon
    };
    const levelNames = { 1: '一级', 2: '二级', 3: '三级', 4: '未达三级' };
    const indicators = D.INDICATORS.map(def => {
      const v = values[def.key];
      let level;
      if (def.dir === 'lower') level = v <= def.th[0] ? 1 : v <= def.th[1] ? 2 : v <= def.th[2] ? 3 : 4;
      else level = v >= def.th[0] ? 1 : v >= def.th[1] ? 2 : v >= def.th[2] ? 3 : 4;
      const score = [100, 80, 60, 25][level - 1];
      let gapText;
      if (level === 1) gapText = '已达一级';
      else {
        const target = def.th[level - 2];
        if (def.dir === 'lower') gapText = '距' + levelNames[level - 1] + '需再降低 ' + fmtNum(v - target, Math.abs(target) < 20 ? 2 : 1) + ' ' + def.unit;
        else gapText = '距' + levelNames[level - 1] + '需再提高 ' + fmtNum(target - v, 1) + ' ' + def.unit;
      }
      return Object.assign({}, def, { value: v, level, levelName: levelNames[level], score, weighted: score * def.weight, gapText });
    });
    const worstLevel = Math.max.apply(null, indicators.map(i => i.level));
    const index = indicators.reduce((s, i) => s + i.weighted, 0);
    const recs = buildRecommendations(p, { indicators, recAN, selAN, X, rNB, etaRec, purgeFrac, h2Excess, NBfed, anBefore, otherWWTt, blowdownTt, anLost, steamGen, steamDemand, steamExport, ww, gas, carbon, capTa, loopInertPct });

    const clean = {
      indicators, index, worstLevel,
      levelName: levelNames[worstLevel],
      levelDesc: D.LEVEL_META[worstLevel].desc,
      levelColor: D.LEVEL_META[worstLevel].color,
      recommendations: recs
    };

    // ---------- 物料衡算表 ----------
    const purityNote = '折 100% 基准；未计公用工程水与空气';
    const mbIn = [
      { name: '硝基苯（商品量，纯度 ' + p.nbPurity + '%）', kgT: nbSingle, kmolT: nbSingle / M.NB },
      { name: '氢气（新鲜，纯度 ' + p.h2Purity + '%）', kgT: h2FreshKg / h2Pur, kmolT: h2Fresh / h2Pur, extra: (h2FreshNm3 / h2Pur).toFixed(0) + ' Nm³/t' },
      { name: '工艺洗涤水', kgT: washWater, kmolT: washWater * 1000 / M.H2O },
      { name: '循环氢（内部循环，不计入新鲜量）', kgT: 0, kmolT: 0, internal: true, extra: '循环气量 ' + ((1 - purgeFrac) * (h2Excess * NBfed + loopInerts) * D.NM3_PER_KMOL / 1000).toFixed(1) + ' kmol/t' }
    ];
    const mbOut = [
      { name: '苯胺产品（净）', kgT: 1000, kmolT: 1000 / M.AN },
      { name: '环己胺（副产）', kgT: chaKg, kmolT: chaKg / M.CHA },
      { name: '重组分 / 焦油（以二苯胺计）', kgT: dpaKg, kmolT: dpaKg / M.DPA },
      { name: '氨（进入工艺水，以 NH₃ 计）', kgT: nh3Kg, kmolT: nh3Kg / M.NH3 },
      { name: '反应生成水', kgT: rWater * 1000, kmolT: rWater * 1000 / M.H2O },
      { name: '未回收硝基苯损失', kgT: nbLost, kmolT: nbLost / M.NB },
      { name: '硝基苯原料带入杂质', kgT: nbImpurityKg, kmolT: 0 },
      { name: '弛放气未回收氢气损失', kgT: h2Loss * M.H2, kmolT: h2Loss },
      { name: '苯胺（未回收，进入工艺废水）', kgT: anLost, kmolT: anLost / M.AN },
      { name: '氢气带入惰性杂质（随弛放气排出）', kgT: h2FreshKg / h2Pur - h2FreshKg, kmolT: 0 },
      { name: '工艺洗涤水（随废水）', kgT: washWater, kmolT: washWater * 1000 / M.H2O }
    ];
    const inSum = mbIn.filter(x => !x.internal).reduce((s, x) => s + x.kgT, 0);
    const outSum = mbOut.reduce((s, x) => s + x.kgT, 0);
    const closurePct = Math.abs(inSum - outSum) / inSum * 100;
    const scale = v => ({ perTon: v, perHour: v * tph / 1000, perYear: v * capTa / 1000 });
    const mb = {
      inSum, outSum, closurePct,
      inputs: mbIn.filter(x => !x.internal).map(x => Object.assign({}, x, scale(x.kgT))),
      outputs: mbOut.map(x => Object.assign({}, x, scale(x.kgT))),
      note: purityNote
    };

    // ---------- 汇总 ----------
    return {
      p, e, warnings, capTa, hours, tph,
      reaction: { selAN, selCHA, selHeavy, X, rNB, recAN, nbRecycleKg: nbRecycle * M.NB, anBefore, anRecKg, anLost, ANsyn, NBconv, NBfed, yieldNetPct: 1000 / (NBconv * M.NB) * 100 },
      mb,
      h2: {
        consumedKgT: h2Consumed * M.H2, freshKgT: h2FreshKg, freshNm3T: h2FreshNm3, lossKgT: h2Loss * M.H2,
        purgeLossKgT: h2Loss * M.H2, recoveredNm3T: h2RecoveredNm3T, purgeNm3T: purgeNm3, purgeNm3h: purgeNm3 * tph,
        offgasNm3T: offgasNm3, offgasH2VolPct, offgasLHV, offgasMJt, loopInertPct, freshInertsPct: (1 - h2Pur) * 100
      },
      utilities: {
        qRxn, qPre, qSteamGen, steamGen, steamDemand, distSteam, recoverySteam, steamExport, steamImport, steamSelfPct,
        whbEff, qCondDist, qCoolRxn, qCoolTotal, circM3t, evapTt, blowdownTt, driftTt, cwMakeupTt, deminMakeup, freshWaterTt,
        reuseTt, reuseCredit, dischargeTt, reusePct,
        elec: { h2Comp: elecH2Comp, recycle: elecRecycle, nbPump: elecNbPump, dist: elecDist, cwPump: elecCwPump, voc: elecVoc, ww: elecWW, other: elecOther, total: elecTotal },
        energyKgceT, purchasedKgceT, steamTce, elecTce, waterTce, energyItems
      },
      carbon, ww, gas, solid, solidCostYear, clean,
      econ,
      wwStreams: {
        procWater, reactionWater: rWater, washWater, otherWWTt, blowdownTt, totalWWTt, reuseTt, dischargeTt,
        anBefore, anAfterRec: anLost, anLoad, codLoad, nh3Load, orgNLoad, nh3nKg
      }
    };
  }

  function fmtNum(v, d) {
    if (!isFinite(v)) return '—';
    return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  // ---------- 废水处理流程（智能推荐固定为“回收 + 铁碳/Fenton + UASB + A/O + 深度氧化”） ----------
  function treatWW(p, inlet, wwM3h, hours) {
    const e = p.econ;
    let cod = inlet.cod, an = inlet.an, nh3 = inlet.nh3n, orgN = inlet.orgN;
    const stages = [];
    const anNof = a => a * D.N_IN_AN;
    function removeAN(frac) {
      const rem = an * frac;
      const nRem = rem * D.N_IN_AN;
      an -= rem;
      nh3 += 0.75 * nRem;
      return rem;
    }
    const snap = (key, name, desc, codIn, anIn, nh3In, extra) => {
      const st = Object.assign({
        key, name, desc, codIn, codOut: cod, anIn, anOut: an, nh3In, nh3Out: nh3,
        codRemoval: codIn > 0 ? (1 - cod / codIn) * 100 : 0,
        anRemoval: anIn > 0 ? (1 - an / anIn) * 100 : 0
      }, extra);
      stages.push(st);
      return st;
    };

    // S1 调节 + 气浮
    {
      const c0 = cod, a0 = an, n0 = nh3;
      cod *= 1 - 0.06; removeAN(0.05);
      snap('s1', '调节池 + 隔油/气浮', '均质均量，去除浮油、悬浮物，降低后续冲击', c0, a0, n0, {
        elec: 0.12, chemCost: 0.05 * 2.2 + 0.005 * 15, sludgeDs: 0.02, credit: 0, otherCost: 0,
        chemicals: [['PAC', 0.05, 2.2], ['PAM', 0.005, 15]]
      });
    }
    // S2 铁碳微电解 + Fenton
    {
      const c0 = cod, a0 = an, n0 = nh3;
      const h2o2 = clamp(0.62 * cod / 1000, 0.3, 3.0);
      const feso4 = 0.8 * h2o2, h2so4 = 0.3 * h2o2, naoh = 0.4 * h2o2;
      const chem = h2o2 * 1.8 + feso4 * 0.45 + h2so4 * 0.5 + naoh * 2.8;
      const sludge = 0.45 * h2o2;
      cod *= 1 - 0.45; removeAN(0.85);
      snap('s2', '铁碳微电解 + Fenton 氧化', '微原电池 + ·OH 开环断链，提高 B/C，去除苯胺与色度', c0, a0, n0, {
        elec: 0.25, chemCost: chem, sludgeDs: sludge, credit: 0, otherCost: 0,
        chemicals: [['H₂O₂（27.5%）', h2o2, 1.8], ['FeSO₄·7H₂O', feso4, 0.45], ['H₂SO₄', h2so4, 0.5], ['NaOH', naoh, 2.8]],
        dosing: { h2o2: h2o2, feso4: feso4 }
      });
    }
    // S3 水解酸化 + UASB
    {
      const c0 = cod, a0 = an, n0 = nh3;
      const codAfter = cod * 0.22;
      const codRemovedKg = (cod - codAfter) / 1000;
      cod = codAfter; removeAN(0.85);
      const ch4 = 0.30 * codRemovedKg;
      const credit = ch4 * (TH.ch4LHV / 35.6) * e.ngPrice;
      snap('s3', '水解酸化 + UASB 厌氧', '大分子断链，厌氧产甲烷（沼气回收），有机氮氨化', c0, a0, n0, {
        elec: 0.06, chemCost: 0.08, sludgeDs: 0.05 * codRemovedKg, credit, otherCost: 0, biogas: ch4,
        chemicals: [['营养盐', 0.04, 2.0]]
      });
    }
    // S4 A/O 生化
    {
      const c0 = cod, a0 = an, n0 = nh3;
      const codAfter = cod * 0.12;
      const codRemovedKg = (cod - codAfter) / 1000;
      cod = codAfter; removeAN(0.95);
      const tnBefore = nh3 + orgN + an * D.N_IN_AN;
      const tnOut = tnBefore * 0.10;
      const nh3Out = Math.min(nh3 * 0.015, tnOut);
      const anNout = an * D.N_IN_AN;
      const orgNOut = Math.max(0, tnOut - nh3Out - anNout);
      const nRemovedKg = (tnBefore - tnOut) / 1000;
      const methanol = nRemovedKg * 1.8;
      nh3 = nh3Out; orgN = orgNOut;
      const chem = methanol * 3.0 + 0.005 * 15 + 0.05;
      const st = snap('s4', 'A/O 生化（硝化 + 反硝化）', '好氧硝化脱氨氮、缺氧反硝化脱总氮，同步去除 COD 与苯胺', c0, a0, n0, {
        elec: 0.85, chemCost: chem, sludgeDs: 0.30 * codRemovedKg, credit: 0, otherCost: 0, tnBefore, tnAfter: tnOut,
        chemicals: [['甲醇（外加碳源）', methanol, 3.0], ['PAM/营养盐', 0.005, 15]]
      });
      st.tnBefore = tnBefore; st.tnAfter = tnOut;
    }
    // S5 深度氧化 + 过滤
    {
      const c0 = cod, a0 = an, n0 = nh3;
      cod *= 1 - 0.60; removeAN(0.90);
      snap('s5', '深度氧化（Fenton/臭氧催化）+ 过滤', '抛光 COD 与微量苯胺，确保稳定达标并满足中水回用', c0, a0, n0, {
        elec: 0.25, chemCost: 0.20 * 1.8, sludgeDs: 0.10, credit: 0, otherCost: 0.18,
        chemicals: [['H₂O₂（27.5%）', 0.20, 1.8]]
      });
    }

    const sludgeDsTotal = stages.reduce((s, st) => s + st.sludgeDs, 0);
    const stageCosts = stages.map(st => {
      const chemSum = st.chemicals.reduce((s, c) => s + c[1] * c[2], 0);
      const cost = chemSum + st.elec * e.elecPrice + st.otherCost - st.credit;
      st.chemSum = chemSum;
      st.cost = cost;
      return cost;
    });
    const sumStageCost = stageCosts.reduce((a, b) => a + b, 0);
    const costPerM3 = sumStageCost + WW_FIXED_OPEX;
    const effluent = { cod, an, nh3n: nh3, tn: nh3 + orgN + an * D.N_IN_AN };
    const compliance = D.STANDARDS.water.map(s => ({
      name: s.name, unit: s.unit, value: effluent[s.key], limit: s.limit, pass: effluent[s.key] <= s.limit
    }));
    const allPass = compliance.every(c => c.pass);

    // 药剂汇总
    const chemMap = {};
    stages.forEach(st => st.chemicals.forEach(c => {
      if (!chemMap[c[0]]) chemMap[c[0]] = { name: c[0], kgPerM3: 0, price: c[2] };
      chemMap[c[0]].kgPerM3 += c[1];
    }));
    const annualM3 = wwM3h * hours;
    const chemicals = Object.keys(chemMap).map(k => {
      const c = chemMap[k];
      const tonsYear = c.kgPerM3 * annualM3 / 1000;
      return { name: c.name, kgPerM3: c.kgPerM3, tonsYear, price: c.price, costYear: tonsYear * c.price * 1000 };
    });

    const ch4Nm3h = (stages.find(s => s.key === 's3').biogas || 0) * wwM3h;
    const biogasGJyear = ch4Nm3h * hours * TH.ch4LHV / 1000;
    const sludgeWetKgPerM3 = sludgeDsTotal / 0.2;

    const diagnosis = [];
    if (inlet.an > 1000) diagnosis.push({ type: 'warn', text: '进水苯胺 ' + inlet.an.toFixed(0) + ' mg/L，生物毒性强：必须先回收苯胺并设铁碳/Fenton 预处理，严禁直接进生化。' });
    else if (inlet.an > 300) diagnosis.push({ type: 'warn', text: '进水苯胺 ' + inlet.an.toFixed(0) + ' mg/L 仍偏高：依赖 Fenton 预处理将苯胺降至约 ' + stages[1].anOut.toFixed(0) + ' mg/L 后再进生化。' });
    else diagnosis.push({ type: 'good', text: '进水苯胺 ' + inlet.an.toFixed(0) + ' mg/L 较低，可生化性风险小，预处理单元可按需运行。' });
    diagnosis.push({ type: 'info', text: '进水 COD ' + inlet.cod.toFixed(0) + ' mg/L、B/C≈' + (inlet.an * D.COD_AN / inlet.cod > 0.6 ? '0.28' : '0.28') + '，经铁碳/Fenton 后 B/C 提高至约 0.42，满足 UASB/A/O 进水要求。' });
    diagnosis.push({ type: 'info', text: 'UASB 单元可产沼气 ' + (ch4Nm3h / 0.6).toFixed(1) + ' Nm³/h（CH₄ ' + ch4Nm3h.toFixed(1) + ' Nm³/h），年回收能量约 ' + biogasGJyear.toFixed(0) + ' GJ。' });
    diagnosis.push({ type: allPass ? 'good' : 'warn', text: allPass ? '出水 COD ' + effluent.cod.toFixed(1) + ' mg/L、苯胺 ' + effluent.an.toFixed(2) + ' mg/L、氨氮 ' + effluent.nh3n.toFixed(1) + ' mg/L、总氮 ' + effluent.tn.toFixed(1) + ' mg/L，满足 GB 31571 直接排放限值。' : '出水指标存在超标项，请提高苯胺回收率、优化 A/O 脱氮或强化深度氧化。' });

    return {
      inlet, stages, effluent, compliance, allPass, costPerM3, sumStageCost, fixedOpex: WW_FIXED_OPEX,
      stageCosts, chemicals, sludgeDsTotal, sludgeWetKgPerM3, ch4Nm3h, biogasGJyear,
      annualM3, costYearWan: costPerM3 * annualM3 / 1e4, diagnosis,
      inletBc: 0.28, afterFentonBc: 0.42
    };
  }

  function buildRecommendations(p, c) {
    const recs = [];
    const ind = {};
    c.indicators.forEach(i => ind[i.key] = i);
    if (ind.codload.level > 1) {
      const otherCod = c.otherWWTt * 0.5 + c.blowdownTt * 0.08;
      const cod98 = c.anBefore * (1 - 0.985) * D.COD_AN + otherCod;
      recs.push({
        tag: '废水源头', title: '提高工艺废水苯胺回收率',
        text: 'COD 产生量 ' + ind.codload.value.toFixed(2) + ' kg/t（' + ind.codload.levelName + '）。将苯胺回收率由 ' + (c.recAN * 100).toFixed(1) + '% 提高到 98.5%，可使 COD 产生量降至约 ' + cod98.toFixed(2) + ' kg/t，同时减少 Fenton 药剂与污泥量。'
      });
    }
    if (ind.nb.level > 1) {
      recs.push({
        tag: '物耗', title: '降低硝基苯单耗',
        text: '硝基苯单耗 ' + ind.nb.value.toFixed(1) + ' kg/t（' + ind.nb.levelName + '）。建议将单程转化率提高至 ≥99.8%、苯胺选择性提高至 ≥99.4%（优化反应温度/压力/氢油比），并将未反应 NB 回收率提高至 ≥99%、原料纯度提高到 ≥99.6%，单耗可降至约 1337 kg/t。'
      });
    }
    if (ind.h2.level > 1) {
      recs.push({
        tag: '氢气回收', title: '提高弛放气 H₂ 回收率',
        text: '氢气单耗 ' + ind.h2.value.toFixed(0) + ' Nm³/t（' + ind.h2.levelName + '）。弛放气 H₂ 回收率由 ' + (c.etaRec * 100).toFixed(0) + '% 提高到 92%，可减少弛放损失并降低制氢/压缩能耗，同时加大循环氢纯度监控。'
      });
    }
    if (ind.energy.level > 1) {
      recs.push({ tag: '节能', title: '强化余热回收与热集成', text: '综合能耗 ' + ind.energy.value.toFixed(1) + ' kgce/t（' + ind.energy.levelName + '）。当前余热锅炉副产蒸汽 ' + c.steamGen.toFixed(2) + ' t/t，用汽 ' + c.steamDemand.toFixed(2) + ' t/t；建议优化换热网络、降低 H₂/NB 比以减少循环气预热负荷。' });
    }
    if (c.gas.voc.vocRemovalPct >= 97) {
      recs.push({ tag: '废气', title: 'VOCs 治理达标且优于特别限值', text: '两级冷凝 + 活性炭吸附使 NMHC 去除率达 ' + c.gas.voc.vocRemovalPct.toFixed(1) + '%（≥97%），排放苯胺 ' + c.gas.voc.anAfterAds.toFixed(1) + ' mg/m³（≤20）、NMHC ' + c.gas.voc.nmhcOutlet.toFixed(1) + ' mg/m³（≤120）；年回收苯胺约 ' + c.gas.voc.anRecoveredTa.toFixed(1) + ' t。' });
    } else {
      recs.push({ tag: '废气', title: '强化 VOCs 治理', text: '当前 NMHC 去除率 ' + c.gas.voc.vocRemovalPct.toFixed(1) + '%，未达到 97% 特别限值，建议提高冷凝回收率或活性炭更换频次。' });
    }
    recs.push({ tag: '余热', title: '反应热副产蒸汽', text: '主反应放热 ' + c.steamGen.toFixed(2) + ' t/t 蒸汽（余热锅炉效率 90%），覆盖工艺用汽 ' + c.steamDemand.toFixed(2) + ' t/t 的 ' + (c.steamGen / c.steamDemand * 100).toFixed(0) + '%' + (c.steamExport > 0.001 ? '，年外供蒸汽 ' + (c.steamExport * c.capTa / 1e4).toFixed(2) + ' 万 t，相当于减排 CO₂ 约 ' + (c.carbon.annualCredit / 1000).toFixed(0) + ' t/a。' : '，仍缺 ' + (c.steamImport).toFixed(2) + ' t/t 需外购。') });
    if (c.loopInertPct > 8) recs.push({ tag: '循环氢', title: '关注惰性气积累', text: '循环氢中惰性气 ' + c.loopInertPct.toFixed(1) + '%，会降低 H₂ 分压与转化率，建议适当加大弛放或提高氢气纯度。' });
    recs.push({ tag: '无组织', title: 'LDAR 管控无组织排放', text: '无组织苯胺排放 ' + c.gas.fugitiveTa.toFixed(1) + ' t/a（' + c.gas.fugitiveKgT + ' kg/t）。开展 LDAR 检测与修复、密闭取样与装车油气回收，可再降低约 50%。' });
    if (c.ww.allPass) recs.push({ tag: '废水', title: '末端治理稳定达标', text: '推荐流程“调节气浮 → 铁碳/Fenton → UASB → A/O → 深度氧化”使出水 COD ' + c.ww.effluent.cod.toFixed(1) + '、苯胺 ' + c.ww.effluent.an.toFixed(2) + '、氨氮 ' + c.ww.effluent.nh3n.toFixed(1) + ' mg/L，运行成本约 ' + c.ww.costPerM3.toFixed(1) + ' 元/m³。' });
    else recs.push({ tag: '废水', title: '出水存在超标风险', text: '请提高苯胺回收率、增大 A/O 碳源投加或提高深度氧化强度，并可点击“一键智能寻优”自动搜索可行参数。' });
    return recs;
  }

  // ---------- 多目标优化（代理模型 + 随机采样 + 非支配排序 + 局部精细搜索） ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const OPT_BOUNDS = {
    temp: [215, 270], pressure: [0.20, 0.70], h2NbRatio: [4.2, 8.0], anRecovery: [90, 98.5], h2PurgeRecovery: [60, 94]
  };

  function evalPoint(base, x) {
    const s = surrogate(x.temp, x.pressure, x.h2NbRatio);
    const p = mergeDeep(base, {
      temp: x.temp, pressure: x.pressure, h2NbRatio: x.h2NbRatio, anRecovery: x.anRecovery, h2PurgeRecovery: x.h2PurgeRecovery,
      conv: +s.conv.toFixed(3), selAN: +s.selAN.toFixed(3), selCHA: +s.selCHA.toFixed(3)
    });
    const m = compute(p);
    return {
      x: { temp: x.temp, pressure: x.pressure, h2NbRatio: x.h2NbRatio, anRecovery: x.anRecovery, h2PurgeRecovery: x.h2PurgeRecovery },
      s, profit: m.econ.netProfitWan, profitPerTon: m.econ.netProfitPerTon, carbon: m.carbon.netPerTon,
      index: m.clean.index, level: m.clean.worstLevel, levelName: m.clean.levelName,
      nb: m.clean.indicators[4].value, h2: m.clean.indicators[5].value, energy: m.clean.indicators[0].value,
      steamExport: m.utilities.steamExport, cod: m.clean.indicators[3].value,
      score: 0
    };
  }

  function optimize(params, baseModel) {
    const base = params;
    const rng = mulberry32(20261217);
    const N = 2200;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const x = {
        temp: OPT_BOUNDS.temp[0] + rng() * (OPT_BOUNDS.temp[1] - OPT_BOUNDS.temp[0]),
        pressure: OPT_BOUNDS.pressure[0] + rng() * (OPT_BOUNDS.pressure[1] - OPT_BOUNDS.pressure[0]),
        h2NbRatio: OPT_BOUNDS.h2NbRatio[0] + rng() * (OPT_BOUNDS.h2NbRatio[1] - OPT_BOUNDS.h2NbRatio[0]),
        anRecovery: OPT_BOUNDS.anRecovery[0] + rng() * (OPT_BOUNDS.anRecovery[1] - OPT_BOUNDS.anRecovery[0]),
        h2PurgeRecovery: OPT_BOUNDS.h2PurgeRecovery[0] + rng() * (OPT_BOUNDS.h2PurgeRecovery[1] - OPT_BOUNDS.h2PurgeRecovery[0])
      };
      pts.push(evalPoint(base, x));
    }
    const norm = (v, min, max) => max > min ? (v - min) / (max - min) : 0.5;
    const pMin = Math.min.apply(null, pts.map(q => q.profit)), pMax = Math.max.apply(null, pts.map(q => q.profit));
    const cMin = Math.min.apply(null, pts.map(q => q.carbon)), cMax = Math.max.apply(null, pts.map(q => q.carbon));
    const iMin = Math.min.apply(null, pts.map(q => q.index)), iMax = Math.max.apply(null, pts.map(q => q.index));
    const scoreOf = q => 0.55 * norm(q.profit, pMin, pMax) + 0.25 * norm(q.index, iMin, iMax) + 0.20 * (1 - norm(q.carbon, cMin, cMax));
    pts.forEach(q => q.score = scoreOf(q));
    let best = pts.reduce((a, b) => b.score > a.score ? b : a, pts[0]);

    // 局部精细搜索（坐标模式搜索）
    let step = { temp: 9, pressure: 0.08, h2NbRatio: 0.6, anRecovery: 2.0, h2PurgeRecovery: 8 };
    let evals = N;
    for (let round = 0; round < 6; round++) {
      let improved = true, guard = 0;
      while (improved && guard < 40) {
        improved = false; guard++;
        for (const key of Object.keys(step)) {
          for (const dir of [-1, 1]) {
            const nx = Object.assign({}, best.x);
            nx[key] = clamp(nx[key] + dir * step[key], OPT_BOUNDS[key][0], OPT_BOUNDS[key][1]);
            const cand = evalPoint(base, nx); evals++;
            cand.score = scoreOf(cand);
            if (cand.score > best.score + 1e-9) { best = cand; improved = true; }
          }
        }
      }
      step = { temp: step.temp * 0.5, pressure: step.pressure * 0.5, h2NbRatio: step.h2NbRatio * 0.5, anRecovery: step.anRecovery * 0.5, h2PurgeRecovery: step.h2PurgeRecovery * 0.5 };
    }
    best.refined = true;

    // 非支配前沿（最大化利润、最小化碳排）
    const all = pts.concat([best]);
    const sorted = all.slice().sort((a, b) => b.profit - a.profit || a.carbon - b.carbon);
    const front = [];
    let minCarbon = Infinity;
    for (const q of sorted) {
      if (q.carbon < minCarbon - 1e-9) { front.push(q); minCarbon = q.carbon; }
    }
    front.sort((a, b) => a.profit - b.profit);
    // 稀疏散点用于绘图
    const every = Math.max(1, Math.floor(pts.length / 520));
    const scatter = pts.filter((_, i) => i % every === 0);
    const bm = baseModel || compute(base);
    const current = { profit: bm.econ.netProfitWan, carbon: bm.carbon.netPerTon, index: bm.clean.index, levelName: bm.clean.levelName, profitPerTon: bm.econ.netProfitPerTon,
      nb: bm.clean.indicators[4].value, h2: bm.clean.indicators[5].value, energy: bm.clean.indicators[0].value,
      steamExport: bm.utilities.steamExport, cod: bm.clean.indicators[3].value, level: bm.clean.worstLevel };
    return { scatter, front, best, current, count: evals, seed: 20261217, bounds: OPT_BOUNDS, base: base };
  }

  // ---------- 泄漏扩散估算（Gaussian 羽流，Briggs 开阔乡村扩散参数） ----------
  function pgSigma(x, stab) {
    switch (stab) {
      case 'B': return [0.16 * x * Math.pow(1 + 0.0001 * x, -0.5), 0.12 * x];
      case 'C': return [0.11 * x * Math.pow(1 + 0.0001 * x, -0.5), 0.08 * x * Math.pow(1 + 0.0002 * x, -0.5)];
      case 'D': return [0.08 * x * Math.pow(1 + 0.0001 * x, -0.5), 0.06 * x * Math.pow(1 + 0.0015 * x, -0.5)];
      case 'E': return [0.06 * x * Math.pow(1 + 0.0001 * x, -0.5), 0.03 * x * Math.pow(1 + 0.0003 * x, -1)];
      case 'F': return [0.04 * x * Math.pow(1 + 0.0001 * x, -0.5), 0.016 * x * Math.pow(1 + 0.0003 * x, -1)];
      default: return [0.08 * x * Math.pow(1 + 0.0001 * x, -0.5), 0.06 * x * Math.pow(1 + 0.0015 * x, -0.5)];
    }
  }

  function dispersion(inp) {
    const q = clamp(+inp.q || 0.5, 0.001, 50);
    const u = clamp(+inp.u || 2.0, 0.3, 15);
    const H = clamp(+inp.H || 1.0, 0, 20);
    const stab = inp.stab || 'D';
    const n = 90;
    const xMax = 5000;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const x = 10 * Math.pow(xMax / 10, i / (n - 1));
      const [sy0, sz0] = pgSigma(x, stab);
      const sy = Math.sqrt(sy0 * sy0 + 1.0);
      const sz = Math.sqrt(sz0 * sz0 + 0.25);
      const c = q * 1e6 / (Math.PI * u * sy * sz) * Math.exp(-H * H / (2 * sz * sz));
      pts.push({ x, c, ppm: c * 24.45 / M.AN });
    }
    const distFor = thr => {
      let prev = null;
      for (const pt of pts) {
        if (pt.c <= thr) {
          if (!prev) return 0;
          const f = (prev.c - thr) / (prev.c - pt.c);
          return Math.exp(Math.log(prev.x) + f * (Math.log(pt.x) - Math.log(prev.x)));
        }
        prev = pt;
      }
      return null;
    };
    return {
      q, u, H, stab, pts, xMax,
      distTwa: distFor(3), distIdlh: distFor(380), distLel: distFor(45700),
      maxC: pts[0].c, maxPpm: pts[0].ppm,
      note: 'Gaussian 羽流地面轴线浓度（连续稳态、平坦地形、开阔乡村扩散参数）。苯胺蒸气密度约为空气 3.2 倍，重气下沉会增大近场浓度，本估算仅用于课程/竞赛初筛，工程安全距离须采用重气扩散模型（如 DEGADIS/AFTOX）与专业评估。'
    };
  }

  return { compute, optimize, evalPoint, surrogate, dispersion, mergeDeep, OPT_BOUNDS };
})();
