window.AVIEWS = (function () {
  const A = window.AUI, D = A.D, CALC = A.CALC, CH = A.charts;
  const esc = A.esc, f = A.f, LV = A.LV;

  // ======================= 公共小组件 =======================
  function badge(level) { return `<span class="badge lv${level}">${LV[level]}</span>`; }

  function radarItems(m) {
    return m.clean.indicators.map(i => ({
      label: i.short, title: i.name, score: i.score, level: i.level, levelLabel: i.levelName,
      valueText: f(i.value, Math.abs(i.value) < 20 ? 2 : 1) + ' ' + i.unit
    }));
  }

  function worstKey(m) {
    let k = null, lv = 1;
    m.clean.indicators.forEach(i => { if (i.level > lv) { lv = i.level; k = i.key; } });
    return k;
  }

  function indRow(i, wk) {
    const col = CH.LEVEL_COLORS[i.level];
    return `<div class="ind-row">
      <div class="ind-name">${esc(i.short)}${i.key === wk ? ' <span class="badge lv4" style="padding:0 6px;font-size:10px">短板</span>' : ''}</div>
      <div class="ind-bar" title="得分 ${i.score}"><i style="width:${i.score}%;background:${col}"></i></div>
      <div class="ind-val">${f(i.value, Math.abs(i.value) < 20 ? 2 : 1)} <span class="muted small">${esc(i.unit)}</span> <span class="badge lv${i.level}">${LV[i.level]}</span></div>
    </div>`;
  }

  function recsHtml(m) {
    return `<div class="recs">` + m.clean.recommendations.map(r =>
      `<div class="rec"><div class="rec-h"><span class="rec-tag">${esc(r.tag)}</span><span class="rec-title">${esc(r.title)}</span></div><p>${esc(r.text)}</p></div>`).join('') + `</div>`;
  }

  function kvRows(pairs) {
    return pairs.map(p => `<tr><td>${p[0]}</td><td class="num">${p[1]}</td><td>${p[2] || ''}</td></tr>`).join('');
  }

  // ======================= 全流程示意 SVG =======================
  const FK = {
    feed: { fill: '#e9f2fb', stroke: '#a6c8e4', text: '#1c4e77', sub: '#3c6a90' },
    react: { fill: '#fdf3df', stroke: '#e5bd72', text: '#7a4a00', sub: '#8a5e14' },
    sep: { fill: '#e6f5f1', stroke: '#8ecbbc', text: '#0b5f4f', sub: '#2d7367' },
    prod: { fill: '#0f8a6e', stroke: '#0b6e57', text: '#ffffff', sub: '#d5f2e8' },
    util: { fill: '#f0ecfb', stroke: '#b9a9e6', text: '#46389a', sub: '#6558b0' },
    waste: { fill: '#fdeceb', stroke: '#eaa9a5', text: '#93302c', sub: '#a34a45' }
  };
  function fbox(x, y, w, h, title, sub, kind, sub2) {
    const K = FK[kind];
    const cx = x + w / 2;
    const ty = y + (sub2 ? 17 : sub ? 21 : h / 2 + 4);
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="${K.fill}" stroke="${K.stroke}" stroke-width="1.4"/>`;
    s += `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="12" font-weight="700" fill="${K.text}">${esc(title)}</text>`;
    if (sub) s += `<text x="${cx}" y="${ty + (sub2 ? 14 : 15)}" text-anchor="middle" font-size="10.2" fill="${K.sub}">${esc(sub)}</text>`;
    if (sub2) s += `<text x="${cx}" y="${ty + 27}" text-anchor="middle" font-size="10.2" fill="${K.sub}">${esc(sub2)}</text>`;
    return s;
  }
  function flowSvg(m) {
    const u = m.utilities, h2 = m.h2, p = m.p;
    const ar = d => `<path d="${d}" fill="none" stroke="#7d938f" stroke-width="1.7" marker-end="url(#fArrow)"/>`;
    let s = `<svg viewBox="0 0 960 436" role="img" aria-label="苯胺生产全流程物料与能量流示意">`;
    s += `<defs><marker id="fArrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.4" markerHeight="6.4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#7d938f"/></marker></defs>`;
    // 连接线（先画线，后画框，避免压字）
    s += ar('M221,76 V128 H296 V173');
    s += ar('M386,51 H352 V128 H330 V173');
    s += ar('M535,184 V120 H470 V51 H489');
    s += ar('M556,184 V96 H690 V76');
    s += ar('M758,51 H790');
    // 主线箭头
    s += ar('M114,212 H128'); s += ar('M222,212 H234'); s += ar('M358,212 H372'); s += ar('M470,212 H484');
    s += `<path d="M584,212 H597" fill="none" stroke="#7d938f" stroke-width="1.7" marker-end="url(#fArrow)"/>`;
    s += ar('M686,212 H699'); s += ar('M788,212 H801');
    // 底部连线
    s += ar('M290,249 V296 H205 V328');
    s += ar('M270,358 H281');
    s += ar('M422,240 V282 H503 V328');
    s += ar('M558,240 V296 H678 V328');
    s += ar('M764,358 H777');
    // 顶排
    s += fbox(168, 26, 106, 50, '新鲜氢气', f(h2.freshNm3T, 1) + ' Nm³/t', 'feed', f(h2.freshKgT, 1) + ' kg/t');
    s += fbox(386, 26, 106, 50, '循环氢压缩', 'C-101 循环回路', 'util', 'PSA 回收氢返回');
    s += fbox(636, 26, 122, 50, '弛放气 PSA / 膜回收', '弛放 ' + f(h2.purgeNm3T, 1) + ' Nm³/t', 'util', '回收 H₂ ' + f(h2.recoveredNm3T, 1) + ' Nm³/t');
    s += fbox(790, 26, 136, 50, '尾气 → 燃料气管网', f(h2.offgasMJt, 0) + ' MJ/t · LHV ' + f(h2.offgasLHV, 1), 'feed', '替代天然气 ' + f(h2.offgasMJt / 35.6, 1) + ' Nm³/t');
    // 主线
    s += fbox(14, 184, 100, 56, '硝基苯', f(m.mb.inputs[0].kgT, 0) + ' kg/t', 'feed', '纯度 ' + f(p.nbPurity, 1) + '%');
    s += fbox(130, 184, 92, 56, '进料预热', 'E-101 回收热', 'util', f(u.qPre, 2) + ' GJ/t');
    s += fbox(236, 176, 122, 72, '氢化反应器 R-101', f(p.temp, 0) + ' ℃ · ' + f(p.pressure, 2) + ' MPa', 'react', 'H₂/NB ' + f(p.h2NbRatio, 1) + ' · Cu-SiO₂');
    s += fbox(374, 184, 96, 56, '换热 · 冷凝', 'E-102 / E-103', 'sep', '反应放热 ' + f(u.qRxn, 2) + ' GJ/t');
    s += fbox(486, 184, 98, 56, '气液分离 V-101', '油相 → 脱水', 'sep', '水相 → 苯胺回收');
    s += fbox(598, 184, 88, 56, '脱水塔 T-201', '共沸脱水', 'sep', '用汽 ' + f(u.distSteam, 2) + ' t/t');
    s += fbox(700, 184, 88, 56, '精馏塔 T-202', '塔顶苯胺', 'sep', '塔釜焦油 ' + f(m.solid[1].tons ? m.solid[1].formula.match(/重组分 ([0-9.]+)/) ? +m.solid[1].formula.match(/重组分 ([0-9.]+)/)[1] + f(m.mb.outputs.filter(o => o.name.indexOf('未回收硝基苯') >= 0)[0].kgT + (+m.mb.outputs.filter(o => o.name.indexOf('原料带入杂质') >= 0)[0].kgT), 1) : 0 : 0, 1) + ' kg/t');
    s += fbox(802, 184, 104, 56, '苯胺产品', '1 000 kg/t（净）', 'prod', '纯度 ≥ 99.5%');
    // 底部
    s += fbox(140, 330, 130, 56, '余热锅炉 WHB', '副产蒸汽 ' + f(u.steamGen, 2) + ' t/t', 'util', 'η ' + f(u.whbEff * 100, 0) + '% · ' + f(u.qSteamGen, 1) + ' GJ/t');
    s += fbox(282, 330, 138, 56, '蒸汽管网 → 精馏', '工艺用汽 ' + f(u.steamDemand, 2) + ' t/t', 'util', '外供 ' + f(u.steamExport, 2) + ' t/t');
    s += fbox(436, 330, 134, 56, '不凝气治理', '两级冷凝 + 活性炭', 'sep', '苯胺 ' + f(m.gas.voc.anAfterAds, 1) + ' · NMHC ' + f(m.gas.voc.nmhcOutlet, 1));
    s += fbox(592, 330, 172, 56, '废水处理站', '萃取回收 → 铁碳/Fenton', 'waste', 'UASB → A/O → 深度氧化');
    s += fbox(778, 330, 128, 56, '达标排放 / 中水回用', '排放 ' + f(u.dischargeTt, 2) + ' t/t', 'prod', '回用 ' + f(u.reusePct, 0) + '% · ' + f(u.reuseTt, 2) + ' t/t');
    // 注释文字
    s += `<text x="240" y="150" text-anchor="end" font-size="10" fill="#667a77">新鲜 H₂</text>`;
    s += `<text x="337" y="150" text-anchor="start" font-size="10" fill="#667a77">循环氢</text>`;
    s += `<text x="618" y="116" text-anchor="middle" font-size="10" fill="#667a77">弛放气</text>`;
    s += `<text x="744" y="262" text-anchor="middle" font-size="10.2" fill="#93302c">塔釜焦油 / 残渣 → 危废处置</text>`;
    s += `<text x="502" y="296" text-anchor="start" font-size="10" fill="#667a77">不凝气</text>`;
    // 图例
    const lg = [['原料 / 燃料', '#e9f2fb', '#a6c8e4'], ['反应', '#fdf3df', '#e5bd72'], ['分离', '#e6f5f1', '#8ecbbc'], ['产品 / 达标排放', '#0f8a6e', '#0b6e57'], ['公用工程', '#f0ecfb', '#b9a9e6'], ['三废治理', '#fdeceb', '#eaa9a5']];
    let lx = 140;
    lg.forEach(g => {
      s += `<rect x="${lx}" y="408" width="12" height="12" rx="3.5" fill="${g[1]}" stroke="${g[2]}" stroke-width="1.2"/><text x="${lx + 17}" y="418" font-size="10.5" fill="#667a77">${g[0]}</text>`;
      lx += 17 + g[0].length * 11 + 18;
    });
    return s + '</svg>';
  }

  // ======================= 1. 总览 =======================
  function overview(m) {
    const e = m.econ, cl = m.clean, u = m.utilities, ind = cl.indicators;
    const wk = worstKey(m);
    const gasPass = m.gas.voc.compliance.every(c => c.pass);
    let html = '';

    html += `<div class="kpis">
      ${A.kpi('装置规模', f(m.p.capacity, 0), '万 t/a', `年运行 ${f(m.hours, 0)} h · 小时产量 ${f(m.tph, 2)} t/h`)}
      ${A.kpi('年净利润（税后）', f(e.netProfitWan, 0), '万元/a', `单吨净利 ${f(e.netProfitPerTon, 0)} 元 · 净利率 ${f(e.marginPct, 1)}%`)}
      ${A.kpi('清洁生产水平', cl.levelName, '', `${cl.levelDesc} · 指数 ${f(cl.index, 1)} / 100`, 'accent')}
      ${A.kpi('单位产品净碳排', f(m.carbon.netPerTon, 1), 'kgCO₂e/t', `抵扣前 ${f(m.carbon.grossPerTon, 1)} · 外供蒸汽抵扣 ${f(m.carbon.creditPerTon, 1)}`)}
      ${A.kpi('蒸汽自给率', f(u.steamSelfPct, 0), '%', `副产 ${f(u.steamGen, 2)} t/t · 外供 ${f(u.steamExport, 2)} t/t`)}
      ${A.kpi('项目总投资', f(e.totalInvest / 1e4, 2), '亿元', `IRR ${e.irr == null ? '—' : f(e.irr, 1) + '%'} · 投资回收期 ${e.payback == null ? '—' : f(e.payback, 1) + ' 年'}`)}
    </div>`;

    if (m.warnings.length) html += `<div class="mt8">` + m.warnings.map(w => `<div class="note warn">${esc(w)}</div>`).join('') + `</div>`;

    // 流程 + 雷达
    const weak = ind.filter(i => i.level > 1);
    const weakHtml = weak.length
      ? `<div class="note warn"><b>未达一级的指标（${weak.length} 项）：</b>${weak.map(i => `${esc(i.short)}（${i.levelName}，${esc(i.gapText)}）`).join('；')}。${A.state.optApplied ? '可在「多目标寻优」页继续手动微调，或点「重新寻优」。' : '点击右上角「一键智能寻优」可自动搜索更优参数组合并应用。'}</div>`
      : `<div class="note ok"><b>8 项指标全部达到一级</b>（国际清洁生产先进水平），当前方案已处于帕累托前沿附近，可继续在经济性页签做价格压力测试。</div>`;

    html += `<div class="grid-2-1">
      <div class="card">
        <div class="card-h"><div><h3>全流程物料与能量流示意</h3><div class="sub">以 1 t 净苯胺为基准，随参数实时刷新（kmol → Nm³ 按 22.414 Nm³/kmol）</div></div></div>
        <div class="flow-wrap">${flowSvg(m)}</div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>清洁生产雷达与短板诊断</h3><div class="sub">一级 100 分 / 二级 80 分 / 三级 60 分 / 未达三级 25 分</div></div></div>
        <div class="chart-box" style="max-width:400px;margin:0 auto">${CH.radar(radarItems(m))}</div>
        <div class="ind-list mt8">${ind.map(i => indRow(i, wk)).join('')}</div>
        <div class="mt12">${weakHtml}</div>
        <div class="stat-line mt12">
          <span>物料衡算闭合差 <b>${f(m.mb.closurePct, 4)}%</b></span>
          <span>废水 <b class="${m.ww.allPass ? 'good' : 'bad'}">${m.ww.allPass ? '达标' : '超标'}</b></span>
          <span>有组织废气 <b class="${gasPass ? 'good' : 'bad'}">${gasPass ? '达标' : '超标'}</b></span>
          <span>固废 <b>${f(m.solid.reduce((s, x) => s + x.tons, 0), 1)} t/a</b></span>
        </div>
        <div class="row mt12"><button class="btn ghost sm" data-act="go" data-tab="clean">查看清洁生产评价 →</button><button class="btn ghost sm" data-act="go" data-tab="optimize">进入多目标寻优 →</button></div>
      </div>
    </div>`;

    // 建议 + 方案库
    html += `<div class="grid2">
      <div class="card">
        <div class="card-h"><div><h3>智能诊断与优化建议</h3><div class="sub">随当前参数实时生成，共 ${cl.recommendations.length} 条</div></div></div>
        ${recsHtml(m)}
      </div>
      <div class="card">
        <div class="card-h"><div><h3>方案库与对比</h3><div class="sub">保存不同参数方案，自动对比关键结果（保存在本机浏览器）</div></div></div>
        <div class="row" style="margin-bottom:10px">
          <input class="txt grow" id="snapName" maxlength="24" placeholder="方案名称（可选），如：低温低压方案" aria-label="方案名称">
          <button class="btn primary sm" data-act="save">保存当前方案</button>
        </div>
        ${snapTable(m)}
      </div>
    </div>`;
    return html;
  }

  function snapTable(m) {
    const snaps = A.state.snaps || [];
    const curInd = k => { const i = m.clean.indicators.find(x => x.key === k); return i ? i.value : 0; };
    const rowCur = `<tr class="hl">
      <td><span class="badge soft">当前方案</span><div class="small muted">实时计算</div></td>
      <td class="nowrap small">${f(m.p.temp, 0)} ℃ / ${f(m.p.pressure, 2)} MPa<br>H₂/NB ${f(m.p.h2NbRatio, 1)} · ${f(m.p.capacity, 0)} 万 t/a</td>
      <td class="num"><b>${f(m.econ.netProfitWan, 0)}</b></td>
      <td class="nowrap"><span class="badge lv${m.clean.worstLevel}">${m.clean.levelName}</span> <span class="num">${f(m.clean.index, 1)}</span></td>
      <td class="num">${f(m.carbon.netPerTon, 1)}</td>
      <td class="num">${f(curInd('nb'), 1)}</td>
      <td class="num">${f(curInd('h2'), 1)}</td>
      <td class="num">${f(m.utilities.steamSelfPct, 0)}%</td>
      <td></td>
    </tr>`;
    if (!snaps.length) {
      return `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>方案</th><th>关键参数</th><th class="num">年净利润<br>万元/a</th><th>清洁生产</th><th class="num">净碳排<br>kg/t</th><th class="num">NB 单耗<br>kg/t</th><th class="num">H₂ 单耗<br>Nm³/t</th><th class="num">蒸汽自给</th><th>操作</th></tr></thead><tbody>${rowCur}</tbody></table></div>
      <div class="empty">尚未保存其他方案。修改参数后点「保存当前方案」，即可在此对比并一键载入。</div>`;
    }
    const rows = snaps.map(s => `<tr>
      <td><b>${esc(s.name)}</b><div class="small muted">${esc(s.time)}</div></td>
      <td class="nowrap small">${f(s.sum.temp, 0)} ℃ / ${f(s.sum.pressure, 2)} MPa<br>H₂/NB ${f(s.sum.h2NbRatio, 1)} · ${f(s.sum.capacity, 0)} 万 t/a</td>
      <td class="num"><b>${f(s.sum.profit, 0)}</b></td>
      <td class="nowrap"><span class="badge lv${s.sum.level}">${esc(s.sum.levelName)}</span> <span class="num">${f(s.sum.index, 1)}</span></td>
      <td class="num">${f(s.sum.carbon, 1)}</td>
      <td class="num">${f(s.sum.nb, 1)}</td>
      <td class="num">${f(s.sum.h2, 1)}</td>
      <td class="num">${f(s.sum.steamSelf, 0)}%</td>
      <td class="nowrap"><button class="btn sm" data-act="snap-load" data-id="${esc(s.id)}">载入</button> <button class="btn sm danger" data-act="snap-del" data-id="${esc(s.id)}">删除</button></td>
    </tr>`).join('');
    return `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>方案</th><th>关键参数</th><th class="num">年净利润<br>万元/a</th><th>清洁生产</th><th class="num">净碳排<br>kg/t</th><th class="num">NB 单耗<br>kg/t</th><th class="num">H₂ 单耗<br>Nm³/t</th><th class="num">蒸汽自给</th><th>操作</th></tr></thead><tbody>${rowCur}${rows}</tbody></table></div>`;
  }

  // ======================= 2. 工艺仿真 =======================
  function process(m) {
    const r = m.reaction, h2 = m.h2, ind = {};
    m.clean.indicators.forEach(i => ind[i.key] = i);
    const p = m.p, P = +p.pressure, R = +p.h2NbRatio, T = +p.temp;
    const link = A.state.linkSurrogate;
    const dis = link ? 'disabled' : '';
    let html = '';

    html += `<div class="kpis">
      ${A.kpi('单程转化率', f(r.X * 100, 2), '%', `未转化 NB 回收率 ${f(r.rNB * 100, 1)}%`)}
      ${A.kpi('苯胺选择性', f(r.selAN, 2), '%', `环己胺 ${f(r.selCHA, 2)}% · 重组分 ${f(r.selHeavy, 2)}%`)}
      ${A.kpi('硝基苯单耗', f(ind.nb.value, 1), 'kg/t', `理论 1,322.0 kg/t（${f(1321.97 / ind.nb.value * 100, 1)}% 原子经济） ${badge(ind.nb.level)}`)}
      ${A.kpi('氢气单耗（新鲜）', f(h2.freshNm3T, 1), 'Nm³/t', `新鲜 H₂ ${f(h2.freshKgT, 2)} kg/t ${badge(ind.h2.level)}`)}
      ${A.kpi('苯胺净收率', f(r.yieldNetPct, 2), '%', '按投入硝基苯计（含回收）')}
      ${A.kpi('循环氢惰性气', f(h2.loopInertPct, 2), '%', `弛放气 ${f(h2.purgeNm3T, 1)} Nm³/t · 回收 H₂ ${f(h2.recoveredNm3T, 1)} Nm³/t`)}
    </div>`;

    html += `<div class="card mt">
      <div class="card-h"><div><h3>工艺参数（反应与氢循环）</h3><div class="sub">拖动滑块或直接输入数值，全流程结果自动重算</div></div>
        <label class="toggle" title="开启后，转化率与选择性由 T/P/R 的代理模型响应面自动计算"><input type="checkbox" data-toggle="linkSurrogate" ${link ? 'checked' : ''}><span class="tk"></span><span>代理模型联动（T / P / H₂/NB → 转化率、选择性）</span></label>
      </div>
      ${link ? `<div class="note info">已开启代理模型联动：修改温度、压力或 H₂/NB 比时，单程转化率、苯胺选择性与环己胺选择性按「多目标寻优」同一响应面自动更新，下方三个输入框只读。基准方案的原始取值（99.70 / 99.30 / 0.30）在关闭联动后可手动恢复。</div>` : `<div class="note info">当前为手动模式：转化率、选择性与环己胺选择性可直接编辑。开启右上角「代理模型联动」后，三者随温度 / 压力 / H₂/NB 比自动变化（与寻优模型一致）。</div>`}
      <div class="fields mt8">
        ${A.slider('temp', '反应温度 T', 215, 270, 0.5, '℃', '适宜窗口 240–255 ℃；过高副产增加，过低转化率不足')}
        ${A.slider('pressure', '反应压力 P', 0.20, 0.70, 0.01, 'MPa', '适宜窗口 0.30–0.50 MPa；升压利于转化但增加压缩电耗')}
        ${A.slider('h2NbRatio', '氢油比 H₂/NB', 4.2, 8.0, 0.1, 'mol/mol', '适宜窗口 5–6；比值低省循环电，但过高/过低都会影响选择性与移热')}
        ${A.slider('conv', '单程转化率 X', 96, 99.95, 0.001, '%', link ? '由代理模型按 T / P / R 自动计算' : '固定床 Cu-SiO₂ 催化剂典型值 99.5–99.9%', link)}
        ${A.slider('selAN', '苯胺选择性', 97, 99.7, 0.01, '%', link ? '由代理模型按 T / P / R 自动计算' : '主反应占比；与环己胺、重组分选择性之和为 100%', link)}
        ${A.slider('selCHA', '环己胺选择性', 0.05, 3, 0.01, '%', link ? '由代理模型按 T / P / R 自动计算' : '深度加氢副产，有回收价值；其余为焦油（重组分）', link)}
        ${A.slider('nbPurity', '硝基苯原料纯度', 98.5, 99.9, 0.1, '%', '杂质全部进入焦油，影响硝基苯单耗与危废量')}
        ${A.slider('h2Purity', '新鲜氢气纯度', 99.0, 99.99, 0.01, '%', '纯度越低惰性气积累越快，弛放损失增加')}
        ${A.slider('nbRecovery', '未反应 NB 回收率', 95, 99.5, 0.1, '%', '冷凝 + 回收塔回收未转化硝基苯并返回反应器')}
        ${A.slider('purgeFrac', '循环氢弛放比例', 1, 15, 0.5, '%', '控制惰性气积累；弛放越大损失越多，越小惰性气越高')}
        ${A.slider('h2PurgeRecovery', '弛放气 H₂ 回收率', 60, 94, 1, '%', 'PSA / 膜分离回收弛放气中的氢气并返回循环回路')}
      </div>
    </div>`;

    // 响应曲线 + 氢气循环
    const Ts = []; for (let t = 215; t <= 270.001; t += 5) Ts.push(t);
    const curS = CALC.surrogate(T, P, R);
    const convPts = Ts.map(t => ({ x: t, y: CALC.surrogate(t, P, R).conv }));
    const selPts = Ts.map(t => ({ x: t, y: CALC.surrogate(t, P, R).selAN }));
    const chConv = CH.lineChart({
      w: 520, h: 250, series: [{ name: '单程转化率', pts: convPts, color: '#2c8fb8', area: true }],
      xTicks: [220, 230, 240, 250, 260, 270], yFmt: v => v.toFixed(1) + '%',
      markers: [{ x: T, y: curS.conv, label: '当前 ' + f(T, 1) + ' ℃', color: '#0f8a6e' }],
      xLabel: '反应温度 T / ℃', yLabel: '单程转化率 / %', aria: '转化率随温度变化曲线'
    });
    const chSel = CH.lineChart({
      w: 520, h: 250, series: [{ name: '苯胺选择性', pts: selPts, color: '#d98e04', area: true }],
      xTicks: [220, 230, 240, 250, 260, 270], yFmt: v => v.toFixed(2) + '%',
      markers: [{ x: T, y: curS.selAN, label: '当前 ' + f(T, 1) + ' ℃', color: '#0f8a6e' }],
      xLabel: '反应温度 T / ℃', yLabel: '苯胺选择性 / %', aria: '苯胺选择性随温度变化曲线'
    });
    html += `<div class="grid-2-1">
      <div class="card">
        <div class="card-h"><div><h3>代理模型响应曲线（固定当前 P、H₂/NB）</h3><div class="sub">X(T,P) = 100 − 1.10·exp[−0.0433(T−210)]·(0.35/P)^0.30；sel_AN = 99.42 − 0.0014(T−245)² − 0.07(R−5.5)² − 0.6(P−0.4)²</div></div></div>
        <div class="grid2" style="margin-top:4px">
          <div class="chart-box">${chConv}</div>
          <div class="chart-box">${chSel}</div>
        </div>
        <div class="chart-cap">圆点为当前工况（T = ${f(T, 1)} ℃、P = ${f(P, 2)} MPa、H₂/NB = ${f(R, 1)}）：代理模型给出转化率 ${f(curS.conv, 2)}%、苯胺选择性 ${f(curS.selAN, 2)}%、环己胺 ${f(curS.selCHA, 2)}%。${link ? '联动已开启，参数面板与曲线保持一致。' : '当前为手动模式，参数面板中的转化率/选择性以手动值为准；开启联动或一键寻优后自动采用响应面值。'}</div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>氢气循环与弛放</h3><div class="sub">H₂ 单耗由反应消耗与弛放损失决定</div></div></div>
        <div class="table-wrap"><table class="tbl compact"><tbody>
          ${kvRows([
            ['反应消耗 H₂', f(h2.consumedKgT, 2) + ' kg/t', f(h2.consumedKgT / 2.016 * 22.414, 1) + ' Nm³/t'],
            ['新鲜 H₂ 补充', f(h2.freshKgT, 2) + ' kg/t', f(h2.freshNm3T, 1) + ' Nm³/t'],
            ['弛放气量', f(h2.purgeNm3T, 1) + ' Nm³/t', f(h2.purgeNm3h, 0) + ' Nm³/h'],
            ['PSA/膜回收 H₂', f(h2.recoveredNm3T, 1) + ' Nm³/t', '回收率 ' + f(p.h2PurgeRecovery, 0) + '%'],
            ['未回收 H₂ 损失', f(h2.lossKgT, 2) + ' kg/t', f(h2.lossKgT / 2.016 * 22.414, 1) + ' Nm³/t'],
            ['尾气量（燃料气）', f(h2.offgasNm3T, 1) + ' Nm³/t', 'H₂ ' + f(h2.offgasH2VolPct, 1) + '%(V)'],
            ['尾气热值', f(h2.offgasLHV, 2) + ' MJ/Nm³', f(h2.offgasMJt, 1) + ' MJ/t'],
            ['循环氢惰性气', f(h2.loopInertPct, 2) + '%', '新鲜氢惰性杂质 ' + f(h2.freshInertsPct, 2) + '%']
          ])}
        </tbody></table></div>
        <div class="note info mt12">弛放气先经 PSA/膜回收 H₂（${f(p.h2PurgeRecovery, 0)}%）返回循环回路，尾气热值 ${f(h2.offgasLHV, 1)} MJ/Nm³ 送燃料气管网替代天然气，年可回收能量 ${f(m.gas.purge.offgasGJyear, 0)} GJ。</div>
      </div>
    </div>`;

    // 物料衡算
    const mbRowIn = x => `<tr><td>${esc(x.name)}${x.extra ? `<div class="small muted">${esc(x.extra)}</div>` : ''}</td><td class="num">${f(x.kgT, 2)}</td><td class="num">${x.kmolT ? f(x.kmolT, 3) : '—'}</td><td class="num">${f(x.perHour, 3)}</td><td class="num">${f(x.perYear, 0)}</td></tr>`;
    const mbRowOut = x => `<tr><td>${esc(x.name)}</td><td class="num">${f(x.kgT, 2)}</td><td class="num">${x.kmolT ? f(x.kmolT, 3) : '—'}</td><td class="num">${f(x.perHour, 3)}</td><td class="num">${f(x.perYear, 0)}</td></tr>`;
    html += `<div class="card mt">
      <div class="card-h"><div><h3>物料衡算表（以 1 t 净苯胺为基准 · ${esc(m.mb.note)}）</h3><div class="sub">按产能 ${f(m.p.capacity, 0)} 万 t/a、${f(m.hours, 0)} h/a 自动折算小时与年物料量</div></div>
        <button class="btn sm" data-act="export-mb">导出物料衡算 CSV</button></div>
      <div class="grid2" style="margin-top:4px">
        <div>
          <div class="row between" style="margin-bottom:6px"><b>输入</b><span class="small muted">合计 ${f(m.mb.inSum, 2)} kg/t</span></div>
          <div class="table-wrap"><table class="tbl compact"><thead><tr><th>物料</th><th class="num">kg/t 苯胺</th><th class="num">kmol/t</th><th class="num">t/h</th><th class="num">t/a</th></tr></thead><tbody>${m.mb.inputs.map(mbRowIn).join('')}<tr class="sum"><td>输入合计</td><td class="num">${f(m.mb.inSum, 2)}</td><td class="num">—</td><td class="num">${f(m.mb.inSum * m.tph / 1000, 3)}</td><td class="num">${f(m.mb.inSum * m.capTa / 1000, 0)}</td></tr></tbody></table></div>
        </div>
        <div>
          <div class="row between" style="margin-bottom:6px"><b>输出</b><span class="small muted">合计 ${f(m.mb.outSum, 2)} kg/t</span></div>
          <div class="table-wrap"><table class="tbl compact"><thead><tr><th>物料</th><th class="num">kg/t 苯胺</th><th class="num">kmol/t</th><th class="num">t/h</th><th class="num">t/a</th></tr></thead><tbody>${m.mb.outputs.map(mbRowOut).join('')}<tr class="sum"><td>输出合计</td><td class="num">${f(m.mb.outSum, 2)}</td><td class="num">—</td><td class="num">${f(m.mb.outSum * m.tph / 1000, 3)}</td><td class="num">${f(m.mb.outSum * m.capTa / 1000, 0)}</td></tr></tbody></table></div>
        </div>
      </div>
      <div class="note ${m.mb.closurePct < 0.01 ? 'ok' : 'warn'} mt12">物料衡算闭合差 <b>${f(m.mb.closurePct, 4)}%</b>（|输入 − 输出| / 输入）：微量差异仅来自四舍五入与惰性杂质近似；反应生成水 ${f(m.mb.outputs.find(o => o.name === '反应生成水').kgT, 1)} kg/t 是主反应副产，不是污染物。</div>
    </div>`;
    return html;
  }

  // ======================= 3. 能耗与碳排 =======================
  function energy(m) {
    const u = m.utilities, c = m.carbon, p = m.p, ind = {};
    m.clean.indicators.forEach(i => ind[i.key] = i);
    const el = u.elec;
    let html = '';

    html += `<div class="kpis">
      ${A.kpi('单位产品综合能耗', f(u.energyKgceT, 1), 'kgce/t', `等价值折标（含回收自用蒸汽） ${badge(ind.energy.level)}`)}
      ${A.kpi('外购净能耗', f(u.purchasedKgceT, 1), 'kgce/t', '扣除副产蒸汽外供后的外购能源')}
      ${A.kpi('蒸汽自给率', f(u.steamSelfPct, 1), '%', `余热副产 ${f(u.steamGen, 2)} t/t ÷ 用汽 ${f(u.steamDemand, 2)} t/t ${badge(ind.steam.level)}`)}
      ${A.kpi('综合电耗', f(el.total, 1), 'kWh/t', `折标 ${f(u.elecTce, 1)} kgce/t · ${f(el.total * m.capTa / 1e4, 0)} 万 kWh/a`)}
      ${A.kpi('新鲜水耗', f(u.freshWaterTt, 2), 't/t', `中水回用 ${f(u.reuseTt, 2)} t/t（${f(u.reusePct, 0)}%） ${badge(ind.water.level)}`)}
      ${A.kpi('单位产品净碳排', f(c.netPerTon, 1), 'kgCO₂e/t', `毛排放 ${f(c.grossPerTon, 1)} − 外供蒸汽抵扣 ${f(c.creditPerTon, 1)} ${badge(ind.carbon.level)}`)}
    </div>`;

    const energyItems = u.energyItems.map((it, i) => ({ label: it.name, value: it.value, color: CH.PALETTE[i % CH.PALETTE.length] }));
    html += `<div class="grid-2-1">
      <div class="card">
        <div class="card-h"><div><h3>反应放热、余热回收与蒸汽平衡</h3><div class="sub">主反应 ΔH ≈ −465.1 kJ/mol（298 K，气相）；余热锅炉效率 ${f(u.whbEff * 100, 0)}%，1.6 MPa 饱和蒸汽 2.35 GJ/t</div></div></div>
        <div class="table-wrap"><table class="tbl compact"><thead><tr><th>项目</th><th class="num">数值</th><th class="num">单位</th><th>说明</th></tr></thead><tbody>
          ${kvRows([
            ['反应放热 Q_rxn', f(u.qRxn, 2), 'GJ/t', '按各反应选择性与生成焓加权'],
            ['进料预热回收 Q_pre', f(u.qPre, 2), 'GJ/t', 'NB 汽化 + 升温 + 氢气/循环气升温'],
            ['余热锅炉有效产热', f(u.qSteamGen, 2), 'GJ/t', '(Q_rxn − Q_pre) × η'],
            ['<b>副产蒸汽</b>', '<b>' + f(u.steamGen, 3) + '</b>', 't/t', '余热锅炉产汽，去精馏/脱水与回收单元'],
            ['脱水/精馏用汽', f(u.distSteam, 2), 't/t', '随苯胺选择性自动修正'],
            ['苯胺回收用汽', f(u.recoverySteam, 3), 't/t', '回收苯胺 ' + f(m.reaction.anRecKg, 1) + ' kg/t × 0.006'],
            ['工艺用汽合计', f(u.steamDemand, 3), 't/t', '—'],
            ['外供蒸汽 / 外购蒸汽', f(u.steamExport, 3) + ' / ' + f(u.steamImport, 3), 't/t', u.steamExport > 0 ? '副产蒸汽富余外供，计入碳抵扣与收入' : '产汽不足，需外购'],
            ['循环冷却水', f(u.circM3t, 1), 'm³/t', '温升 8 ℃；蒸发 ' + f(u.evapTt, 2) + ' + 排污 ' + f(u.blowdownTt, 2) + ' + 风吹 ' + f(u.driftTt, 2)],
            ['循环水补水', f(u.cwMakeupTt, 2), 't/t', '中水回用抵扣 ' + f(u.reuseCredit, 2) + ' t/t'],
            ['<b>新鲜水耗</b>', '<b>' + f(u.freshWaterTt, 2) + '</b>', 't/t', '洗涤水 + 其他 + 补水 + 脱盐水 − 回用抵扣'],
            ['综合能耗', f(u.energyKgceT, 1), 'kgce/t', '蒸汽 0.095 tce/t · 电 0.1229 kgce/kWh · 水 0.0857 kgce/t']
          ])}
        </tbody></table></div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>综合能耗构成</h3><div class="sub">各项折标能耗（kgce/t 苯胺）</div></div></div>
        <div class="chart-box">${CH.hbar(energyItems, { w: 600, labelW: 138, unit: 'kgce/t', digits: 1, valW: 100 })}</div>
        <div class="note info mt12">能耗大头是精馏与脱水用汽（约占 ${f((u.distSteam * 95) / u.energyKgceT * 100, 0)}%），由反应余热副产蒸汽供给；电耗中精馏/真空/空冷（${f(el.dist, 0)} kWh/t）与循环水泵（${f(el.cwPump, 1)} kWh/t）为主，氢气压缩与循环氢压缩合计 ${f(el.h2Comp + el.recycle, 1)} kWh/t。</div>
      </div>
    </div>`;

    // 电耗构成 + 碳排
    const elecItems = [
      { label: '精馏 / 真空 / 空冷', value: el.dist, color: '#2c8fb8' },
      { label: '循环水泵', value: el.cwPump, color: '#0e9aa7' },
      { label: '循环氢压缩', value: el.recycle, color: '#d98e04' },
      { label: '泵 / 仪表 / 照明', value: el.nbPump + el.other, color: '#6a5acd' },
      { label: '废气处理', value: el.voc, color: '#4a9d7f' },
      { label: '废水处理', value: el.ww, color: '#c2569a' },
      { label: '氢气压缩', value: el.h2Comp, color: '#8a6d3b' }
    ];
    const gfSel = `<div class="field"><div class="field-head"><label>电力排放因子（区域电网）</label></div>
      <select class="sel" data-bind="gridFactorKey" style="width:100%;margin-top:6px">${D.ELEC_FACTORS.map(g => `<option value="${g.key}" ${p.gridFactorKey === g.key ? 'selected' : ''}>${esc(g.name)}${g.value != null ? ' · ' + g.value.toFixed(4) : ''}</option>`).join('')}</select>
      <div class="hint">生态环境部 2023 年电力二氧化碳排放因子公告（kgCO₂/kWh）；按项目所在地选择，或自定义</div></div>`;
    const customField = p.gridFactorKey === 'custom' ? A.slider('gridFactor', '自定义电力排放因子', 0.05, 1.0, 0.0001, 'kgCO₂/kWh', '用于绿电/直供电等特殊情景') : '';
    const cItems = [
      { label: '范围二 · 外购电力', value: c.scope2Elec, color: '#2c8fb8' },
      { label: '范围二 · 外购蒸汽', value: c.scope2Steam, color: '#d98e04' },
      { label: '范围一 · 直接排放', value: c.scope1, color: '#93a5a2' },
      { label: '毛排放合计', value: c.grossPerTon, color: '#0f6f8f' },
      { label: '减：外供蒸汽抵扣', value: -c.creditPerTon, color: '#0f8a6e' },
      { label: '净排放', value: c.netPerTon, color: '#0b5f4d' }
    ];
    html += `<div class="grid2">
      <div class="card">
        <div class="card-h"><div><h3>电耗构成</h3><div class="sub">合计 ${f(el.total, 1)} kWh/t · 年用电 ${f(el.total * m.capTa / 1e4, 0)} 万 kWh</div></div></div>
        <div class="chart-box">${CH.hbar(elecItems, { w: 580, labelW: 138, unit: 'kWh/t', digits: 1, valW: 96 })}</div>
        <div class="chart-cap">压缩机功耗按绝热多变压缩估算：W = n·(1.4/0.4)·R·308·[(p₂/p₁)^(0.4/1.4) − 1]/η（η = 0.72）；循环氢压缩按 ln(1 + 0.08/P) 近似。</div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>碳排放核算（范围 1 + 2，运营边界）</h3><div class="sub">因子：${esc(c.gridName)} ${f(c.gridFactor, 4)} kgCO₂/kWh · 外购/外供蒸汽 0.132 tCO₂/t</div></div></div>
        <div class="fields" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">${gfSel}${customField}</div>
        <div class="chart-box mt8">${CH.hbar(cItems, { w: 580, labelW: 150, unit: 'kg/t', digits: 1, valW: 96, signed: true })}</div>
        <div class="table-wrap mt8"><table class="tbl compact"><thead><tr><th>项目</th><th class="num">kgCO₂e/t</th><th class="num">tCO₂e/a</th><th>说明</th></tr></thead><tbody>
          <tr><td>范围一（直接排放）</td><td class="num">${f(c.scope1, 1)}</td><td class="num">${f(c.scope1 * m.capTa / 1000, 0)}</td><td>蒸汽全部由余热副产，无燃料燃烧</td></tr>
          <tr><td>范围二 · 外购电力</td><td class="num">${f(c.scope2Elec, 1)}</td><td class="num">${f(c.scope2Elec * m.capTa / 1000, 0)}</td><td>${f(el.total, 1)} kWh/t × ${f(c.gridFactor, 4)}</td></tr>
          <tr><td>范围二 · 外购蒸汽</td><td class="num">${f(c.scope2Steam, 1)}</td><td class="num">${f(c.scope2Steam * m.capTa / 1000, 0)}</td><td>${f(u.steamImport, 3)} t/t × 0.132</td></tr>
          <tr class="sum"><td>毛排放合计</td><td class="num">${f(c.grossPerTon, 1)}</td><td class="num">${f(c.annualGross, 0)}</td><td>抵扣前</td></tr>
          <tr><td>减：外供蒸汽抵扣</td><td class="num">−${f(c.creditPerTon, 1)}</td><td class="num">−${f(c.annualCredit, 0)}</td><td>${f(u.steamExport, 3)} t/t × 0.132（替代天然气锅炉）</td></tr>
          <tr class="sum"><td>净排放</td><td class="num">${f(c.netPerTon, 1)}</td><td class="num">${f(c.annualNet, 0)}</td><td>负值表示外供蒸汽替代量大于自身排放</td></tr>
        </tbody></table></div>
        <div class="chart-cap">边界说明：仅含运营边界范围一 + 范围二，不含原料上游等范围三；外供蒸汽抵扣单独列示，避免夸大减排。若不计抵扣，请采用“毛排放”${f(c.grossPerTon, 1)} kgCO₂e/t。</div>
      </div>
    </div>`;
    return html;
  }

  // ======================= 4. 三废与清洁治理 =======================
  function waste(m) {
    const w = m.ww, st = m.wwStreams, u = m.utilities, g = m.gas, ind = {};
    m.clean.indicators.forEach(i => ind[i.key] = i);
    let html = '';

    // ---- 废水 ----
    const stageCards = w.stages.map((s, i) => `<div class="stage" title="${esc(s.desc)}">
      <div class="st-no">S${i + 1} · 运行成本 ${f(s.cost, 2)} 元/m³</div>
      <div class="st-name">${esc(s.name)}</div>
      <div class="st-io">COD <b>${f(s.codIn, 0)}</b> → <b>${f(s.codOut, 1)}</b> mg/L（去除 ${f(s.codRemoval, 1)}%）<br>苯胺 <b>${f(s.anIn, 1)}</b> → <b>${f(s.anOut, 2)}</b> mg/L（去除 ${f(s.anRemoval, 1)}%）${s.key === 's4' ? `<br>总氮 <b>${f(s.tnBefore, 1)}</b> → <b>${f(s.tnAfter, 1)}</b> mg/L` : ''}</div>
    </div>`).join('');
    const compRows = w.compliance.map(c => `<tr><td>${esc(c.name)}</td><td class="num">${f(c.value, c.value < 1 ? 3 : 1)}</td><td class="num">${f(c.limit, 1)}</td><td>${esc(c.unit)}</td><td>${c.pass ? '<span class="badge ok">达标</span>' : '<span class="badge bad">超标</span>'}</td></tr>`).join('');
    const chemRows = w.chemicals.map(c => `<tr><td>${esc(c.name)}</td><td class="num">${f(c.kgPerM3, 3)}</td><td class="num">${f(c.tonsYear, 1)}</td><td class="num">${f(c.price, 2)}</td><td class="num">${f(c.costYear / 1e4, 1)}</td></tr>`).join('');
    const costItems = w.stages.map((s, i) => ({ label: 'S' + (i + 1) + ' ' + s.name.replace(/（.*?）/g, '').replace(' + Fenton 氧化', '/Fenton').replace('水解酸化 + UASB 厌氧', 'UASB 厌氧').replace('A/O 生化', 'A/O 生化').replace('调节池 + 隔油/气浮', '调节气浮').replace('深度氧化（Fenton/臭氧催化）+ 过滤', '深度氧化+过滤'), value: w.stageCosts[i], color: w.stageCosts[i] < 0 ? '#12a482' : '#2c8fb8' }));
    costItems.push({ label: '固定运行费', value: w.fixedOpex, color: '#6a5acd' });
    costItems.push({ label: '合计成本', value: w.costPerM3, color: '#0f8a6e' });

    html += `<div class="card">
      <div class="card-h"><div><h3>工艺废水智能诊断与处理流程</h3><div class="sub">推荐流程：调节气浮 → 铁碳微电解/Fenton → 水解酸化 + UASB → A/O → 深度氧化 + 过滤 → 中水回用</div></div>
        <span class="badge ${w.allPass ? 'ok' : 'bad'}">${w.allPass ? '出水全部达标（GB 31571）' : '出水存在超标项'}</span></div>
      <div class="fields">
        ${A.slider('anRecovery', '废水苯胺回收率（萃取/汽提）', 90, 98.5, 0.1, '%', '源头削减关键变量：每提高 1% 少排约 ' + f(st.anBefore * 0.01, 2) + ' kg/t 苯胺入废水')}
        ${A.slider('sepAnConc', '分层后废水苯胺浓度', 15, 45, 1, 'g/L', '苯胺与水部分互溶，分层水相被苯胺饱和（典型 25–35 g/L）')}
        ${A.slider('washWater', '工艺洗涤水', 0.1, 0.8, 0.05, 't/t', '洗涤水越大，溶解损失的苯胺越多、废水量越大')}
        ${A.slider('reuseRate', '中水回用率', 0, 80, 5, '%', '深度处理出水回用于循环水补水、冲洗与绿化')}
      </div>
      <div class="kpis mt12">
        ${A.kpi('废水量', f(st.totalWWTt, 2), 'm³/t', `年处理 ${f(w.annualM3 / 1e4, 1)} 万 m³ · ${f(w.inlet.flowTt * m.tph, 1)} m³/h`)}
        ${A.kpi('进水 COD / 苯胺', f(w.inlet.cod, 0) + ' / ' + f(w.inlet.an, 0), 'mg/L', `氨氮 ${f(w.inlet.nh3n, 0)} mg/L · B/C ≈ ${f(w.inletBc, 2)}`)}
        ${A.kpi('回收苯胺', f(m.reaction.anRecKg, 1), 'kg/t', `年回收 ${f(m.reaction.anRecKg * m.capTa / 1000, 0)} t · 剩余入废水 ${f(m.reaction.anLost, 2)} kg/t`)}
        ${A.kpi('COD 产生量（回收后）', f(ind.codload.value, 2), 'kg/t', '源头削减指标，进入废水处理系统前 ${badge(ind.codload.level)}')}
        ${A.kpi('废水运行成本', f(w.costPerM3, 2), '元/m³', `${f(w.costYearWan, 0)} 万元/a（药剂+电+固定，含沼气抵扣）`)}
        ${A.kpi('出水苯胺 / 总氮', f(w.effluent.an, 2) + ' / ' + f(w.effluent.tn, 1), 'mg/L', `出水 COD ${f(w.effluent.cod, 1)} · 氨氮 ${f(w.effluent.nh3n, 1)} mg/L`)}
      </div>
      <div class="stage-grid mt12">${stageCards}</div>
      <div class="grid2">
        <div>
          <h4 style="margin:14px 0 6px;font-size:13.5px">出水与 GB 31571-2015 直接排放限值对比</h4>
          <div class="table-wrap"><table class="tbl compact"><thead><tr><th>指标</th><th class="num">出水</th><th class="num">限值</th><th>单位</th><th>判定</th></tr></thead><tbody>${compRows}</tbody></table></div>
          <div class="chart-cap">${esc(D.STANDARDS.waterName)}。苯胺类 0.5 mg/L 为参考限值，正式设计请以现行标准文本核对。</div>
          <div class="mt8">${w.diagnosis.map(d => `<div class="note ${d.type === 'warn' ? 'warn' : d.type === 'good' ? 'ok' : 'info'}">${esc(d.text)}</div>`).join('')}</div>
        </div>
        <div>
          <h4 style="margin:14px 0 6px;font-size:13.5px">单元运行成本（元/m³，沼气抵扣计为负）</h4>
          <div class="chart-box">${CH.hbar(costItems, { w: 600, labelW: 150, unit: '元/m³', digits: 2, valW: 92, signed: true })}</div>
          <div class="stat-line mt8">
            <span>UASB 沼气 <b>${f(w.ch4Nm3h, 1)} Nm³/h CH₄</b></span>
            <span>年回收能量 <b>${f(w.biogasGJyear, 0)} GJ</b></span>
            <span>污泥（干基）<b>${f(w.sludgeDsTotal, 2)} kgDS/m³</b></span>
            <span>折湿泥（80% 水）<b>${f(w.sludgeWetKgPerM3, 1)} kg/m³</b></span>
          </div>
        </div>
      </div>
      <h4 style="margin:14px 0 6px;font-size:13.5px">废水处理药剂消耗（随进水浓度自动联动）</h4>
      <div class="table-wrap"><table class="tbl compact"><thead><tr><th>药剂</th><th class="num">kg/m³ 废水</th><th class="num">t/a</th><th class="num">单价 元/kg</th><th class="num">费用 万元/a</th></tr></thead><tbody>${chemRows}<tr class="sum"><td>药剂费合计</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">${f(w.chemicals.reduce((s, c) => s + c.costYear, 0) / 1e4, 1)}</td></tr></tbody></table></div>
    </div>`;

    // ---- 废气 ----
    const v = g.voc, pg = g.purge;
    const vocComp = v.compliance.map(c => `<tr><td>${esc(c.name)}</td><td class="num">${f(c.value, 2)}</td><td class="num">${f(c.limit, 0)}</td><td>${esc(c.unit)}</td><td>${c.pass ? '<span class="badge ok">达标</span>' : '<span class="badge bad">超标</span>'}</td></tr>`).join('');
    html += `<div class="card mt">
      <div class="card-h"><div><h3>VOCs 治理与含氢弛放气资源化</h3><div class="sub">有组织废气：两级冷凝（回收苯胺）+ 活性炭吸附；弛放气：PSA/膜回收 H₂ 后尾气作燃料</div></div>
        <span class="badge ${v.compliance.every(c => c.pass) ? 'ok' : 'bad'}">${v.compliance.every(c => c.pass) ? '有组织废气达标' : '有组织废气超标'}</span></div>
      <div class="fields">
        ${A.slider('vocGasPerTph', '有组织废气量', 200, 1200, 20, 'Nm³/t', '储罐呼吸、精馏不凝气、装车尾气等收集气量')}
        ${A.slider('vocInletConc', '进口苯胺浓度', 200, 3000, 50, 'mg/m³', '冷凝前废气中苯胺浓度（另含其他烃类 400 mg/m³）')}
        ${A.slider('vocCondRecovery', '一级/两级冷凝回收率', 50, 95, 1, '%', '冷凝回收的苯胺返回精馏系统')}
        ${A.slider('vocAdsorbRemoval', '活性炭吸附去除率', 80, 99.5, 0.5, '%', '保障 NMHC 去除率 ≥ 97% 的特别限值要求')}
        ${A.slider('fugitiveFactor', '无组织苯胺排放（LDAR 后）', 0.005, 0.2, 0.005, 'kg/t', '设备密封、取样、装车等无组织排放，靠 LDAR 管控')}
      </div>
      <div class="kpis mt12">
        ${A.kpi('有组织废气量', f(v.flowNm3h, 0), 'Nm³/h', `${f(v.gasPerTon, 0)} Nm³/t · 年 ${f(v.gasPerTon * m.capTa / 1e4, 0)} 万 Nm³`)}
        ${A.kpi('排放苯胺', f(v.anAfterAds, 2), 'mg/m³', `进口 ${f(v.inletAn, 0)} → 冷凝后 ${f(v.anAfterCond, 1)} → 吸附后 ${f(v.anAfterAds, 2)}`)}
        ${A.kpi('排放 NMHC', f(v.nmhcOutlet, 1), 'mg/m³', `进口 ${f(v.nmhcInlet, 0)} · 去除率 ${f(v.vocRemovalPct, 2)}%`)}
        ${A.kpi('年回收苯胺（冷凝）', f(v.anRecoveredTa, 1), 't/a', `折 ${f(v.anRecoveredVOC, 3)} kg/t 产品`)}
        ${A.kpi('无组织排放', f(g.fugitiveTa, 1), 't/a', `${f(g.fugitiveKgT, 3)} kg/t · 有组织+无组织合计 ${f(g.totalVocTa, 1)} t/a`)}
        ${A.kpi('弛放气 H₂ 回收', f(pg.h2RecoveredNm3T, 1), 'Nm³/t', `弛放气 ${f(pg.purgeNm3h, 0)} Nm³/h · 尾气 ${f(pg.offgasNm3h, 0)} Nm³/h`) }
      </div>
      <div class="grid2">
        <div>
          <h4 style="margin:14px 0 6px;font-size:13.5px">有组织废气排放与 GB 31571 限值对比</h4>
          <div class="table-wrap"><table class="tbl compact"><thead><tr><th>污染物</th><th class="num">排放值</th><th class="num">限值</th><th>单位</th><th>判定</th></tr></thead><tbody>${vocComp}</tbody></table></div>
          <div class="chart-cap">${esc(D.STANDARDS.airName)}。NMHC 去除率按 (进口 − 出口)/进口 计算。</div>
        </div>
        <div>
          <h4 style="margin:14px 0 6px;font-size:13.5px">弛放气与尾气衡算</h4>
          <div class="table-wrap"><table class="tbl compact"><tbody>
            ${kvRows([
              ['弛放气量', f(pg.purgeNm3T, 2) + ' Nm³/t', f(pg.purgeNm3h, 1) + ' Nm³/h'],
              ['弛放气 H₂ 回收量', f(pg.h2RecoveredNm3T, 2) + ' Nm³/t', f(pg.recoveredNm3h, 1) + ' Nm³/h'],
              ['尾气量', f(pg.offgasNm3T, 2) + ' Nm³/t', f(pg.offgasNm3h, 1) + ' Nm³/h'],
              ['尾气 H₂ 体积分数', f(pg.offgasH2VolPct, 1) + '%', '—'],
              ['尾气低热值', f(pg.offgasLHV, 2) + ' MJ/Nm³', f(pg.offgasMJt, 1) + ' MJ/t'],
              ['年可回收能量', f(pg.offgasGJyear, 0) + ' GJ/a', '折天然气 ' + f(pg.offgasMJt / 35.6, 2) + ' Nm³/t'],
              ['废活性炭', f(v.carbonTa, 2) + ' t/a', f((v.carbonTa * 1000 / m.capTa), 2) + ' kg/t']
            ])}
          </tbody></table></div>
        </div>
      </div>
    </div>`;

    // ---- 固废 ----
    const solidRows = m.solid.map(s => `<tr>
      <td><b>${esc(s.name)}</b><div class="small muted">${esc(s.formula)}</div></td>
      <td class="num">${f(s.tons, 2)}</td>
      <td>${esc(s.category)}<div class="small muted">${esc(s.route)}</div></td>
      <td class="num">${f(s.price, 0)}</td>
      <td class="num">${f(s.costWan, 2)}</td>
      <td class="w">${esc(s.advice)}</td>
    </tr>`).join('');
    html += `<div class="card mt">
      <div class="card-h"><div><h3>固体废物产生、属性与资源化</h3><div class="sub">危废代码以现行《国家危险废物名录》及鉴别结果为准，须执行申报、联单与资质单位处置</div></div></div>
      <div class="fields cols3">
        ${A.slider('catUse', '催化剂单耗', 0.1, 0.5, 0.01, 'kg/t', 'Cu-SiO₂ 废催化剂产生量；延长寿命可直接减量')}
        ${A.slider('catDisposalPrice', '废催化剂处置单价', 1000, 8000, 100, '元/t', '再生/资源化可显著降低该费用与碳排')}
        ${A.slider('tarPrice', '精馏残渣处置单价', 1000, 6000, 100, '元/t', 'HW11 精馏残渣焚烧或资源化')}
        ${A.slider('carbonPrice', '废活性炭处置单价', 1000, 6000, 100, '元/t', 'HW49 废活性炭再生/焚烧')}
        ${A.slider('sludgePrice', '废水污泥处置单价', 200, 2000, 50, '元/t', '按含水率 80% 湿泥计，待危险特性鉴别')}
      </div>
      <div class="table-wrap mt12"><table class="tbl compact"><thead><tr><th>固废名称 / 产生系数</th><th class="num">产生量 t/a</th><th>类别 / 处置路线</th><th class="num">单价 元/t</th><th class="num">处置费 万元/a</th><th>减量建议</th></tr></thead><tbody>${solidRows}<tr class="sum"><td>合计</td><td class="num">${f(m.solid.reduce((s, x) => s + x.tons, 0), 1)}</td><td>其中危险废物 ${f(m.solid.slice(0, 3).reduce((s, x) => s + x.tons, 0), 1)} t/a（不含污泥）</td><td class="num">—</td><td class="num">${f(m.solidCostYear / 1e4, 1)}</td><td></td></tr></tbody></table></div>
    </div>`;
    return html;
  }

  // ======================= 5. 多目标寻优 =======================
  function boundsTable() {
    const rows = [
      ['反应温度 T', '215 – 270', '℃', '升高提高转化率，但超过 250 ℃ 后苯胺选择性下降、环己胺与焦油增加'],
      ['反应压力 P', '0.20 – 0.70', 'MPa', '升压提高转化率与 H₂ 分压，但增加压缩电耗并促进深度加氢'],
      ['氢油比 H₂/NB', '4.2 – 8.0', 'mol/mol', '提高转化率与移热，但循环压缩电耗与弛放损失增大'],
      ['苯胺回收率', '90 – 98.5', '%', '萃取/汽提回收废水中的苯胺，降低 COD 负荷、毒性与 Fenton 药耗'],
      ['弛放气 H₂ 回收率', '60 – 94', '%', 'PSA/膜回收，降低新鲜氢单耗与制氢碳排']
    ];
    return `<div class="table-wrap mt8"><table class="tbl compact"><thead><tr><th>决策变量</th><th>取值范围</th><th>单位</th><th>对目标的影响</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${r[0]}</b></td><td class="num">${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function frontPickHtml(opt) {
    const i = A.state.pickFront;
    if (i == null || !opt.front[i]) return `<div class="empty">点击上方图中帕累托前沿上的绿色圆点（或下表「应用」按钮），可查看该方案的决策变量与指标，并一键应用到全流程。</div>`;
    const pt = opt.front[i];
    return `<div class="opt-pick">
      <b>前沿点 #${i + 1}</b>（利润—碳排非支配解）<br>
      温度 ${f(pt.x.temp, 1)} ℃ · 压力 ${f(pt.x.pressure, 3)} MPa · H₂/NB ${f(pt.x.h2NbRatio, 2)} · 苯胺回收率 ${f(pt.x.anRecovery, 1)}% · 弛放氢回收率 ${f(pt.x.h2PurgeRecovery, 0)}%<br>
      转化率 ${f(pt.s.conv, 2)}% · 苯胺选择性 ${f(pt.s.selAN, 2)}% · 环己胺 ${f(pt.s.selCHA, 2)}%<br>
      年净利润 <b>${f(pt.profit, 0)} 万元</b> · 净碳排 <b>${f(pt.carbon, 1)} kg/t</b> · 清洁生产指数 <b>${f(pt.index, 1)}（${esc(pt.levelName)}）</b> · 综合得分 ${f(pt.score, 3)}
      <div class="row mt8"><button class="btn primary sm" data-act="apply-front" data-idx="${i}">应用该点参数到全流程</button><button class="btn ghost sm" data-act="clear-pick">收起</button></div>
    </div>`;
  }

  function cmpKpi(label, before, after, unit, d, lowerBetter) {
    const diff = after - before;
    const good = lowerBetter ? diff < 0 : diff > 0;
    const cls = Math.abs(diff) < 1e-9 ? 'muted' : (good ? 'up' : 'down');
    const sign = diff > 0 ? '+' : '';
    return `<div class="kpi"><div class="k-label">${label}</div><div class="k-value">${f(after, d)}<small>${unit}</small></div><div class="k-foot">寻优前 ${f(before, d)} · <span class="${cls}">${sign}${f(diff, d)}</span></div></div>`;
  }

  function optimize(m) {
    const opt = A.state.opt, st = A.state;
    let html = `<div class="card">
      <div class="card-h"><div><h3>多目标参数寻优</h3><div class="sub">5 个决策变量 · 目标：年净利润最大、单位净碳排最小、清洁生产指数最高</div></div>
        <div class="row">${opt ? `<button class="btn amber" data-act="reopt">重新寻优</button>` : ''}${st.optApplied ? `<button class="btn danger" data-act="undo-opt">撤销寻优并恢复寻优前参数</button>` : ''}</div></div>
      <p class="card-desc">算法流程：① 在决策变量边界内用固定随机种子采样 2,200 组方案（同一输入下结果可复现，便于写入设计说明书）；② 每组方案经代理模型得到转化率/选择性，再由全流程模型自动算出利润、碳排与清洁生产指数；③ 对样本做非支配排序，得到“利润—碳排”帕累托前沿；④ 综合得分 = 0.55×利润(归一化) + 0.25×指数(归一化) + 0.20×(1 − 碳排归一化)，并对最优样本做坐标模式局部精细搜索。</p>
      ${boundsTable()}
      ${!opt ? `<div class="note info mt12">尚未运行寻优。点击下方按钮或右上角「一键智能寻优」，约 1 秒内给出推荐参数并自动应用到全流程。</div><div class="row mt12"><button class="btn amber" data-act="optimize">运行多目标寻优（约 1 秒）</button></div>` : ''}
    </div>`;
    if (!opt) return html;

    const cur = opt.current, b = opt.best;
    html += `<div class="kpis mt">
      ${cmpKpi('年净利润', cur.profit, m.econ.netProfitWan, '万元/a', 0, false)}
      <div class="kpi accent"><div class="k-label">清洁生产水平</div><div class="k-value">${esc(m.clean.levelName)}<small>指数 ${f(m.clean.index, 1)}</small></div><div class="k-foot">寻优前 ${esc(cur.levelName)} · 指数 ${f(cur.index, 1)} · <span class="${m.clean.index >= cur.index ? 'up' : 'down'}" style="color:${m.clean.index >= cur.index ? '#9ff0d6' : '#ffc2c2'}">${m.clean.index >= cur.index ? '+' : ''}${f(m.clean.index - cur.index, 1)}</span></div></div>
      ${cmpKpi('单位净碳排', cur.carbon, m.carbon.netPerTon, 'kgCO₂e/t', 1, true)}
      ${cmpKpi('硝基苯单耗', cur.nb, m.clean.indicators[4].value, 'kg/t', 1, true)}
      ${cmpKpi('氢气单耗', cur.h2, m.clean.indicators[5].value, 'Nm³/t', 1, true)}
      ${cmpKpi('蒸汽外供', cur.steamExport, m.utilities.steamExport, 't/t', 3, false)}
    </div>`;

    html += `<div class="card mt">
      <div class="card-h"><div><h3>帕累托前沿：年净利润 — 单位净碳排</h3><div class="sub">彩色散点 = 采样方案（按清洁生产等级着色）；绿色连线与圆点 = 非支配前沿；红色星 = 综合得分最优推荐点</div></div>
        <span class="small muted">共评估 ${opt.count} 个方案 · 随机种子 ${opt.seed} · 耗时 ${opt.ms || '—'} ms</span></div>
      <div class="chart-box">${CH.pareto(opt, cur)}</div>
      <div id="frontPick">${frontPickHtml(opt)}</div>
    </div>`;

    // 推荐点参数对比
    const bp = opt.baseParams || opt.base, bx = b.x, bs = b.s;
    const rows = [
      ['反应温度 T', '℃', bp.temp, bx.temp, 1, 'current'],
      ['反应压力 P', 'MPa', bp.pressure, bx.pressure, 2, 'current'],
      ['氢油比 H₂/NB', 'mol/mol', bp.h2NbRatio, bx.h2NbRatio, 2, 'current'],
      ['苯胺回收率', '%', bp.anRecovery, bx.anRecovery, 1, 'current'],
      ['弛放气 H₂ 回收率', '%', bp.h2PurgeRecovery, bx.h2PurgeRecovery, 1, 'current'],
      ['单程转化率（代理模型）', '%', bp.conv, bs.conv, 2, 'sur'],
      ['苯胺选择性（代理模型）', '%', bp.selAN, bs.selAN, 2, 'sur'],
      ['环己胺选择性（代理模型）', '%', bp.selCHA, bs.selCHA, 2, 'sur']
    ];
    const paramRows = rows.map(r => {
      const curV = r[5] === 'current' ? m.p[['temp', 'pressure', 'h2NbRatio', 'anRecovery', 'h2PurgeRecovery'][rows.indexOf(r)]] : m.p[['conv', 'selAN', 'selCHA'][rows.indexOf(r) - 5]];
      return `<tr><td>${r[0]}</td><td class="num">${f(r[2], r[4])}</td><td class="num"><b>${f(r[3], r[4])}</b></td><td class="num">${f(curV, r[4])}</td><td>${r[1]}</td></tr>`;
    }).join('');
    const frontRows = opt.front.map((p, i) => `<tr>
      <td>#${i + 1}</td><td class="num">${f(p.x.temp, 1)}</td><td class="num">${f(p.x.pressure, 2)}</td><td class="num">${f(p.x.h2NbRatio, 2)}</td>
      <td class="num">${f(p.x.anRecovery, 1)}</td><td class="num">${f(p.x.h2PurgeRecovery, 0)}</td>
      <td class="num">${f(p.profit, 0)}</td><td class="num">${f(p.carbon, 1)}</td><td class="num">${f(p.index, 1)}</td>
      <td><span class="badge lv${p.level}">${esc(p.levelName)}</span></td>
      <td><button class="btn sm" data-act="apply-front" data-idx="${i}">应用</button></td></tr>`).join('');
    html += `<div class="grid2">
      <div class="card">
        <div class="card-h"><div><h3>推荐点参数对比</h3><div class="sub">推荐点已按 0.5 ℃ / 0.01 MPa / 0.1 取整后应用；“当前”列为正在生效的参数</div></div></div>
        <div class="table-wrap"><table class="tbl compact"><thead><tr><th>参数</th><th class="num">寻优前</th><th class="num">推荐点</th><th class="num">当前</th><th>单位</th></tr></thead><tbody>${paramRows}</tbody></table></div>
        <div class="note ${m.clean.worstLevel === 1 ? 'ok' : 'info'} mt12">${m.clean.worstLevel === 1 ? '当前方案 8 项清洁生产指标全部达到一级（国际先进水平）。' : '当前方案仍有指标未达一级，可继续「重新寻优」或手动微调后再次寻优。'}${st.optApplied ? '' : ' 当前显示的寻优结果尚未应用，可点击「重新寻优」自动应用。'}</div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>帕累托前沿方案清单（${opt.front.length} 个非支配解）</h3><div class="sub">从偏经济（上表末行附近）到偏低碳（下表首行附近）连续分布</div></div></div>
        <div class="table-wrap" style="max-height:360px;overflow:auto"><table class="tbl compact"><thead><tr><th>#</th><th class="num">T ℃</th><th class="num">P MPa</th><th class="num">H₂/NB</th><th class="num">回收率 %</th><th class="num">H₂回收 %</th><th class="num">净利润 万元</th><th class="num">碳排 kg/t</th><th class="num">指数</th><th>等级</th><th></th></tr></thead><tbody>${frontRows}</tbody></table></div>
      </div>
    </div>`;
    return html;
  }

  // ======================= 6. 清洁生产评价 =======================
  function clean(m) {
    const cl = m.clean, wk = worstKey(m);
    const cnt = { 1: 0, 2: 0, 3: 0, 4: 0 }; cl.indicators.forEach(i => cnt[i.level]++);
    let html = '';
    html += `<div class="card" style="border-left:6px solid ${cl.levelColor}">
      <div class="row between">
        <div>
          <div class="small muted" style="font-weight:700;letter-spacing:.5px">清洁生产水平综合评价</div>
          <div class="row" style="gap:14px;margin-top:4px">
            <div style="font-size:34px;font-weight:800;color:${cl.levelColor};line-height:1.1">${esc(cl.levelName)}</div>
            <div><div style="font-weight:700">${esc(cl.levelDesc)}</div><div class="small muted">短板指标：${wk ? esc(cl.indicators.find(i => i.key === wk).name) + '（' + esc(cl.indicators.find(i => i.key === wk).levelName) + '）' : '无，全部达到一级'}</div></div>
          </div>
        </div>
        <div style="text-align:right">
          <div class="small muted">清洁生产指数（加权）</div>
          <div style="font-size:34px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums">${f(cl.index, 1)}<span class="small muted" style="font-weight:600"> / 100</span></div>
          <div class="small muted">一级 ${cnt[1]} 项 · 二级 ${cnt[2]} 项 · 三级 ${cnt[3]} 项 · 未达三级 ${cnt[4]} 项</div>
        </div>
      </div>
    </div>`;

    const rows = cl.indicators.map(i => {
      const th = i.dir === 'lower' ? `≤ ${f(i.th[0], i.th[0] < 20 ? 2 : 1)} / ${f(i.th[1], i.th[1] < 20 ? 2 : 1)} / ${f(i.th[2], i.th[2] < 20 ? 2 : 1)}` : `≥ ${f(i.th[0], 0)} / ${f(i.th[1], 0)} / ${f(i.th[2], 0)}`;
      return `<tr class="${i.key === wk ? 'hl' : ''}">
        <td><b>${esc(i.name)}</b>${i.key === wk ? ' <span class="badge lv4">短板</span>' : ''}<div class="small muted">权重 ${(i.weight * 100).toFixed(0)}% · ${i.dir === 'lower' ? '越小越优' : '越大越优'} · 一/二/三级阈值 ${th} ${esc(i.unit)}</div></td>
        <td class="num"><b>${f(i.value, Math.abs(i.value) < 20 ? 2 : 1)}</b> <span class="small muted">${esc(i.unit)}</span></td>
        <td class="nowrap">${badge(i.level)}</td>
        <td class="num">${i.score}</td>
        <td class="num">${f(i.weighted, 1)}</td>
        <td>${esc(i.gapText)}</td>
      </tr>`;
    }).join('');
    html += `<div class="grid-2-1">
      <div class="card">
        <div class="card-h"><div><h3>8 项量化指标逐项对标</h3><div class="sub">按“短板决定等级”定级：最终等级 = 各指标所处最差级别；指数 = Σ 权重 × 得分（一级 100、二级 80、三级 60、未达三级 25）</div></div></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>指标 / 阈值</th><th class="num">当前值</th><th>判定</th><th class="num">得分</th><th class="num">加权</th><th>差距提示</th></tr></thead><tbody>${rows}<tr class="sum"><td>合计</td><td class="num">—</td><td>${badge(cl.worstLevel)}</td><td class="num">—</td><td class="num">${f(cl.index, 1)}</td><td>${esc(cl.levelDesc)}</td></tr></tbody></table></div>
        <div class="chart-cap">阈值说明：指标阈值与权重为竞赛设计阶段构建的参考基准（参考行业先进水平与排放标准设定），不代表官方发布的苯胺行业专用评价标准；正式评价请以现行有效标准为准，可在 js/data.js 的 INDICATORS 中修改。</div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>指标雷达</h3><div class="sub">越靠外越好（满分 100）</div></div></div>
        <div class="chart-box" style="max-width:400px;margin:0 auto">${CH.radar(radarItems(m))}</div>
        <div class="ind-list mt8">${cl.indicators.map(i => indRow(i, wk)).join('')}</div>
      </div>
    </div>`;

    html += `<div class="card mt">
      <div class="card-h"><div><h3>清洁生产改进建议（自动生成）</h3><div class="sub">按“源头削减 → 过程控制 → 循环利用 → 末端治理”排序</div></div></div>
      ${recsHtml(m)}
    </div>`;
    return html;
  }

  // ======================= 7. 技术经济 =======================
  function econ(m) {
    const e = m.econ, p = m.p;
    let html = '';
    html += `<div class="kpis">
      ${A.kpi('项目总投资', f(e.totalInvest, 0), '万元', `固定资产 ${f(e.fixedAssets, 0)} + 流动资金 ${f(e.workingCapital, 0)}`)}
      ${A.kpi('营业收入', f(e.revenueWan, 0), '万元/a', `${f(e.revPerTon, 0)} 元/t × ${f(m.capTa / 1e4, 0)} 万 t`)}
      ${A.kpi('总成本费用', f(e.totalCostWan, 0), '万元/a', `单位成本 ${f(e.unitCost, 0)} 元/t · 可变 ${f(e.varPerTon, 0)} 元/t`)}
      ${A.kpi('年净利润（税后）', f(e.netProfitWan, 0), '万元/a', `EBITDA ${f(e.ebitdaWan, 0)} 万元 · 净利率 ${f(e.marginPct, 1)}%`)}
      ${A.kpi('内部收益率 IRR', e.irr == null ? '—' : f(e.irr, 1), '%', `基准折现率 ${f(p.econ.discountRate, 1)}%（税后，含建设期）`)}
      ${A.kpi('净现值 NPV', f(e.npvWan, 0), '万元', `折现率 ${f(p.econ.discountRate, 1)}% · 建设期 ${p.econ.constructionYears} 年 / 运营期 ${p.econ.operationYears} 年`)}
      ${A.kpi('静态投资回收期', e.payback == null ? '—' : f(e.payback, 2), '年', '自建设期第 1 年起算（含建设期）')}
      ${A.kpi('盈亏平衡点', f(e.bep, 1), '%', '生产能力利用率；越低抗风险能力越强')}
    </div>`;

    html += `<div class="card mt">
      <div class="card-h"><div><h3>价格与财务参数</h3><div class="sub">修改任一参数，利润、IRR/NPV、清洁生产指数与所有图表立即联动</div></div></div>
      <div class="small muted" style="font-weight:700;margin:2px 0 2px">产品与原料价格</div>
      <div class="fields cols3">
        ${A.slider('econ.anPrice', '苯胺售价', 9000, 20000, 100, '元/t', '第一敏感因素；建议用 2024–2026 年均价做压力测试')}
        ${A.slider('econ.nbPrice', '硝基苯价格', 5000, 12000, 100, '元/t', '第一大成本项，约占营业成本 79%')}
        ${A.slider('econ.h2Price', '氢气价格', 1.0, 4.0, 0.1, '元/Nm³', '按 PSA 变压吸附制氢到界区价估算')}
        ${A.slider('econ.elecPrice', '电价', 0.40, 1.00, 0.01, '元/kWh', '大工业到户电价（含基本电费折算）')}
        ${A.slider('econ.steamPrice', '外购蒸汽价', 150, 300, 5, '元/t', '仅当副产蒸汽不足时发生')}
        ${A.slider('econ.steamExportPrice', '外供蒸汽结算价', 100, 260, 5, '元/t', '富余蒸汽外供的结算价格')}
        ${A.slider('econ.waterPrice', '新鲜水价', 3, 8, 0.5, '元/t', '工业用水到厂价')}
        ${A.slider('econ.catPrice', '催化剂采购价', 80, 300, 10, '元/kg', 'Cu-SiO₂ 催化剂（含更换与还原）')}
        ${A.slider('econ.chaPrice', '环己胺售价', 8000, 20000, 500, '元/t', '副产环己胺按等外品/工业级计价')}
        ${A.slider('econ.ngPrice', '天然气价格', 2.0, 5.0, 0.1, '元/Nm³', '用于尾气燃料回收折价')}
      </div>
      <hr class="divider">
      <div class="small muted" style="font-weight:700;margin:2px 0 2px">费用与财务假设</div>
      <div class="fields cols3">
        ${A.slider('econ.laborCount', '定员人数', 60, 200, 5, '人', '四班三运转 + 管理与技术人员')}
        ${A.slider('econ.laborCost', '人均年人工成本', 10, 25, 1, '万元/人·a', '含社保、公积金与福利')}
        ${A.slider('econ.maintRate', '维修费率', 1, 5, 0.1, '% 固定资产', '按固定资产原值计提')}
        ${A.slider('econ.otherMfg', '其他制造费用', 200, 1200, 50, '万元/a', '含安全环保、办公、检测等')}
        ${A.slider('econ.adminRate', '管理及销售费率', 1, 5, 0.1, '% 营收', '按营业收入计提')}
        ${A.slider('econ.taxRate', '企业所得税率', 15, 25, 1, '%', '未考虑高新技术企业优惠')}
        ${A.slider('econ.discountRate', '基准折现率', 5, 15, 0.5, '%', '用于计算 NPV；石油化工行业常取 8%–10%')}
        ${A.slider('econ.constructionYears', '建设期', 1, 3, 1, '年', '投资按建设期均匀投入')}
        ${A.slider('econ.operationYears', '运营期', 10, 20, 1, '年', '期末回收流动资金与 5% 固定资产残值')}
        ${A.slider('econ.scaleExp', '规模指数', 0.5, 0.8, 0.05, '—', '投资 = 基准投资 × (产能/10 万 t)^指数')}
      </div>
    </div>`;

    // 现金流 + 关键指标
    const cfPts = e.cumSeries.map(c => ({ x: c.year, y: c.cum }));
    const xTicks = e.cumSeries.filter(c => c.year % 2 === 0 || c.year === e.cumSeries.length - 1).map(c => c.year);
    const cfChart = CH.lineChart({
      w: 720, h: 320, series: [{ name: '累计净现金流', pts: cfPts, area: true, color: '#0f8a6e' }],
      xTicks, thresholds: [{ y: 0, label: '累计为零', color: '#9cb1ad' }],
      xLabel: '年份（第 1 年起为建设期，含建设期）', yLabel: '累计净现金流 / 万元', xFmt: v => 'Y' + Math.round(v), yFmt: v => f(v, 0), aria: '累计净现金流曲线'
    });
    const capexRows = e.capexItems.map(c => `<tr><td>${esc(c.name)}</td><td class="num">${f(c.value, 0)}</td><td class="num">${f(c.value / e.totalInvest * 100, 1)}%</td></tr>`).join('');
    html += `<div class="grid2">
      <div class="card">
        <div class="card-h"><div><h3>累计净现金流曲线</h3><div class="sub">税后；曲线由负转正的年份即静态投资回收期 ${e.payback == null ? '（运营期内未回收）' : f(e.payback, 2) + ' 年'}</div></div></div>
        <div class="chart-box">${cfChart}</div>
        <div class="table-wrap mt8"><table class="tbl compact"><tbody>
          ${kvRows([
            ['IRR（税后）', e.irr == null ? '—' : f(e.irr, 2) + ' %', e.irr != null && e.irr >= p.econ.discountRate ? '≥ 基准折现率，方案可行' : '低于基准折现率'],
            ['NPV（i = ' + f(p.econ.discountRate, 1) + '%）', f(e.npvWan, 0) + ' 万元', e.npvWan > 0 ? 'NPV > 0，方案可行' : 'NPV ≤ 0，方案不可行'],
            ['静态投资回收期', e.payback == null ? '—' : f(e.payback, 2) + ' 年', '含建设期'],
            ['盈亏平衡点', f(e.bep, 1) + ' %', '生产能力利用率']
          ])}
        </tbody></table></div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>投资估算与关键财务指标</h3><div class="sub">概念设计精度（±30%）；基准 10 万 t/a 总投资 4.6 亿元，按规模指数折算</div></div></div>
        <div class="table-wrap"><table class="tbl compact"><thead><tr><th>投资构成</th><th class="num">万元</th><th class="num">占总投资</th></tr></thead><tbody>${capexRows}
          <tr><td>流动资金</td><td class="num">${f(e.workingCapital, 0)}</td><td class="num">${f(e.workingCapital / e.totalInvest * 100, 1)}%</td></tr>
          <tr class="sum"><td>项目总投资</td><td class="num">${f(e.totalInvest, 0)}</td><td class="num">100.0%</td></tr></tbody></table></div>
        <div class="table-wrap mt8"><table class="tbl compact"><tbody>
          ${kvRows([
            ['营业收入', f(e.revenueWan, 0) + ' 万元/a', f(e.revPerTon, 0) + ' 元/t'],
            ['可变成本', f(e.varWan, 0) + ' 万元/a', f(e.varPerTon, 0) + ' 元/t'],
            ['固定费用（人工+维修+其他+管理）', f(e.fixedWan, 0) + ' 万元/a', '折旧 ' + f(e.depreciationWan, 0) + ' 万元/a'],
            ['总成本费用', f(e.totalCostWan, 0) + ' 万元/a', '单位成本 ' + f(e.unitCost, 0) + ' 元/t'],
            ['EBITDA', f(e.ebitdaWan, 0) + ' 万元/a', f(e.ebitdaPerTon, 0) + ' 元/t'],
            ['利润总额 / 所得税', f(e.ebitWan, 0) + ' / ' + f(e.taxWan, 0) + ' 万元/a', '税率 ' + f(p.econ.taxRate, 0) + '%'],
            ['<b>净利润</b>', '<b>' + f(e.netProfitWan, 0) + ' 万元/a</b>', f(e.netProfitPerTon, 0) + ' 元/t']
          ])}
        </tbody></table></div>
      </div>
    </div>`;

    // 收入构成 / 可变成本构成
    const revItems = e.revItems.map((it, i) => ({ label: it.name, value: it.perTon, color: CH.PALETTE[i % CH.PALETTE.length] }));
    const varItems = e.varItems.map((it, i) => ({ label: it.name, value: it.perTon, color: CH.PALETTE[i % CH.PALETTE.length] }));
    html += `<div class="grid2">
      <div class="card">
        <div class="card-h"><div><h3>营业收入构成（元/t 苯胺）</h3><div class="sub">合计 ${f(e.revPerTon, 0)} 元/t · 年 ${f(e.revenueWan, 0)} 万元</div></div></div>
        <div class="chart-box">${CH.hbar(revItems, { w: 600, labelW: 158, unit: '元/t', digits: 0, valW: 92 })}</div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>可变成本构成（元/t 苯胺）</h3><div class="sub">合计 ${f(e.varPerTon, 0)} 元/t · 年 ${f(e.varWan, 0)} 万元</div></div></div>
        <div class="chart-box">${CH.hbar(varItems, { w: 600, labelW: 188, unit: '元/t', digits: 0, valW: 88, rowH: 26 })}</div>
      </div>
    </div>`;

    // 成本费用 + 敏感性
    const varRows = e.varItems.map(it => `<tr><td>${esc(it.name)}</td><td class="num">${f(it.perTon, 0)}</td><td class="num">${f(it.perTon * m.capTa / 1e4, 0)}</td><td class="small muted">${esc(it.note)}</td></tr>`).join('');
    const fixedRows = e.fixedItems.map(it => `<tr><td>${esc(it.name)}</td><td class="num">${f(it.wan, 0)}</td><td class="num">${f(it.wan / m.capTa * 1e4, 0)}</td><td class="small muted">—</td></tr>`).join('');
    html += `<div class="grid2">
      <div class="card">
        <div class="card-h"><div><h3>总成本费用明细</h3><div class="sub">采用要素成本法估算，不含财务费用</div></div></div>
        <div class="table-wrap" style="max-height:420px;overflow:auto"><table class="tbl compact"><thead><tr><th>项目</th><th class="num">元/t</th><th class="num">万元/a</th><th>计算依据</th></tr></thead><tbody>
          ${varRows}
          <tr class="sum"><td>可变成本小计</td><td class="num">${f(e.varPerTon, 0)}</td><td class="num">${f(e.varWan, 0)}</td><td></td></tr>
          ${fixedRows}
          <tr><td>折旧费（12 年直线，残值 5%）</td><td class="num">${f(e.depreciationWan / m.capTa * 1e4, 0)}</td><td class="num">${f(e.depreciationWan, 0)}</td><td class="small muted">固定资产 × 95% ÷ 12</td></tr>
          <tr class="sum"><td>总成本费用</td><td class="num">${f(e.unitCost, 0)}</td><td class="num">${f(e.totalCostWan, 0)}</td><td></td></tr>
        </tbody></table></div>
        <div class="chart-cap">其中废水处理 ${f(e.wwCostYear / 1e4, 0)} 万元/a、固废处置 ${f(e.solidCostYear / 1e4, 0)} 万元/a 已按单元核算计入；污泥处置费在固废中列支，废水成本中不重复计入。</div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>敏感性分析（对年净利润的影响）</h3><div class="sub">单因素变动，其他条件不变；按税后利润变动额排序</div></div></div>
        <div class="chart-box">${CH.tornado(e.tornado)}</div>
        <div class="note info mt12">第一敏感因素是<b>苯胺售价</b>与<b>硝基苯价差</b>，其次为负荷率与氢气价格。清洁生产措施（提高收率、降低单耗、余热副产蒸汽）本质上是在成本端构建安全边际：单耗每降低 1 kg/t 硝基苯，年增利约 ${f(1 * p.econ.nbPrice * m.capTa / 1e4 * (1 - p.econ.taxRate / 100), 0)} 万元。</div>
      </div>
    </div>`;

    // 清洁生产效益
    const cbRows = e.cleanBenefits.map(b => `<tr><td>${esc(b.name)}</td><td class="num">${f(b.value, 0)}</td><td>${esc(b.note)}</td></tr>`).join('');
    const cbTotal = e.cleanBenefits.reduce((s, b) => s + b.value, 0);
    html += `<div class="card mt">
      <div class="card-h"><div><h3>清洁生产带来的直接经济效益（可货币化部分）</h3><div class="sub">仅统计可直接计价的部分：蒸汽、氢气、回收苯胺、中水与尾气燃料；未计入危废减量、碳交易与合规风险规避收益</div></div></div>
      <div class="table-wrap"><table class="tbl compact"><thead><tr><th>收益项</th><th class="num">万元/a</th><th>计算口径</th></tr></thead><tbody>${cbRows}<tr class="sum"><td>合计</td><td class="num">${f(cbTotal, 0)}</td><td>相当于年净利润的 ${f(cbTotal / Math.max(e.netProfitWan, 1) * 100, 0)}%</td></tr></tbody></table></div>
    </div>`;
    return html;
  }

  // ======================= 8. 安全与预警 =======================
  function hse(m) {
    const p = m.p;
    let html = `<div class="card">
      <div class="card-h"><div><h3>动态工况预警与应急处置（模拟演示）</h3><div class="sub">以当前方案参数为正常基线，模拟异常工况演化；参数越过阈值自动分级并给出处置要点</div></div></div>
      <div id="simPanel"></div>
    </div>`;

    html += `<div class="grid-2-1">
      <div class="card">
        <div class="card-h"><div><h3>苯胺泄漏扩散估算（Gaussian 羽流）</h3><div class="sub">连续稳态泄漏、地面轴线浓度；Briggs 开阔乡村扩散参数（稳定度 B–F）</div></div></div>
        <div class="fields">
          ${A.dispField('q', '泄漏源强 Q', 0.02, 2, 0.02, 'kg/s')}
          ${A.dispField('u', '风速 u（10 m）', 0.5, 8, 0.1, 'm/s')}
          ${A.dispField('H', '有效源高 H', 0, 10, 0.5, 'm')}
          <div class="field"><div class="field-head"><label>大气稳定度</label></div>
            <select class="sel" data-disp="stab" style="width:100%;margin:7px 0 2px">
              ${[['B', 'B · 不稳定（强日照、弱风）'], ['C', 'C · 弱不稳定'], ['D', 'D · 中性（阴天/大风）'], ['E', 'E · 弱稳定'], ['F', 'F · 稳定（逆温、静小风）']].map(s => `<option value="${s[0]}" ${A.state.disp.stab === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}
            </select><div class="hint">稳定度越接近 F，垂直扩散越弱，下风向高浓度延伸越远</div></div>
        </div>
        <div id="dispOut" class="mt12"></div>
      </div>
      <div class="card">
        <div class="card-h"><div><h3>HAZOP 风险矩阵（内置 ${D.HAZOP.length} 条偏差）</h3><div class="sub">R = L × S；点击单元格按风险等级筛选下方偏差表</div></div></div>
        <div id="riskMat" class="chart-box" style="max-width:420px;margin:0 auto">${CH.riskMatrix(D.HAZOP)}</div>
        <div class="risk-legend">
          <span><i style="background:#f3b0ac"></i>重大风险 R ≥ 20</span><span><i style="background:#f8d3a3"></i>较大风险 12–19</span>
          <span><i style="background:#f5e7a8"></i>一般风险 6–11</span><span><i style="background:#c4e3da"></i>低风险 ≤ 5</span>
        </div>
      </div>
    </div>`;

    const nodes = [['all', '全部节点']]; const seen = {};
    D.HAZOP.forEach(r => { if (!seen[r.node]) { seen[r.node] = 1; nodes.push([r.node, r.node + ' ' + r.nodeName]); } });
    html += `<div class="card mt">
      <div class="card-h"><div><h3>HAZOP 偏差分析表</h3><div class="sub">引导词 + 工艺参数 → 偏差 → 原因 → 后果 → 现有安全措施 → 建议措施</div></div>
        <div class="row">
          <select class="sel" data-hazop="node" aria-label="按节点筛选">${nodes.map(n => `<option value="${n[0]}" ${A.state.hazop.node === n[0] ? 'selected' : ''}>${esc(n[1])}</option>`).join('')}</select>
          <select class="sel" id="hazopBandSel" data-hazop="band" aria-label="按风险等级筛选">
            ${[['all', '全部风险等级'], ['major', '重大风险（R≥20）'], ['high', '较大风险（12–19）'], ['medium', '一般风险（6–11）'], ['low', '低风险（≤5）']].map(b => `<option value="${b[0]}" ${A.state.hazop.band === b[0] ? 'selected' : ''}>${b[1]}</option>`).join('')}
          </select>
          <input class="txt" data-hazop="q" placeholder="搜索原因 / 后果 / 措施…" value="${esc(A.state.hazop.q)}" style="width:200px" aria-label="搜索 HAZOP">
          <button class="btn sm" data-act="export-hazop">导出 CSV</button>
        </div></div>
      <div class="hazop-table" id="hazopTable"></div>
      <div class="chart-cap">本偏差库为课程/竞赛教学级示例，覆盖 R-101 氢化反应器、V-101 循环氢系统、T-101 硝基苯储罐、T-201/T-202 脱水与精馏塔、X-301 废水预处理等节点；正式设计须由多专业团队按 GB/T 35320 / IEC 61882 开展完整 HAZOP 并落实建议措施。</div>
    </div>`;
    return html;
  }

  // ======================= 9. 答辩问答 =======================
  function qa() {
    const cats = ['all']; D.QA.forEach(it => { if (cats.indexOf(it.cat) < 0) cats.push(it.cat); });
    const st = A.state.qa;
    return `<div class="card">
      <div class="row" style="margin-bottom:12px">
        <input class="txt grow" id="qaSearch" data-qa="q" placeholder="搜索关键词，例如：萃取、余热、碳排、HAZOP、投资人…" value="${esc(st.q)}" aria-label="搜索问答">
        <button class="btn" data-act="qa-random">随机抽一题</button>
      </div>
      <div class="chip-row" id="qaChips">${cats.map(c => `<button class="chip ${st.cat === c ? 'on' : ''}" data-act="qa-cat" data-cat="${esc(c)}">${c === 'all' ? '全部（' + D.QA.length + '）' : esc(c)}</button>`).join('')}</div>
    </div>
    <div class="card mt"><div id="qaList"></div></div>`;
  }

  // ======================= 10. 模型与依据 =======================
  function modelTab(m) {
    const thRows = D.INDICATORS.map(i => `<tr><td><b>${esc(i.name)}</b></td><td class="num">${(i.weight * 100).toFixed(0)}%</td><td>${i.dir === 'lower' ? '越小越优' : '越大越优'}</td><td class="num">${i.th[0]}</td><td class="num">${i.th[1]}</td><td class="num">${i.th[2]}</td><td>${esc(i.unit)}</td></tr>`).join('');
    const stdRows = D.STANDARDS.water.map(s => `<tr><td>废水 · ${esc(s.name)}</td><td class="num">${f(s.limit, 1)}</td><td>${esc(s.unit)}</td><td>GB 31571-2015 直接排放限值</td></tr>`).join('')
      + D.STANDARDS.air.map(s => `<tr><td>废气 · ${esc(s.name)}</td><td class="num">${f(s.limit, 0)}</td><td>${esc(s.unit)}</td><td>GB 31571-2015 表 4 / 表 6 及特别排放限值</td></tr>`).join('');
    let html = `<div class="card doc">
      <div class="card-h"><div><h3>核算边界与核心假设</h3><div class="sub">所有模块共用同一套物料、能量与经济口径，任何参数修改都会同步重算</div></div></div>
      <ul>
        <li><b>工艺路线：</b>硝基苯催化加氢制苯胺（固定床气相，Cu-SiO₂ 催化剂，240–255 ℃、0.3–0.5 MPa、H₂/NB 5–6）。主反应 C₆H₅NO₂ + 3H₂ → C₆H₅NH₂ + 2H₂O；副反应为苯胺深度加氢生成环己胺（每 mol NB 耗 6 mol H₂）与缩合生成二苯胺类重组分（2 NB + 6 H₂ → 二苯胺 + NH₃ + 4 H₂O）。</li>
        <li><b>核算基准：</b>以 1 t 净苯胺（100%）为基准，按 ${f(m.p.capacity, 0)} 万 t/a、${f(m.hours, 0)} h/a 折算小时与年量；未计公用工程水与空气进入物料衡算。</li>
        <li><b>反应热：</b>主反应 ΔH°₂₉₈ = −465.1 kJ/mol（苯胺）、−654.9 kJ/mol（环己胺）、−465.0 kJ/mol（重组分，按每 mol NB 计），由 NIST 生成焓数据计算（苯胺 g +87.03、硝基苯 g +68.53、环己胺 l −147.7 kJ/mol，并作相态修正）。</li>
        <li><b>能量回收：</b>反应放热先进料预热、再经余热锅炉（效率 90%）副产 1.6 MPa 饱和蒸汽（2.35 GJ/t）；精馏/脱水用汽按 1.05 + 0.02×(100 − 苯胺选择性) t/t 估算，苯胺回收用汽 0.006 t 蒸汽/kg 苯胺。</li>
        <li><b>电耗：</b>氢气压缩、循环氢压缩、精馏/真空/空冷（60 kWh/t）、循环水泵（0.0909 kWh/m³）、废水处理（各单元累加）、废气处理与其他（泵/仪表/照明）。</li>
        <li><b>碳排放：</b>范围 1 + 2 运营边界；外购电力按所选电网因子，外购蒸汽 0.132 tCO₂/t；外供蒸汽按替代天然气锅炉 0.132 tCO₂/t 单列为抵扣；不含范围三。</li>
        <li><b>经济评价：</b>概念设计精度（±30%）。基准 10 万 t/a 总投资 4.6 亿元（固定资产 4.2 亿 + 流动资金 0.4 亿），其他规模按规模指数 0.65 折算；折旧 12 年直线、残值 5%；税后现金流，建设期投资均匀投入。</li>
        <li><b>清洁生产评价：</b>8 项量化指标按“短板决定等级 + 加权指数”评价；阈值为竞赛设计阶段参考基准，不代表官方发布的苯胺行业专用标准。</li>
      </ul>
    </div>`;

    html += `<div class="card doc">
      <div class="card-h"><div><h3>主要计算公式</h3><div class="sub">与 js/calc.js 中的实现一一对应</div></div></div>
      <h4>① 反应与物料衡算（迭代收敛，含未回收苯胺循环）</h4>
      <div class="formula">AN_syn = 1000 + AN_lost</div>
      <div class="formula">NB_conv = AN_syn / (sel_AN × M_AN)      NB_fed = NB_conv / X</div>
      <div class="formula">m_H2O = NB_conv × 2 × M_H2O              m_AN,lost = C_AN × (m_H2O + m_wash) × (1 − η_AN)</div>
      <div class="formula">NB_single = (NB_conv + NB_fed(1−X)(1−r_NB)) × M_NB / w_NB</div>
      <h4>② 氢气循环、弛放与回收</h4>
      <div class="formula">s_H2 = 3·sel_AN + 6·sel_CHA + 3·sel_heavy        k = X · s_H2</div>
      <div class="formula">H2_purge = f_purge · (R − k) · NB_fed            H2_fresh = k·NB_fed + (1 − η_rec)·H2_purge</div>
      <div class="formula">惰性气循环累积 = 新鲜氢带入惰性气 / f_purge</div>
      <h4>③ 能量、蒸汽与冷却水</h4>
      <div class="formula">Q_rxn = NB_conv × Σ(sel_i × ΔH_i)    (GJ/t；ΔH_i 取 465.1 / 654.9 / 465.0 kJ/mol)</div>
      <div class="formula">Q_pre = NB_fed × [Cp_NB·(T−T_b) + ΔH_vap + R·Cp_H2·(T−40) + Cp_inert·(T−40)]</div>
      <div class="formula">S_gen = (Q_rxn − Q_pre) × 0.90 / 2.35      S_demand = 1.05 + 0.02(100 − sel_AN) + 0.006·m_AN,rec</div>
      <div class="formula">循环水 = Q_cool × 10⁶ / (4.18 × 8 × 1000) m³/t；蒸发 1.382%、排污 = 蒸发/3、风吹 0.05%</div>
      <div class="formula">新鲜水 = 洗涤水 + 其他 0.40 + 循环水补水 + 脱盐水 0.25 − 中水回用抵扣</div>
      <h4>④ 电耗、综合能耗与碳排</h4>
      <div class="formula">W_comp = n·(1.4/0.4)·R_g·308·[(p₂/p₁)^(0.4/1.4) − 1] / 0.72</div>
      <div class="formula">E_comprehensive = S_demand×95 + W_total×0.1229 + W_fresh×0.0857   (kgce/t)</div>
      <div class="formula">E_net = W_total × EF_grid + (S_imp − S_exp) × 132   (kgCO₂e/t)</div>
      <h4>⑤ 废水处理单元（推荐流程各单元去除率）</h4>
      <div class="formula">S1 调节气浮：COD −6%，苯胺 −5%
S2 铁碳/Fenton：COD −45%，苯胺 −85%（H₂O₂ 0.62×COD/1000 t/t，FeSO₄ 0.8×H₂O₂）
S3 水解酸化+UASB：COD −78%（产 CH₄ 0.30 kg/kgCOD），苯胺 −85%
S4 A/O：COD −88%，苯胺 −95%，TN −90%（甲醇 1.8 kg/kgN）
S5 深度氧化+过滤：COD −60%，苯胺 −90%</div>
      <h4>⑥ 清洁生产指数、经济评价与寻优</h4>
      <div class="formula">等级 = max_i(level_i)（短板决定）        Index = Σ w_i × score_i（100 / 80 / 60 / 25）</div>
      <div class="formula">NPV = Σ CF_t/(1+i)^t     IRR: NPV(IRR)=0     回收期：累计净现金流首次 ≥0（线性插值）</div>
      <div class="formula">BEP = (折旧 + 固定费用) / (营收 − 可变成本 − 管理销售费用×40%)</div>
      <div class="formula">代理模型：X = 100 − 1.10·exp[−0.0433(T−210)]·(0.35/P)^0.30
          sel_AN = 99.42 − 0.0014(T−245)² − 0.07(R−5.5)² − 0.6(P−0.4)²
          sel_CHA = 0.30·exp[0.022(T−240)]·(P/0.35)^0.6·(6/R)^0.8</div>
      <div class="formula">综合得分 = 0.55·N(利润) + 0.25·N(指数) + 0.20·(1 − N(碳排))，N 为样本极差归一化</div>
      <h4>⑦ 泄漏扩散（Gaussian 羽流，地面轴线）</h4>
      <div class="formula">C(x) = Q / (π·u·σy·σz) · exp[−H² / (2σz²)]     ppm = C(mg/m³) × 24.45 / M_AN</div>
      <div class="formula">Briggs 开阔乡村：B: σy=0.16x(1+10⁻⁴x)^−0.5, σz=0.12x；D: σy=0.08x(1+10⁻⁴x)^−0.5, σz=0.06x(1+1.5×10⁻³x)^−0.5；E/F 见 calc.js</div>
    </div>`;

    html += `<div class="grid2">
      <div class="card doc">
        <div class="card-h"><div><h3>清洁生产指标阈值与权重（参考基准）</h3></div></div>
        <div class="table-wrap"><table class="tbl compact"><thead><tr><th>指标</th><th class="num">权重</th><th>方向</th><th class="num">一级</th><th class="num">二级</th><th class="num">三级</th><th>单位</th></tr></thead><tbody>${thRows}</tbody></table></div>
        <div class="chart-cap">达标判定：lower 型 v ≤ th[0] 为一级、≤ th[1] 为二级、≤ th[2] 为三级；higher 型方向相反。硝基苯单耗理论下限 1,322.0 kg/t（按商品纯度 99.5% 折约 1,329.2 kg/t）。</div>
      </div>
      <div class="card doc">
        <div class="card-h"><div><h3>污染物排放限值（GB 31571-2015）</h3></div></div>
        <div class="table-wrap"><table class="tbl compact"><thead><tr><th>项目</th><th class="num">限值</th><th>单位</th><th>来源</th></tr></thead><tbody>${stdRows}</tbody></table></div>
        <div class="chart-cap">废水限值为直接排放限值；废气为表 4 / 表 6 及特别排放限值。苯胺类废水 0.5 mg/L 取表 3 参考值，使用前请以现行标准文本核对。</div>
      </div>
    </div>`;

    html += `<div class="card doc">
      <div class="card-h"><div><h3>数据来源与参考依据</h3></div></div>
      <ol class="src-list">${D.SOURCES.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    </div>`;

    html += `<div class="card doc">
      <div class="card-h"><div><h3>平台局限与改进方向</h3></div></div>
      <ul>
        <li><b>概念设计精度：</b>物料/热量衡算基于化学计量与工程关联式，未做严格物性、相平衡与设备水力学计算，应用 Aspen Plus / PRO II 等流程模拟软件校核后用于详细设计。</li>
        <li><b>代理模型：</b>转化率与选择性响应面为教学级近似，应由中试或文献数据回归校正；清洁生产指标阈值与权重为参考基准，需对照现行标准与行业清洁生产评价指标体系核定。</li>
        <li><b>环保与经济参数：</b>排放因子、药剂单价、处置价格与产品价格随地区、时间波动，建议在参数面板按项目所在地最新数据替换。</li>
        <li><b>安全分析：</b>HAZOP 偏差库与 Gaussian 扩散估算仅作教学与初筛；苯胺为重气（蒸气密度约为空气 3.2 倍），工程安全距离须采用重气扩散模型与专业安全评价。</li>
        <li><b>数据存储：</b>全部计算在浏览器本地完成，不联网、不上传；参数与方案库保存在本机 localStorage，清除浏览器数据会丢失。</li>
      </ul>
    </div>`;
    return html;
  }

  // ======================= 导出计算书 HTML =======================
  function reportHtml(m) {
    const e = m.econ, cl = m.clean, u = m.utilities, c = m.carbon, p = m.p;
    const tbl = (heads, rows, cls) => `<table class="${cls || ''}"><thead><tr>${heads.map(h => `<th${String(h).startsWith(':') ? ' class="r"' : ''}>${esc(String(h).replace(/^:/, ''))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
    const tr = cells => `<tr>${cells.map((x, i) => `<td${i > 0 && /^[-−\d,.%—\s]+$|^[<>]/.test(String(x).replace(/<[^>]+>/g, '')) ? ' class="r"' : ''}>${x}</td>`).join('')}</tr>`;
    const now = new Date();
    const status = A.state.optApplied ? '已应用多目标寻优推荐参数' : (JSON.stringify(p) === JSON.stringify(A.CALC.mergeDeep(D.DEFAULT_PARAMS, {})) ? '基准方案' : '自定义参数方案');
    let h = '';
    h += `<h2>1. 关键结果摘要</h2>` + tbl(['指标', ':数值', '单位', '备注'], [
      tr(['装置规模', f(p.capacity, 0), '万 t/a', `年运行 ${f(m.hours, 0)} h，小时产量 ${f(m.tph, 2)} t/h`]),
      tr(['年净利润（税后）', f(e.netProfitWan, 0), '万元/a', `单吨净利 ${f(e.netProfitPerTon, 0)} 元/t，净利率 ${f(e.marginPct, 1)}%`]),
      tr(['清洁生产水平', `<b>${esc(cl.levelName)}（指数 ${f(cl.index, 1)}）</b>`, '—', esc(cl.levelDesc)]),
      tr(['单位产品净碳排', f(c.netPerTon, 1), 'kgCO₂e/t', `毛排放 ${f(c.grossPerTon, 1)}，外供蒸汽抵扣 ${f(c.creditPerTon, 1)}`]),
      tr(['单位产品综合能耗', f(u.energyKgceT, 1), 'kgce/t', `外购净能耗 ${f(u.purchasedKgceT, 1)} kgce/t`]),
      tr(['蒸汽自给率', f(u.steamSelfPct, 1), '%', `副产 ${f(u.steamGen, 2)} t/t，用汽 ${f(u.steamDemand, 2)} t/t，外供 ${f(u.steamExport, 2)} t/t`]),
      tr(['硝基苯单耗 / 氢气单耗', `${f(cl.indicators[4].value, 1)} / ${f(cl.indicators[5].value, 1)}`, 'kg/t · Nm³/t', '分别对照 1,340 与 738 的一级基准']),
      tr(['综合电耗 / 新鲜水耗', `${f(u.elec.total, 1)} / ${f(u.freshWaterTt, 2)}`, 'kWh/t · t/t', `中水回用 ${f(u.reusePct, 0)}%`]),
      tr(['废水 / 废气达标', m.ww.allPass ? '达标' : '超标', '—', `出水 COD ${f(m.ww.effluent.cod, 1)}、苯胺 ${f(m.ww.effluent.an, 2)}、氨氮 ${f(m.ww.effluent.nh3n, 1)}、总氮 ${f(m.ww.effluent.tn, 1)} mg/L`]),
      tr(['项目总投资 / IRR / 回收期', `${f(e.totalInvest / 1e4, 2)} 亿元 / ${e.irr == null ? '—' : f(e.irr, 1) + '%'} / ${e.payback == null ? '—' : f(e.payback, 2) + ' 年'}`, '—', `NPV ${f(e.npvWan, 0)} 万元，盈亏平衡点 ${f(e.bep, 1)}%`])
    ], 'rpt');

    h += `<h2>2. 主要工艺参数</h2>` + tbl(['参数', ':数值', '单位'], [
      tr(['反应温度 T', f(p.temp, 1), '℃']), tr(['反应压力 P', f(p.pressure, 2), 'MPa']), tr(['氢油比 H₂/NB', f(p.h2NbRatio, 2), 'mol/mol']),
      tr(['单程转化率 X', f(p.conv, 2), '%']), tr(['苯胺选择性', f(p.selAN, 2), '%']), tr(['环己胺选择性', f(p.selCHA, 2), '%']),
      tr(['未反应 NB 回收率', f(p.nbRecovery, 1), '%']), tr(['循环氢弛放比例', f(p.purgeFrac, 1), '%']), tr(['弛放气 H₂ 回收率', f(p.h2PurgeRecovery, 0), '%']),
      tr(['废水苯胺回收率', f(p.anRecovery, 1), '%']), tr(['中水回用率', f(p.reuseRate, 0), '%'])
    ], 'rpt');

    h += `<h2>3. 物料衡算表（以 1 t 净苯胺为基准）</h2>`;
    h += tbl(['输入物料', ':kg/t', ':kmol/t', ':t/h', ':t/a'], m.mb.inputs.map(x => tr([esc(x.name), f(x.kgT, 2), x.kmolT ? f(x.kmolT, 3) : '—', f(x.perHour, 3), f(x.perYear, 0)])).concat([tr(['<b>输入合计</b>', `<b>${f(m.mb.inSum, 2)}</b>`, '—', f(m.mb.inSum * m.tph / 1000, 3), f(m.mb.inSum * m.capTa / 1000, 0)])]), 'rpt');
    h += `<div style="height:8px"></div>`;
    h += tbl(['输出物料', ':kg/t', ':kmol/t', ':t/h', ':t/a'], m.mb.outputs.map(x => tr([esc(x.name), f(x.kgT, 2), x.kmolT ? f(x.kmolT, 3) : '—', f(x.perHour, 3), f(x.perYear, 0)])).concat([tr(['<b>输出合计</b>', `<b>${f(m.mb.outSum, 2)}</b>`, '—', f(m.mb.outSum * m.tph / 1000, 3), f(m.mb.outSum * m.capTa / 1000, 0)])]), 'rpt');
    h += `<p>物料衡算闭合差：${f(m.mb.closurePct, 4)}%。</p>`;

    h += `<h2>4. 能量与公用工程</h2>` + tbl(['项目', ':数值', '单位'], [
      tr(['反应放热 Q_rxn', f(u.qRxn, 2), 'GJ/t']), tr(['进料预热回收 Q_pre', f(u.qPre, 2), 'GJ/t']), tr(['余热锅炉副产蒸汽', f(u.steamGen, 3), 't/t']),
      tr(['工艺用汽合计', f(u.steamDemand, 3), 't/t']), tr(['外供 / 外购蒸汽', f(u.steamExport, 3) + ' / ' + f(u.steamImport, 3), 't/t']),
      tr(['循环冷却水', f(u.circM3t, 1), 'm³/t']), tr(['新鲜水耗', f(u.freshWaterTt, 2), 't/t']),
      tr(['电耗：氢气压缩 / 循环氢压缩 / 精馏空冷 / 循环水泵 / 三废处理 / 其他', `${f(u.elec.h2Comp, 1)} / ${f(u.elec.recycle, 1)} / ${f(u.elec.dist, 0)} / ${f(u.elec.cwPump, 1)} / ${f(u.elec.ww + u.elec.voc, 1)} / ${f(u.elec.nbPump + u.elec.other, 0)}`, 'kWh/t']),
      tr(['综合能耗', f(u.energyKgceT, 1), 'kgce/t'])
    ], 'rpt');

    h += `<h2>5. 碳排放（范围 1 + 2）</h2>` + tbl(['项目', ':kgCO₂e/t', ':tCO₂e/a', '说明'], [
      tr(['范围一 · 直接排放', f(c.scope1, 1), f(c.scope1 * m.capTa / 1000, 0), '蒸汽全部余热副产']),
      tr(['范围二 · 外购电力', f(c.scope2Elec, 1), f(c.scope2Elec * m.capTa / 1000, 0), `${f(c.gridFactor, 4)} kgCO₂/kWh（${esc(c.gridName)}）`]),
      tr(['范围二 · 外购蒸汽', f(c.scope2Steam, 1), f(c.scope2Steam * m.capTa / 1000, 0), '0.132 tCO₂/t']),
      tr(['毛排放合计', f(c.grossPerTon, 1), f(c.annualGross, 0), '抵扣前']),
      tr(['减：外供蒸汽抵扣', '−' + f(c.creditPerTon, 1), '−' + f(c.annualCredit, 0), `${f(u.steamExport, 3)} t/t × 0.132`]),
      tr(['<b>净排放</b>', `<b>${f(c.netPerTon, 1)}</b>`, `<b>${f(c.annualNet, 0)}</b>`, '不含范围三'])
    ], 'rpt');

    h += `<h2>6. 三废与清洁治理</h2>`;
    h += tbl(['废水指标', ':出水 mg/L', ':限值 mg/L', '判定'], m.ww.compliance.map(x => tr([esc(x.name), f(x.value, x.value < 1 ? 3 : 1), f(x.limit, 1), x.pass ? '达标' : '超标'])), 'rpt');
    h += `<p>废水处理流程：调节气浮 → 铁碳微电解/Fenton → 水解酸化+UASB → A/O → 深度氧化+过滤；运行成本 ${f(m.ww.costPerM3, 2)} 元/m³，年 ${f(m.ww.costYearWan, 0)} 万元；进水 COD ${f(m.ww.inlet.cod, 0)} mg/L、苯胺 ${f(m.ww.inlet.an, 0)} mg/L、氨氮 ${f(m.ww.inlet.nh3n, 0)} mg/L；年回收苯胺 ${f(m.reaction.anRecKg, 1)} kg/t。</p>`;
    h += `<div style="height:8px"></div>`;
    h += tbl(['废气指标', ':排放值', ':限值', '判定'], m.gas.voc.compliance.map(x => tr([esc(x.name), f(x.value, 2) + ' ' + esc(x.unit), f(x.limit, 0) + ' ' + esc(x.unit), x.pass ? '达标' : '超标'])), 'rpt');
    h += `<p>有组织废气量 ${f(m.gas.voc.flowNm3h, 0)} Nm³/h，年回收苯胺 ${f(m.gas.voc.anRecoveredTa, 1)} t/a；无组织苯胺 ${f(m.gas.fugitiveTa, 1)} t/a；弛放气 ${f(m.gas.purge.purgeNm3T, 1)} Nm³/t 经 PSA 回收 H₂ ${f(m.gas.purge.h2RecoveredNm3T, 1)} Nm³/t，尾气送燃料气管网（${f(m.gas.purge.offgasMJt, 1)} MJ/t）。</p>`;
    h += `<div style="height:8px"></div>`;
    h += tbl(['固废名称', ':产生量 t/a', '类别', '处置路线', ':单价 元/t', ':处置费 万元/a'], m.solid.map(s => tr([esc(s.name), f(s.tons, 2), esc(s.category), esc(s.route), f(s.price, 0), f(s.costWan, 2)])), 'rpt');

    h += `<h2>7. 清洁生产评价</h2>` + tbl(['指标', ':当前值', '单位', '一/二/三级阈值', '判定', ':得分', ':加权得分', '差距提示'], cl.indicators.map(i => tr([esc(i.name), f(i.value, Math.abs(i.value) < 20 ? 2 : 1), esc(i.unit), i.th.join(' / '), `<b>${esc(i.levelName)}</b>`, String(i.score), f(i.weighted, 1), esc(i.gapText)])).concat([tr(['<b>综合评价</b>', `<b>${esc(cl.levelName)}</b>`, '—', '—', `权重 ${cl.indicators.map(i => (i.weight * 100).toFixed(0) + '%').join(' / ')}`, '—', `<b>${f(cl.index, 1)}</b>`, esc(cl.levelDesc)])]), 'rpt');

    h += `<h2>8. 技术经济评价</h2>` + tbl(['项目', ':数值', '单位 / 说明'], [
      tr(['项目总投资', f(e.totalInvest, 0), `万元（固定资产 ${f(e.fixedAssets, 0)} + 流动资金 ${f(e.workingCapital, 0)}）`]),
      tr(['营业收入', f(e.revenueWan, 0), `万元/a（${f(e.revPerTon, 0)} 元/t）`]),
      tr(['总成本费用', f(e.totalCostWan, 0), `万元/a（单位成本 ${f(e.unitCost, 0)} 元/t，其中可变 ${f(e.varPerTon, 0)} 元/t）`]),
      tr(['年净利润（税后）', f(e.netProfitWan, 0), `万元/a（${f(e.netProfitPerTon, 0)} 元/t，净利率 ${f(e.marginPct, 1)}%）`]),
      tr(['IRR / NPV', `${e.irr == null ? '—' : f(e.irr, 2) + '%'} / ${f(e.npvWan, 0)} 万元`, `基准折现率 ${f(p.econ.discountRate, 1)}%`]),
      tr(['静态投资回收期', e.payback == null ? '—' : f(e.payback, 2) + ' 年', '含建设期']),
      tr(['盈亏平衡点', f(e.bep, 1) + '%', '生产能力利用率']),
      tr(['敏感性前三位', e.tornado.slice(0, 3).map(t => t.name + '（±' + f(t.deltaWan, 0) + ' 万元）').join('；'), '单因素变化对年净利润的影响'])
    ], 'rpt');

    if (A.state.opt) {
      const o = A.state.opt, bx = o.best.x, bs = o.best.s;
      h += `<h2>9. 多目标寻优结果（随机种子 ${o.seed}，评估 ${o.count} 个方案）</h2>` + tbl(['项目', '寻优前', '推荐点', '当前生效', '单位'], [
        tr(['反应温度', f(o.current.temp || o.base.temp, 1), f(bx.temp, 1), f(p.temp, 1), '℃']),
        tr(['反应压力', f(o.current.pressure || o.base.pressure, 2), f(bx.pressure, 2), f(p.pressure, 2), 'MPa']),
        tr(['氢油比 H₂/NB', f(o.current.h2NbRatio || o.base.h2NbRatio, 2), f(bx.h2NbRatio, 2), f(p.h2NbRatio, 2), 'mol/mol']),
        tr(['苯胺回收率', f(o.current.anRecovery || o.base.anRecovery, 1), f(bx.anRecovery, 1), f(p.anRecovery, 1), '%']),
        tr(['弛放气 H₂ 回收率', f(o.current.h2PurgeRecovery || o.base.h2PurgeRecovery, 1), f(bx.h2PurgeRecovery, 1), f(p.h2PurgeRecovery, 1), '%']),
        tr(['单程转化率（代理模型）', f(o.base.conv, 2), f(bs.conv, 2), f(p.conv, 2), '%']),
        tr(['苯胺选择性（代理模型）', f(o.base.selAN, 2), f(bs.selAN, 2), f(p.selAN, 2), '%']),
        tr(['年净利润', f(o.current.profit, 0), f(o.best.profit, 0), f(e.netProfitWan, 0), '万元/a']),
        tr(['单位净碳排', f(o.current.carbon, 1), f(o.best.carbon, 1), f(c.netPerTon, 1), 'kgCO₂e/t']),
        tr(['清洁生产指数', f(o.current.index, 1) + '（' + o.current.levelName + '）', f(o.best.index, 1) + '（' + o.best.levelName + '）', f(cl.index, 1) + '（' + cl.levelName + '）', '—'])
      ], 'rpt');
    }

    h += `<h2>${A.state.opt ? '10' : '9'}. 主要依据与说明</h2><ol class="src">${D.SOURCES.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
    h += `<p class="fine">说明：本计算书由「苯胺清洁生产全流程智能优化与能碳安全管控平台」在浏览器端自动生成，属概念设计精度（±30%）；正式设计须经专业流程模拟软件校核并履行相关安全、环保审查程序。</p>`;

    return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>苯胺清洁生产自动计算书</title><style>
      body{font-family:"Microsoft YaHei","PingFang SC","Segoe UI",sans-serif;color:#1f3331;margin:0;background:#f3f6f5;line-height:1.6}
      .bar{position:sticky;top:0;background:#0d3f38;color:#fff;padding:10px 26px;display:flex;align-items:center;gap:14px;justify-content:space-between}
      .bar button{background:#16a785;border:0;color:#fff;padding:8px 18px;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer}
      .page{max-width:980px;margin:18px auto 60px;background:#fff;padding:34px 42px 46px;box-shadow:0 8px 30px -18px rgba(0,0,0,.25)}
      h1{font-size:22px;margin:0 0 4px;color:#0c4a41} h2{font-size:16px;margin:26px 0 8px;padding-left:9px;border-left:4px solid #0f8a6e;color:#0c4a41;page-break-after:avoid}
      .meta{color:#667a77;font-size:12.5px;margin-bottom:6px} .meta b{color:#1f3331}
      table{width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0 10px;page-break-inside:auto} th,td{border:1px solid #d7e3df;padding:5px 8px;text-align:left;vertical-align:top} th{background:#eef6f3;font-weight:700;color:#284a45}
      td.r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums} tr{page-break-inside:avoid}
      p{font-size:12.5px;margin:4px 0 8px;color:#3a5150} ol.src{font-size:12px;color:#3a5150;line-height:1.8;padding-left:20px} .fine{color:#7b8e8b;font-size:11.5px;margin-top:20px;border-top:1px dashed #cfdcd8;padding-top:10px}
      @media print{.bar{display:none}.page{box-shadow:none;margin:0;padding:10mm 8mm;max-width:none} body{background:#fff} h2{break-after:avoid}}
    </style></head><body>
      <div class="bar"><span>苯胺清洁生产自动计算书 · 打印预览</span><button onclick="window.print()">打印 / 另存为 PDF</button></div>
      <div class="page">
        <h1>苯胺清洁生产全流程智能优化与能碳安全管控平台 · 计算书</h1>
        <div class="meta">生成时间：${now.toLocaleString('zh-CN', { hour12: false })} &nbsp;|&nbsp; 方案状态：<b>${esc(status)}</b> &nbsp;|&nbsp; 装置规模：<b>${f(p.capacity, 0)} 万 t/a 苯胺（硝基苯催化加氢）</b> &nbsp;|&nbsp; 清洁生产：<b>${esc(cl.levelName)}（指数 ${f(cl.index, 1)}）</b></div>
        ${h}
      </div>
    </body></html>`;
  }

  function drawings(m) {
    if (!window.ADRAW) return '<div class="empty">工程图纸模块加载中，请刷新页面重试。</div>';
    try { return window.ADRAW.page(m); }
    catch (e) { return '<div class="empty">生成工程图纸失败：' + esc(e && e.message ? e.message : String(e)) + '</div>'; }
  }

  function site(m) {
    if (!window.ADRAW) return '<div class="empty">厂区图纸模块加载中，请刷新页面重试。</div>';
    try { return window.ADRAW.sitePage(m); }
    catch (e) { return '<div class="empty">生成厂区视图失败：' + esc(e && e.message ? e.message : String(e)) + '</div>'; }
  }

  return {
    overview, process, energy, waste, optimize, clean, econ, hse, qa, modelTab, reportHtml, drawings, site,
    snapTable, flowSvg
  };
})();
