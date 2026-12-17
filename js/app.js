(function () {
  'use strict';
  const D = window.ADATA, CALC = window.ACalc, CH = window.ACharts;
  const LV = { 1: '一级', 2: '二级', 3: '三级', 4: '未达三级' };
  const LS = { params: 'aniline_clean_v1_params', link: 'aniline_clean_v1_link', snaps: 'aniline_clean_v1_snaps' };

  // ======================= 基础工具 =======================
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC_MAP[c]); }
  function f(v, d) {
    if (v == null || !isFinite(v)) return '—';
    const dig = d == null ? 2 : d;
    return (+v).toLocaleString('zh-CN', { minimumFractionDigits: dig, maximumFractionDigits: dig });
  }
  function deepCopy(o) { return JSON.parse(JSON.stringify(o)); }
  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  function setPath(obj, path, val) {
    const ks = path.split('.'); let o = obj;
    for (let i = 0; i < ks.length - 1; i++) {
      if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {};
      o = o[ks[i]];
    }
    o[ks[ks.length - 1]] = val;
  }
  function lsGet(k, def) { try { const s = localStorage.getItem(k); return s == null ? def : JSON.parse(s); } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function clampNum(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function roundTo(v, step) { return step > 0 ? +(Math.round(v / step) * step).toFixed(6) : v; }
  function nowStr() {
    const d = new Date(), p2 = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }

  // ======================= 全局状态 =======================
  const savedParams = lsGet(LS.params, null);
  const savedSnaps = lsGet(LS.snaps, []);
  const state = {
    tab: 'overview',
    params: CALC.mergeDeep(D.DEFAULT_PARAMS, (savedParams && typeof savedParams === 'object' && !Array.isArray(savedParams)) ? savedParams : {}),
    linkSurrogate: !!lsGet(LS.link, false),
    snaps: Array.isArray(savedSnaps) ? savedSnaps : [],
    opt: null, optApplied: false, preOptParams: null, pickFront: null,
    sim: null,
    hazop: { node: 'all', band: 'all', q: '' },
    qa: { cat: 'all', q: '' },
    dwg: 'pfd',
    siteView: '3d',
    disp: { q: 0.2, u: 2.0, H: 1.0, stab: 'D' }
  };
  let model = CALC.compute(state.params);

  function applyModel() { model = CALC.compute(state.params); }
  function persistParams() { lsSet(LS.params, state.params); lsSet(LS.link, state.linkSurrogate); }
  function persistSnaps() { lsSet(LS.snaps, state.snaps); }

  // ======================= 供 views.js 使用的界面组件 =======================
  function kpi(label, value, unit, foot, cls) {
    return `<div class="kpi${cls ? ' ' + cls : ''}"><div class="k-label">${label}</div><div class="k-value">${value}${unit ? `<small>${unit}</small>` : ''}</div><div class="k-foot">${foot || ''}</div></div>`;
  }

  function slider(key, label, min, max, step, unit, hint, disabled) {
    const raw = getPath(state.params, key);
    const val = raw == null || !isFinite(+raw) ? '' : +raw;
    const dis = disabled ? 'disabled' : '';
    const id = 'in-' + key;
    return `<div class="field${disabled ? ' disabled' : ''}">
      <div class="field-head"><label for="${id}">${label}</label>
        <span class="field-val"><input id="${id}" type="number" data-bind="${key}" min="${min}" max="${max}" step="${step}" value="${val}" ${dis} aria-label="${label}"><em>${unit || ''}</em></span></div>
      <input type="range" data-range="${key}" min="${min}" max="${max}" step="${step}" value="${val}" ${dis} aria-label="${label}滑块">
      <div class="hint">${hint || ''}</div>
    </div>`;
  }

  function dispField(key, label, min, max, step, unit) {
    const val = state.disp[key];
    const id = 'disp-' + key;
    return `<div class="field">
      <div class="field-head"><label for="${id}">${label}</label>
        <span class="field-val"><input id="${id}" type="number" data-disp="${key}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}"><em>${unit || ''}</em></span></div>
      <input type="range" data-disp-range="${key}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}滑块">
      <div class="hint"></div>
    </div>`;
  }

  const AUI = {
    D, CALC, charts: CH, esc, f, deepCopy, LV, state, kpi, slider, dispField,
    get model() { return model; },
    getModel() { return model; }
  };
  window.AUI = AUI;

  // ======================= 页面元信息 =======================
  const TABS = {
    overview: ['总览驾驶舱', '硝基苯催化加氢制苯胺 · 全流程自动核算与实时诊断'],
    process: ['工艺仿真与物料衡算', '反应参数 → 代理模型 → 物料衡算与氢气循环'],
    drawings: ['工程图纸', '带控制点工艺流程图（PFD）· 设备布置示意图（平面 + 立面）· A3 打印 / PDF / SVG 导出'],
    site: ['厂区总平面与 3D 模型', '可旋转缩放的 3D 厂区模型 · 厂区总平面布置示意图（AN-SIT-01）· A3 打印 / PDF / SVG 导出'],
    energy: ['能耗与碳排放核算', '余热回收 · 蒸汽平衡 · 电耗 · 范围 1+2 碳排放'],
    waste: ['三废诊断与清洁治理', '废水五段处理 · 废气冷凝吸附 · 固废资源化与处置'],
    optimize: ['多目标参数寻优', '代理模型采样 + 帕累托前沿 + 局部搜索：利润最大 · 碳排最小 · 清洁指数最高'],
    clean: ['清洁生产评价', '8 项量化指标对标 · 短板决定等级 · 加权指数'],
    econ: ['技术经济评价', '投资 / 成本 / 利润 / IRR / NPV / 回收期 / 敏感性'],
    hse: ['安全与动态预警', '工况演化模拟 · 泄漏扩散估算 · HAZOP 辅助'],
    qa: ['答辩问答助手', '评委高频问题与参考答案：搜索 · 分类 · 随机抽题'],
    model: ['模型、假设与依据', '核算边界 · 公式 · 阈值来源 · 数据出处 · 局限性']
  };

  function planStatus() {
    if (state.optApplied) return '已应用寻优推荐参数';
    const base = CALC.mergeDeep(D.DEFAULT_PARAMS, {});
    return JSON.stringify(state.params) === JSON.stringify(base) ? '基准方案' : '自定义参数方案';
  }

  // ======================= 渲染 =======================
  function render(keepScroll) {
    if (!window.AVIEWS) return;
    const sc = keepScroll ? (window.scrollY || window.pageYOffset || 0) : 0;
    const m = model, meta = TABS[state.tab] || TABS.overview;
    const tEl = $('#pageTitle'), sEl = $('#pageSub');
    if (tEl) tEl.textContent = meta[0];
    if (sEl) sEl.textContent = meta[1];
    $$('.nav-item').forEach(b => b.classList.toggle('on', b.dataset.tab === state.tab));
    const pill = $('#topPill'), pillT = $('#topPillText');
    if (pill) pill.className = 'level-pill l' + m.clean.worstLevel;
    if (pillT) pillT.textContent = '清洁生产' + m.clean.levelName + ' · 指数 ' + f(m.clean.index, 1);
    const fn = state.tab === 'model' ? window.AVIEWS.modelTab : window.AVIEWS[state.tab];
    const view = $('#view');
    if (window.AVIEW3D) window.AVIEW3D.stop();
    if (view) view.innerHTML = fn ? fn(m) : '';
    const side = $('#sideStatus');
    if (side) {
      side.innerHTML = `<div><b>${esc(planStatus())}</b></div><div>${f(m.p.capacity, 0)} 万 t/a · ${f(m.hours, 0)} h/a · T ${f(m.p.temp, 1)} ℃ / P ${f(m.p.pressure, 2)} MPa</div><div>参数与方案保存在本机浏览器，计算不联网</div>`;
    }
    afterRender();
    if (keepScroll) window.scrollTo(0, sc);
  }

  function afterRender() {
    if (state.tab === 'hse') {
      ensureSim();
      renderSimPanel();
      updateDispOut();
      updateHazopTable();
    } else if (state.tab === 'qa') {
      updateQaList();
    } else if (state.tab === 'site' && window.AVIEW3D) {
      window.AVIEW3D.mount();
    }
  }

  function setTab(tab) {
    if (!TABS[tab]) return;
    if (state.tab === 'hse' && tab !== 'hse' && state.sim) { simStopTimer(); state.sim.playing = false; }
    state.tab = tab;
    render();
    window.scrollTo(0, 0);
  }

  // ======================= 提示条 =======================
  function toast(msg, type, ms) {
    const wrap = $('#toasts'); if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .3s'; el.style.opacity = '0';
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }, ms || 3600);
  }

  // ======================= 参数修改 =======================
  function applySurrogate(p, T, P, R) {
    const s = CALC.surrogate(+T, +P, +R);
    p.conv = Math.min(99.95, +(+s.conv).toFixed(3));
    const selAN = +(+s.selAN).toFixed(2);
    let selCHA = +(+s.selCHA).toFixed(2);
    if (selAN + selCHA > 99.96) selCHA = +(99.96 - selAN).toFixed(2);
    if (selCHA < 0.05) selCHA = 0.05;
    p.selAN = selAN; p.selCHA = selCHA;
  }
  function syncSurrogate() { applySurrogate(state.params, state.params.temp, state.params.pressure, state.params.h2NbRatio); }

  function commitParam(key, raw, el) {
    if (key === 'gridFactorKey') {
      const val = String(raw);
      state.params.gridFactorKey = val;
      const gf = D.ELEC_FACTORS.find(x => x.key === val);
      if (gf && gf.value != null) state.params.gridFactor = gf.value;
      persistParams(); applyModel(); render(true);
      return;
    }
    const v0 = parseFloat(raw);
    if (!isFinite(v0)) { render(true); return; }
    const min = el && el.min !== '' ? parseFloat(el.min) : -Infinity;
    const max = el && el.max !== '' ? parseFloat(el.max) : Infinity;
    const step = el && el.step !== '' && el.step !== 'any' ? parseFloat(el.step) : 0;
    let v = clampNum(v0, min, max);
    if (step > 0) v = roundTo(v, step);
    setPath(state.params, key, v);
    if (state.linkSurrogate && (key === 'temp' || key === 'pressure' || key === 'h2NbRatio')) syncSurrogate();
    persistParams(); applyModel(); render(true);
  }

  // ======================= 多目标寻优 =======================
  const OPT_STEP = { temp: 0.5, pressure: 0.01, h2NbRatio: 0.1, anRecovery: 0.1, h2PurgeRecovery: 1 };
  function roundOptX(x) {
    const out = {};
    Object.keys(OPT_STEP).forEach(k => {
      const b = CALC.OPT_BOUNDS[k];
      out[k] = roundTo(clampNum(x[k], b[0], b[1]), OPT_STEP[k]);
    });
    return out;
  }
  function applyOptPoint(x, silent) {
    if (!state.preOptParams && !state.optApplied) state.preOptParams = deepCopy(state.params);
    const r = roundOptX(x);
    Object.keys(r).forEach(k => { state.params[k] = r[k]; });
    applySurrogate(state.params, r.temp, r.pressure, r.h2NbRatio);
    state.optApplied = true;
    persistParams(); applyModel();
    if (!silent) toast('已应用：T=' + f(r.temp, 1) + ' ℃、P=' + f(r.pressure, 2) + ' MPa、H₂/NB=' + f(r.h2NbRatio, 1) + '，全流程已按新参数重算。', 'info');
    return r;
  }
  function undoOpt() {
    if (!state.preOptParams) { toast('没有可恢复的寻优前参数。', 'warn'); return; }
    if (state.sim) { simStopTimer(); state.sim.playing = false; }
    state.params = CALC.mergeDeep(D.DEFAULT_PARAMS, deepCopy(state.preOptParams));
    state.optApplied = false; state.preOptParams = null; state.pickFront = null;
    persistParams(); applyModel(); render();
    toast('已撤销寻优，恢复寻优前参数。', 'info');
  }

  let optBusy = false;
  function setOptBusy(busy) {
    const b = $('#btnOpt'); if (!b) return;
    b.disabled = busy;
    b.innerHTML = busy ? '<span class="spin"></span>寻优计算中…' : '一键智能寻优';
  }
  function runOptimize() {
    if (optBusy) return;
    optBusy = true; setOptBusy(true);
    setTimeout(() => {
      try {
        const base = deepCopy(state.params);
        const t0 = performance.now();
        const res = CALC.optimize(base, model);
        res.ms = Math.round(performance.now() - t0);
        res.baseParams = base;
        const before = res.current;
        state.opt = res; state.pickFront = null;
        applyOptPoint(res.best.x, true);
        if (state.sim) { simStopTimer(); state.sim.playing = false; }
        state.tab = 'optimize';
        render();
        window.scrollTo(0, 0);
        const m = model;
        toast('寻优完成（评估 ' + res.count + ' 个方案，用时 ' + res.ms + ' ms）：年净利润 ' + f(before.profit, 0) + ' → ' + f(m.econ.netProfitWan, 0) + ' 万元；清洁生产 ' + before.levelName + ' → ' + m.clean.levelName + '（指数 ' + f(m.clean.index, 1) + '）。推荐参数已自动应用。', 'info', 6500);
      } catch (err) {
        toast('寻优失败：' + (err && err.message ? err.message : err), 'err', 5000);
        if (window.console && console.error) console.error(err);
      } finally {
        optBusy = false; setOptBusy(false);
      }
    }, 60);
  }

  // ======================= 方案库 =======================
  function snapSummary(m) {
    return {
      profit: m.econ.netProfitWan, index: m.clean.index, level: m.clean.worstLevel, levelName: m.clean.levelName,
      carbon: m.carbon.netPerTon, nb: m.clean.indicators[4].value, h2: m.clean.indicators[5].value,
      steamSelf: m.utilities.steamSelfPct, temp: +m.p.temp, pressure: +m.p.pressure, h2NbRatio: +m.p.h2NbRatio, capacity: +m.p.capacity
    };
  }
  function saveSnapshot() {
    const nameEl = $('#snapName');
    let name = nameEl ? nameEl.value.trim() : '';
    if (!name) name = '方案 ' + (state.snaps.length + 1);
    const snap = { id: 's' + Date.now() + Math.floor(Math.random() * 1000), name: name, time: nowStr(), params: deepCopy(state.params), link: state.linkSurrogate, sum: snapSummary(model) };
    state.snaps.unshift(snap);
    if (state.snaps.length > 12) state.snaps.length = 12;
    persistSnaps();
    toast('已保存方案「' + name + '」，可在「总览」页方案库中对比与载入。', 'info');
    if (state.tab === 'overview') render(true);
  }
  function loadSnapshot(id) {
    const s = state.snaps.find(x => x.id === id);
    if (!s) { toast('未找到该方案，可能已被删除。', 'warn'); return; }
    if (state.sim) { simStopTimer(); state.sim.playing = false; }
    state.params = CALC.mergeDeep(D.DEFAULT_PARAMS, deepCopy(s.params || {}));
    state.linkSurrogate = !!s.link;
    state.optApplied = false; state.preOptParams = null; state.pickFront = null;
    persistParams(); applyModel(); render();
    window.scrollTo(0, 0);
    toast('已载入方案「' + s.name + '」：年净利润 ' + f(model.econ.netProfitWan, 0) + ' 万元，清洁生产' + model.clean.levelName + '（指数 ' + f(model.clean.index, 1) + '）。', 'info', 4500);
  }
  function delSnapshot(id) {
    const s = state.snaps.find(x => x.id === id); if (!s) return;
    if (!window.confirm('删除已保存的方案「' + s.name + '」？')) return;
    state.snaps = state.snaps.filter(x => x.id !== id);
    persistSnaps(); render(true);
    toast('已删除方案「' + s.name + '」。', 'info');
  }
  function resetAll() {
    if (!window.confirm('恢复全部参数为基准值？已保存的方案库不受影响。')) return;
    if (state.sim) { simStopTimer(); state.sim.playing = false; }
    state.params = CALC.mergeDeep(D.DEFAULT_PARAMS, {});
    state.linkSurrogate = false;
    state.opt = null; state.optApplied = false; state.preOptParams = null; state.pickFront = null;
    persistParams(); applyModel(); render();
    window.scrollTo(0, 0);
    toast('已恢复基准参数。', 'info');
  }

  // ======================= 导出 =======================
  function downloadCsv(filename, rows) {
    const cell = v => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const csv = '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 800);
  }
  function exportMb() {
    const m = model;
    const rows = [
      ['苯胺物料衡算表（基准：1 t 净苯胺；产能 ' + f(m.p.capacity, 0) + ' 万 t/a，年运行 ' + f(m.hours, 0) + ' h）'],
      ['方向', '物料', 'kg/t 苯胺', 'kmol/t', 't/h', 't/a']
    ];
    m.mb.inputs.forEach(x => rows.push(['输入', x.name + (x.extra ? '（' + x.extra + '）' : ''), x.kgT.toFixed(2), x.kmolT ? x.kmolT.toFixed(3) : '', x.perHour.toFixed(3), x.perYear.toFixed(0)]));
    rows.push(['输入合计', '', m.mb.inSum.toFixed(2), '', (m.mb.inSum * m.tph / 1000).toFixed(3), (m.mb.inSum * m.capTa / 1000).toFixed(0)]);
    m.mb.outputs.forEach(x => rows.push(['输出', x.name, x.kgT.toFixed(2), x.kmolT ? x.kmolT.toFixed(3) : '', x.perHour.toFixed(3), x.perYear.toFixed(0)]));
    rows.push(['输出合计', '', m.mb.outSum.toFixed(2), '', (m.mb.outSum * m.tph / 1000).toFixed(3), (m.mb.outSum * m.capTa / 1000).toFixed(0)]);
    rows.push(['闭合差 %', '', m.mb.closurePct.toFixed(4)]);
    rows.push(['说明', '反应生成水为主反应副产，不是污染物；未计公用工程水与空气进入物料衡算。']);
    downloadCsv('苯胺物料衡算.csv', rows);
    toast('已导出 苯胺物料衡算.csv（可用 Excel 打开）', 'info');
  }
  function exportHazop() {
    const rows = [['编号', '节点', '节点名称', '参数', '引导词', '偏差描述', '可能原因', '主要后果', '现有安全措施', '建议措施', '可能性L', '严重性S', '风险值R', '风险等级']];
    filteredHazop().forEach(r => {
      const R = r.L * r.S, band = CH.riskBand(R);
      rows.push([r.id, r.node, r.nodeName, r.param, r.guide, r.dev, r.causes, r.consequences, r.safeguards, r.recs, r.L, r.S, R, CH.BAND_META[band].name]);
    });
    downloadCsv('苯胺HAZOP分析.csv', rows);
    toast('已导出 ' + (rows.length - 1) + ' 条 HAZOP 偏差（CSV）', 'info');
  }
  function downloadHtml(filename, html) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 800);
  }
  function closeReportOverlay() {
    const ov = document.getElementById('reportOverlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  }
  function openReportOverlay(html) {
    closeReportOverlay();
    const ov = document.createElement('div');
    ov.id = 'reportOverlay';
    ov.className = 'report-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', '计算书预览');
    ov.innerHTML = `<div class="report-ov-bar"><b>苯胺清洁生产自动计算书 · 页内预览</b><span class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary sm" data-rpt="print">打印 / 另存为 PDF</button><button class="btn sm" data-rpt="download">下载 HTML 文件</button><button class="btn sm ghost" data-rpt="close">关闭预览</button></span></div><iframe class="report-ov-frame" title="计算书预览"></iframe>`;
    document.body.appendChild(ov);
    const fr = ov.querySelector('iframe');
    fr.srcdoc = html;
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-rpt]'); if (!b) return;
      e.preventDefault();
      const actn = b.dataset.rpt;
      if (actn === 'close') closeReportOverlay();
      else if (actn === 'download') { downloadHtml('苯胺清洁生产计算书.html', html); toast('已下载 苯胺清洁生产计算书.html', 'info'); }
      else if (actn === 'print') {
        try { fr.contentWindow.focus(); fr.contentWindow.print(); }
        catch (err) { toast('调用打印失败，请在预览区内点击「打印 / 另存为 PDF」。', 'warn', 4000); }
      }
    });
    return ov;
  }
  function openReport() {
    let html;
    try { html = window.AVIEWS.reportHtml(model); }
    catch (e) { toast('生成计算书失败：' + (e && e.message ? e.message : e), 'err', 5000); return; }
    let w = null;
    try { w = window.open('', '_blank'); } catch (e) { w = null; }
    if (w) {
      try {
        w.document.open(); w.document.write(html); w.document.close();
        if (w.focus) w.focus();
        toast('计算书已在新窗口生成，点击顶部「打印 / 另存为 PDF」即可导出。', 'info', 4500);
        return;
      } catch (e) { /* fall through to overlay */ }
    }
    openReportOverlay(html);
    toast('新窗口被浏览器拦截，已改为页内预览：可打印 / 另存为 PDF，或下载 HTML 文件。', 'info', 4500);
  }

  // ======================= 工程图纸导出 =======================
  function curDwgKind() { return state.tab === 'site' ? 'site' : (state.dwg || 'pfd'); }
  function exportDwgSvg() {
    if (!window.ADRAW) { toast('图纸模块尚未加载完成，请稍后重试。', 'warn'); return; }
    const kind = curDwgKind();
    try {
      const blob = new Blob([window.ADRAW.svgFile(kind, model)], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const fn = window.ADRAW.fileName(kind);
      a.href = url; a.download = fn; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 800);
      toast('已下载 ' + fn + '（矢量图，可在 CAD / Inkscape / Illustrator 中编辑）', 'info', 4200);
    } catch (e) { toast('导出 SVG 失败：' + (e && e.message ? e.message : e), 'err', 4500); }
  }
  function exportDwgHtml() {
    if (!window.ADRAW) { toast('图纸模块尚未加载完成，请稍后重试。', 'warn'); return; }
    const kind = curDwgKind();
    try {
      const fn = window.ADRAW.fileName(kind).replace(/\.svg$/, '') + '.html';
      downloadHtml(fn, window.ADRAW.printHtml(kind, model));
      toast('已下载 ' + fn + '（含 A3 横版打印样式的离线出图页）', 'info', 4200);
    } catch (e) { toast('导出 HTML 失败：' + (e && e.message ? e.message : e), 'err', 4500); }
  }
  function closeDwgOverlay() {
    const ov = document.getElementById('dwgOverlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  }
  function openDwgOverlay(html, title) {
    closeDwgOverlay();
    const ov = document.createElement('div');
    ov.id = 'dwgOverlay';
    ov.className = 'report-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', '工程图纸打印预览');
    ov.innerHTML = `<div class="report-ov-bar"><b>${esc(title)} · 页内预览</b><span class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary sm" data-dwg-ov="print">打印 / 另存为 PDF</button><button class="btn sm ghost" data-dwg-ov="close">关闭预览</button></span></div><iframe class="report-ov-frame" title="工程图纸打印预览"></iframe>`;
    document.body.appendChild(ov);
    const fr = ov.querySelector('iframe');
    fr.srcdoc = html;
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-dwg-ov]'); if (!b) return;
      e.preventDefault();
      if (b.dataset.dwgOv === 'close') closeDwgOverlay();
      else {
        try { fr.contentWindow.focus(); fr.contentWindow.print(); }
        catch (err) { toast('调用打印失败，请在预览区内点击「打印 / 另存为 PDF」按钮。', 'warn', 4000); }
      }
    });
    return ov;
  }
  function openDwgPrint(kind) {
    if (!window.ADRAW) { toast('图纸模块尚未加载完成，请稍后重试。', 'warn'); return; }
    let html, title;
    try {
      if (kind === 'all') { html = window.ADRAW.printAllHtml(model); title = '工程图纸（三图合一）'; }
      else { const kd = curDwgKind(); html = window.ADRAW.printHtml(kd, model); title = window.ADRAW.sheets[kd].no + ' ' + window.ADRAW.sheets[kd].title; }
    } catch (e) { toast('生成图纸失败：' + (e && e.message ? e.message : e), 'err', 5000); return; }
    let w = null;
    try { w = window.open('', '_blank'); } catch (e) { w = null; }
    if (w) {
      try {
        w.document.open(); w.document.write(html); w.document.close();
        if (w.focus) w.focus();
        toast('A3 出图页已在新窗口打开：点击「打印 / 另存为 PDF」，纸张选 A3、横向、边距「无」、勾选「背景图形」。', 'info', 5200);
        return;
      } catch (e) { /* fall through to overlay */ }
    }
    openDwgOverlay(html, title);
    toast('新窗口被浏览器拦截，已改为页内预览：点击「打印 / 另存为 PDF」即可出图（A3 横向）。', 'info', 5200);
  }

  // ======================= 泄漏扩散 =======================
  function fmtDist(v, d) {
    if (v === null || v === undefined) return '＞ ' + f(d.xMax / 1000, 0) + ' km';
    if (v <= 0) return '＜ 10 m';
    return v >= 1000 ? f(v / 1000, 2) + ' km' : f(v, 0) + ' m';
  }
  function updateDispOut() {
    const el = $('#dispOut'); if (!el) return;
    const k = state.disp;
    const d = CALC.dispersion(k);
    const lelReached = d.distLel === null || d.distLel > 0;
    el.innerHTML = `<div class="kpis">
        ${kpi('10 m 处地面浓度', f(d.maxPpm, 0), 'ppm', '≈ ' + f(d.maxC, 0) + ' mg/m³ · LEL 45,700 mg/m³')}
        ${kpi('IDLH 距离', fmtDist(d.distIdlh, d), '', '380 mg/m³（≈100 ppm）立即威胁生命或健康')}
        ${kpi('PC-TWA 距离', fmtDist(d.distTwa, d), '', '3 mg/m³（GBZ 2.1 时间加权容许浓度）')}
        ${kpi('LEL 距离', fmtDist(d.distLel, d), '', '45,700 mg/m³（1.2% V/V 爆炸下限）', lelReached ? 'accent' : '')}
      </div>
      <div class="chart-box mt12">${CH.dispChart(d)}</div>
      <div class="note info mt12"><b>当前情景：</b>Q = ${f(k.q, 2)} kg/s、u = ${f(k.u, 1)} m/s、H = ${f(k.H, 1)} m、稳定度 ${esc(k.stab)}。${esc(d.note)}</div>`;
  }
  function commitDisp(el) {
    const key = el.dataset.disp;
    if (key === 'stab') { state.disp.stab = el.value; updateDispOut(); return; }
    const v0 = parseFloat(el.value);
    if (!isFinite(v0)) { el.value = state.disp[key]; return; }
    const min = el.min !== '' ? parseFloat(el.min) : -Infinity;
    const max = el.max !== '' ? parseFloat(el.max) : Infinity;
    const step = el.step !== '' && el.step !== 'any' ? parseFloat(el.step) : 0;
    let v = clampNum(v0, min, max);
    if (step > 0) v = roundTo(v, step);
    state.disp[key] = v;
    const twinR = $('input[data-disp-range="' + key + '"]'), twinN = $('input[data-disp="' + key + '"]');
    if (twinR) twinR.value = v;
    if (twinN) twinN.value = v;
    updateDispOut();
  }

  // ======================= HAZOP =======================
  function filteredHazop() {
    const st = state.hazop, q = (st.q || '').trim().toLowerCase();
    return D.HAZOP.filter(r => {
      if (st.node !== 'all' && r.node !== st.node) return false;
      if (st.band !== 'all' && CH.riskBand(r.L * r.S) !== st.band) return false;
      if (q) {
        const hay = [r.id, r.node, r.nodeName, r.param, r.guide, r.dev, r.causes, r.consequences, r.safeguards, r.recs].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function hazopTableHtml() {
    const rows = filteredHazop(), st = state.hazop;
    const active = st.node !== 'all' || st.band !== 'all' || (st.q || '').trim() !== '';
    let head = `<div class="row between" style="margin:4px 0 6px;flex-wrap:wrap;gap:6px"><span class="small muted">共 <b>${rows.length}</b> / ${D.HAZOP.length} 条偏差${st.band !== 'all' ? ' · 风险等级：' + CH.BAND_META[st.band].name : ''}${st.node !== 'all' ? ' · 节点：' + esc(st.node) : ''}</span>${active ? '<button class="btn sm ghost" data-act="hazop-clear">清除筛选</button>' : ''}</div>`;
    if (!rows.length) return head + `<div class="empty">没有符合条件的偏差。可放宽筛选条件，或点击「清除筛选」查看全部 ${D.HAZOP.length} 条。</div>`;
    const trs = rows.map(r => {
      const R = r.L * r.S, meta = CH.BAND_META[CH.riskBand(R)];
      return `<tr>
        <td class="nowrap"><b>${esc(r.id)}</b></td>
        <td class="nowrap">${esc(r.node)}<div class="small muted">${esc(r.nodeName)}</div></td>
        <td><b>${esc(r.guide)}</b> · ${esc(r.param)}<div class="small muted">${esc(r.dev)}</div></td>
        <td class="w">${esc(r.causes)}</td>
        <td class="w">${esc(r.consequences)}</td>
        <td class="w">${esc(r.safeguards)}</td>
        <td class="w">${esc(r.recs)}</td>
        <td class="num">${r.L}</td><td class="num">${r.S}</td>
        <td class="num"><b>${R}</b></td>
        <td><span class="badge" style="background:${meta.fill};color:${meta.color}">${meta.name}</span></td>
      </tr>`;
    }).join('');
    return head + `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>编号</th><th>节点</th><th>偏差（引导词 · 参数）</th><th class="w">可能原因</th><th class="w">主要后果</th><th class="w">现有安全措施</th><th class="w">建议措施</th><th class="num">L</th><th class="num">S</th><th class="num">R</th><th>等级</th></tr></thead><tbody>${trs}</tbody></table></div>`;
  }
  function updateHazopTable() {
    const el = $('#hazopTable'); if (!el) return;
    el.innerHTML = hazopTableHtml();
  }

  // ======================= 答辩问答 =======================
  function filteredQa() {
    const st = state.qa, q = (st.q || '').trim().toLowerCase();
    const out = [];
    D.QA.forEach((it, i) => {
      if (st.cat !== 'all' && it.cat !== st.cat) return;
      if (q && (it.q + ' ' + it.a + ' ' + it.cat).toLowerCase().indexOf(q) < 0) return;
      out.push({ it: it, i: i });
    });
    return out;
  }
  const QA_ARROW = '<svg class="qa-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  function qaListHtml() {
    const list = filteredQa();
    const head = `<div class="row between" style="margin-bottom:8px"><span class="small muted">匹配 <b>${list.length}</b> / ${D.QA.length} 题</span><span class="small muted">点击问题展开参考答案</span></div>`;
    if (!list.length) return head + `<div class="empty">没有找到匹配的问题。换个关键词（如「萃取」「余热」「碳排」「HAZOP」），或点击「全部」查看所有题目。</div>`;
    return head + `<div class="qa-list">` + list.map(o =>
      `<details class="qa-item" data-qi="${o.i}"><summary><span class="qa-cat">${esc(o.it.cat)}</span><span class="qa-q">${esc(o.it.q)}</span>${QA_ARROW}</summary><div class="qa-a">${esc(o.it.a)}</div></details>`).join('') + `</div>`;
  }
  function updateQaList() {
    const el = $('#qaList'); if (!el) return;
    el.innerHTML = qaListHtml();
  }
  function syncQaChips() {
    $$('#qaChips .chip').forEach(c => c.classList.toggle('on', c.dataset.cat === state.qa.cat));
  }
  function qaRandom() {
    const i = Math.floor(Math.random() * D.QA.length);
    state.qa.cat = 'all'; state.qa.q = '';
    const search = $('#qaSearch'); if (search) search.value = '';
    syncQaChips(); updateQaList();
    const item = $('#qaList .qa-item[data-qi="' + i + '"]');
    if (item) {
      $$('#qaList .qa-item[open]').forEach(d => { if (d !== item) d.open = false; });
      item.open = true;
      item.classList.add('flash');
      setTimeout(() => item.classList.remove('flash'), 1700);
      if (item.scrollIntoView) item.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    toast('随机抽题：' + D.QA[i].cat + ' — ' + D.QA[i].q, 'info', 3000);
  }

  // ======================= 动态工况模拟 =======================
  const SIM_SCENARIOS = { normal: '正常工况', cooling: '冷却水故障', h2: 'H₂ 纯度下降', leak: '苯胺泄漏' };
  const SIM_LEVELS = ['正常', '注意', '预警', '报警'];
  const SIM_CLASS = ['ok', 'notice', 'warn', 'alarm'];
  const SIM_TICK_MS = 650;
  const SIM_MAX_STEP = 36;
  const SIM_ORDER = ['temp', 'pressure', 'purity', 'h2nb', 'cw', 'leak'];

  // 每条规则：range(b) → [纵轴下限, 上限]；bands → 阈值虚线；level(v, b) → [等级, 状态词, 处置要点]
  const SIM_RULES = {
    temp: {
      label: '床层热点温度', unit: '℃', d: 1, color: '#2c8fb8',
      bands: [{ y: 252, color: '#2c8fb8' }, { y: 258, color: '#d98e04' }, { y: 265, color: '#d64545' }],
      range: b => [Math.min(b.temp, 231) - 5, 277],
      level: v => v > 265 ? [3, '过高', '反应温度超过 265 ℃ 联锁值：温度高高联锁应切断 NB 与 H₂ 进料，余热锅炉全开移热、循环氢保持最大流量，必要时通氮气置换并启动应急预案。']
        : v > 258 ? [2, '偏高', '床层温度进入预警区：减少 NB 进料、提高循环氢量移热，确认余热锅炉与冷却系统状态，准备切除加热。']
        : v > 252 ? [1, '略高', '反应温度偏高，关注床层热点，适当开大余热锅炉旁路移热，避免环己胺与焦油副产增加。']
        : v < 232 ? [1, '偏低', '反应温度偏低，转化率下降、NB 可能穿透至冷凝系统结晶堵塞；检查预热器与循环氢带液。']
        : [0, '正常', '']
    },
    pressure: {
      label: '反应器压力', unit: 'MPa', d: 2, color: '#7a5bd0',
      bands: [{ y: 0.58, color: '#2c8fb8' }, { y: 0.62, color: '#d98e04' }, { y: 0.66, color: '#d64545' }],
      range: b => [Math.max(0.1, Math.min(b.pressure, 0.30) - 0.05), Math.max(b.pressure + 0.32, 0.76)],
      level: v => v > 0.66 ? [3, '过高', '反应器压力超过 0.66 MPa 高高联锁值：联锁切断 H₂ 与 NB 进料，安全阀/爆破片泄放，按紧急停车程序处理并排查下游堵塞。']
        : v > 0.62 ? [2, '偏高', '压力接近安全阀动作区：核对 H₂ 补入调节阀，确认冷凝器冷却水流量与不凝气排放是否受阻。']
        : v > 0.58 ? [1, '略高', '反应压力偏高，检查下游冷凝器/管道是否结晶堵塞、冷却水是否充足。']
        : v < 0.30 ? [1, '偏低', '反应压力偏低，检查 H₂ 供应与循环压缩机运行状态，防止负压吸入空气形成爆炸性混合物。']
        : [0, '正常', '']
    },
    purity: {
      label: '循环氢纯度', unit: '%', d: 1, color: '#0f8a6e',
      bands: [{ y: 97, color: '#2c8fb8' }, { y: 95, color: '#d98e04' }, { y: 90, color: '#d64545' }],
      range: b => [Math.max(80, b.purity - 16), Math.min(100.5, b.purity + 1.5)],
      level: v => v < 90 ? [3, '过低', '循环氢纯度低于 90%，惰性气严重积累：立即加大弛放、检查 PSA/膜分离单元，必要时紧急停车置换。']
        : v < 95 ? [2, '偏低', '循环氢纯度低于 95%，H₂ 分压下降影响转化率与移热：加大弛放并适当降低负荷。']
        : v < 97 ? [1, '略低', '循环氢纯度下降（惰性气积累），适当开大弛放或检查 PSA 回收单元运行。']
        : [0, '正常', '']
    },
    h2nb: {
      label: '氢油比 H₂/NB', unit: 'mol/mol', d: 2, color: '#d98e04',
      bands: b => [{ y: b.h2nb * 0.86, color: '#2c8fb8' }, { y: b.h2nb * 0.79, color: '#d98e04' }, { y: b.h2nb * 0.74, color: '#d64545' }],
      range: b => [b.h2nb * 0.62, b.h2nb * 1.08 + 0.2],
      level: (v, b) => v < b.h2nb * 0.74 ? [3, '过低', 'H₂/NB 比过低，催化剂易积碳失活且移热不足，存在飞温风险：比值低低联锁应切断 NB 进料并补充新氢。']
        : v < b.h2nb * 0.79 ? [2, '偏低', 'H₂/NB 比进入预警区：提高循环氢量并准备降负荷，防止床层飞温。']
        : v < b.h2nb * 0.86 ? [1, '略低', 'H₂/NB 比下降，关注转化率与床层温升，及时提高循环氢量。']
        : [0, '正常', '']
    },
    cw: {
      label: '循环冷却水流量', unit: '%', d: 0, color: '#2c8fb8',
      bands: [{ y: 85, color: '#d98e04' }, { y: 70, color: '#d64545' }],
      range: () => [0, 108],
      level: v => v < 70 ? [3, '中断', '循环冷却水中断：冷凝器失效、反应热无法移出，立即按冷却水故障预案紧急停车，切断进料并泄压保护。']
        : v < 85 ? [2, '不足', '冷却水流量持续下降，冷凝器压力/真空将恶化：准备减负荷，启动备用循环水泵。']
        : v < 95 ? [1, '下降', '循环冷却水流量下降，检查循环水泵与冷却塔风机运行状态。']
        : [0, '正常', '']
    },
    leak: {
      label: '苯胺泄漏检测', unit: 'ppm', d: 0, color: '#d64545',
      bands: [{ y: 20, color: '#d98e04' }, { y: 100, color: '#d64545' }],
      range: () => [0, 205],
      level: v => v > 100 ? [3, '超 IDLH', '苯胺大量泄漏（超过 IDLH 100 ppm）：人员立即撤离至上风向，穿戴正压式空气呼吸器与防化服，切断火源与泄漏源，构筑围堤导入事故池并上报生态环境部门。']
        : v > 20 ? [2, '泄漏', '苯胺浓度升高：穿戴防护用品，切断泄漏源，加强通风，用砂土/吸附材料收集并准备围堵。']
        : v > 5 ? [1, '微量', '检测到微量苯胺：核查泵密封、取样口与法兰等密封点，开展 LDAR 泄漏检测与修复。']
        : [0, '正常', '']
    }
  };

  function simStopTimer() {
    if (state.sim && state.sim.timer) { clearInterval(state.sim.timer); state.sim.timer = null; }
  }
  function baseSig(m) { return [+m.p.temp, +m.p.pressure, +m.p.h2NbRatio, +m.h2.loopInertPct].join('|'); }

  function simTargets(scn, b) {
    if (scn === 'cooling') return { temp: Math.max(b.temp + 29, 268.5), pressure: Math.max(b.pressure + 0.24, 0.64), purity: b.purity - 1.2, h2nb: Math.max(2.4, b.h2nb - 0.3), cw: 24, leak: 0 };
    if (scn === 'h2') return { temp: Math.min(b.temp + 14, 266.5), pressure: b.pressure + 0.03, purity: b.purity - 13.5, h2nb: b.h2nb * 0.68, cw: 97, leak: 0 };
    if (scn === 'leak') return { temp: b.temp + 1.2, pressure: b.pressure + 0.005, purity: b.purity - 0.2, h2nb: b.h2nb - 0.05, cw: 99, leak: 170 };
    return null;
  }

  function simValuesAt(sim, k) {
    const b = sim.base, v = sim.v, scn = sim.scn, w = k * 0.62;
    if (scn === 'normal') {
      v.temp = b.temp + 0.7 * Math.sin(w);
      v.pressure = b.pressure + 0.004 * Math.sin(w * 0.8 + 1);
      v.purity = b.purity - 0.15 * Math.sin(w * 0.6 + 0.4);
      v.h2nb = b.h2nb + 0.07 * Math.sin(w * 0.9 + 2);
      v.cw = Math.max(0, 100 - 2.2 * Math.sin(w * 0.5 + 0.8));
      v.leak = Math.max(0, 0.6 + 0.5 * Math.sin(w));
      return;
    }
    const tg = simTargets(scn, b);
    const p = k <= 0 ? 0 : 1 - Math.exp(-Math.pow(k / 9, 1.35));
    v.temp = Math.max(180, b.temp + (tg.temp - b.temp) * p + 0.15 * Math.sin(w * 1.3));
    v.pressure = Math.max(0.05, b.pressure + (tg.pressure - b.pressure) * p + 0.0015 * Math.sin(w * 1.1 + 1));
    v.purity = Math.max(0, b.purity + (tg.purity - b.purity) * p + 0.05 * Math.sin(w * 1.2 + 0.5));
    v.h2nb = Math.max(1.5, b.h2nb + (tg.h2nb - b.h2nb) * p + 0.015 * Math.sin(w * 1.4 + 2));
    v.cw = Math.max(0, b.cw + (tg.cw - b.cw) * p + 0.4 * Math.sin(w * 1.5));
    v.leak = Math.max(0, b.leak + (tg.leak - b.leak) * p + (tg.leak > 5 ? 2.5 * Math.sin(w * 1.7) : 0.1 * Math.sin(w)));
  }

  function simEval(sim) {
    const res = {};
    let worst = 0, worstKey = null;
    SIM_ORDER.forEach(key => {
      const lv = SIM_RULES[key].level(sim.v[key], sim.base);
      res[key] = lv;
      if (lv[0] > worst) { worst = lv[0]; worstKey = key; }
    });
    return { tiles: res, level: worst, worstKey: worstKey };
  }
  function simRecord(sim) {
    SIM_ORDER.forEach(key => { const h = sim.hist[key]; h.push(sim.v[key]); if (h.length > 48) h.shift(); });
  }
  function simLog(sim, level, text) {
    sim.logs.unshift({ t: sim.step, level: level, text: text });
    if (sim.logs.length > 30) sim.logs.pop();
  }

  function simInit(scn, autoplay) {
    if (!SIM_SCENARIOS[scn]) scn = 'normal';
    simStopTimer();
    const m = model, p = m.p;
    const base = { temp: +p.temp, pressure: +p.pressure, purity: Math.max(0, 100 - m.h2.loopInertPct), h2nb: +p.h2NbRatio, cw: 100, leak: 0 };
    const sim = state.sim = { scn: scn, sig: baseSig(m), base: base, step: 0, maxStep: SIM_MAX_STEP, playing: false, timer: null, v: Object.assign({}, base), hist: {}, logs: [], last: {} };
    SIM_ORDER.forEach(k => { sim.hist[k] = []; });
    simValuesAt(sim, 0);
    simRecord(sim);
    const ev = simEval(sim);
    SIM_ORDER.forEach(k => { sim.last[k] = ev.tiles[k][0]; });
    simLog(sim, 0, '开始演示「' + SIM_SCENARIOS[scn] + '」：以当前方案 T=' + f(base.temp, 1) + ' ℃、P=' + f(base.pressure, 2) + ' MPa、H₂/NB=' + f(base.h2nb, 1) + '、循环氢纯度 ' + f(base.purity, 1) + '% 作为正常基线。');
    if (autoplay !== false) { sim.playing = true; sim.timer = setInterval(simTick, SIM_TICK_MS); }
  }
  function ensureSim() {
    const sig = baseSig(model);
    if (!state.sim || state.sim.sig !== sig) simInit(state.sim ? state.sim.scn : 'normal', true);
  }
  function simTick() {
    const sim = state.sim; if (!sim) return;
    if (sim.step >= sim.maxStep) { simStopTimer(); sim.playing = false; renderSimPanel(); return; }
    sim.step++;
    simValuesAt(sim, sim.step);
    simRecord(sim);
    for (let i = SIM_ORDER.length - 1; i >= 0; i--) {
      const key = SIM_ORDER[i], r = SIM_RULES[key], lv = r.level(sim.v[key], sim.base);
      if (lv[0] !== sim.last[key]) {
        sim.last[key] = lv[0];
        const valStr = f(sim.v[key], r.d) + ' ' + r.unit;
        simLog(sim, lv[0], lv[0] > 0 ? r.label + ' ' + lv[1] + '（' + valStr + '）：' + lv[2] : r.label + ' 恢复正常（' + valStr + '）。');
      }
    }
    if (sim.step >= sim.maxStep) { simStopTimer(); sim.playing = false; }
    renderSimPanel();
  }
  function simToggle() {
    const sim = state.sim; if (!sim) return;
    if (sim.playing) { simStopTimer(); sim.playing = false; renderSimPanel(); return; }
    if (sim.step >= sim.maxStep) { simInit(sim.scn, true); renderSimPanel(); return; }
    sim.playing = true; sim.timer = setInterval(simTick, SIM_TICK_MS);
    renderSimPanel();
  }
  function renderSimPanel() {
    const host = $('#simPanel'); if (!host) return;
    const sim = state.sim; if (!sim) { host.innerHTML = ''; return; }
    const b = sim.base, v = sim.v;
    const ev = simEval(sim);
    const done = sim.step >= sim.maxStep;
    const scenBtns = Object.keys(SIM_SCENARIOS).map(k => `<button class="${sim.scn === k ? 'on' : ''}" data-act="sim-scn" data-scn="${k}" title="切换到「${SIM_SCENARIOS[k]}」情景">${SIM_SCENARIOS[k]}</button>`).join('');
    const toggleTxt = sim.playing ? '暂停' : (done ? '重新演示' : '继续');
    const tiles = SIM_ORDER.map(key => {
      const r = SIM_RULES[key], lv = ev.tiles[key];
      const rg = r.range(b);
      const bands = typeof r.bands === 'function' ? r.bands(b) : r.bands;
      return `<div class="sim-tile ${SIM_CLASS[lv[0]]}">
        <div class="t-label"><span>${r.label}</span><span class="t-status">${lv[1]}</span></div>
        <div class="t-val">${f(v[key], r.d)}<small>${r.unit}</small></div>
        ${CH.spark(sim.hist[key], { min: rg[0], max: rg[1], bands: bands, color: r.color })}
      </div>`;
    }).join('');
    const lvl = ev.level;
    let bTitle, bSub;
    if (lvl === 0) {
      bTitle = '工况平稳 · 全部参数在正常区间';
      bSub = sim.scn === 'normal'
        ? '装置以当前方案参数稳定运行，各监测点仅有正常波动。可切换上方情景，演示异常工况的演化、自动分级与处置要点。'
        : '当前情景的影响尚未越过第一级阈值（演示初期），继续观察各参数演化。';
    } else {
      const wr = SIM_RULES[ev.worstKey], wl = ev.tiles[ev.worstKey];
      bTitle = SIM_LEVELS[lvl] + '：' + wr.label + wl[1];
      bSub = wl[2];
    }
    const logs = sim.logs.length ? sim.logs.map(lg => `<div class="lg ${SIM_CLASS[lg.level]}"><span class="tm">${lg.t} s</span><span class="lv">${SIM_LEVELS[lg.level]}</span><span>${esc(lg.text)}</span></div>`).join('') : '<div class="empty">暂无事件</div>';
    host.innerHTML = `
      <div class="row between" style="gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <div class="seg" role="group" aria-label="工况情景">${scenBtns}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <span class="small muted" style="font-variant-numeric:tabular-nums">t = ${sim.step} s / ${sim.maxStep} s · 刷新间隔 ${SIM_TICK_MS} ms</span>
          <button class="btn sm ${sim.playing ? 'danger' : 'primary'}" data-act="sim-toggle">${toggleTxt}</button>
          <button class="btn sm ghost" data-act="sim-reset">重置演示</button>
        </div>
      </div>
      <div class="sim-banner ${SIM_CLASS[lvl]}">
        <span class="s-badge"><span>${SIM_LEVELS[lvl]}</span></span>
        <div class="s-title">${esc(bTitle)}</div>
        <div class="s-sub">${esc(bSub)}</div>
      </div>
      <div class="sim-grid mt12">${tiles}</div>
      <div class="row between mt12" style="margin-bottom:6px"><b class="small">预警与处置日志</b><span class="small muted">共 ${sim.logs.length} 条 · 最新在前</span></div>
      <div class="sim-log" id="simLog" aria-live="polite">${logs}</div>`;
  }

  // ======================= 事件处理 =======================
  function handleAct(act) {
    const a = act.dataset.act;
    if (a === 'go') { setTab(act.dataset.tab); return; }
    if (a === 'save') { saveSnapshot(); return; }
    if (a === 'optimize' || a === 'reopt') { runOptimize(); return; }
    if (a === 'undo-opt') { undoOpt(); return; }
    if (a === 'apply-front') {
      const idx = +act.dataset.idx, pt = state.opt && state.opt.front[idx];
      if (!pt) { toast('未找到该前沿点，请重新寻优。', 'warn'); return; }
      const r = applyOptPoint(pt.x, true);
      state.pickFront = idx;
      render(true);
      toast('已应用前沿点 #' + (idx + 1) + '：T=' + f(r.temp, 1) + ' ℃、P=' + f(r.pressure, 2) + ' MPa、H₂/NB=' + f(r.h2NbRatio, 1) + '；年净利润 ' + f(model.econ.netProfitWan, 0) + ' 万元、净碳排 ' + f(model.carbon.netPerTon, 1) + ' kg/t、清洁生产' + model.clean.levelName + '。', 'info', 5200);
      return;
    }
    if (a === 'clear-pick') { state.pickFront = null; render(true); return; }
    if (a === 'reset') { resetAll(); return; }
    if (a === 'export') { openReport(); return; }
    if (a === 'export-mb') { exportMb(); return; }
    if (a === 'export-hazop') { exportHazop(); return; }
    if (a === 'hazop-clear') { state.hazop = { node: 'all', band: 'all', q: '' }; render(true); return; }
    if (a === 'snap-load') { loadSnapshot(act.dataset.id); return; }
    if (a === 'snap-del') { delSnapshot(act.dataset.id); return; }
    if (a === 'qa-cat') { state.qa.cat = act.dataset.cat || 'all'; syncQaChips(); updateQaList(); return; }
    if (a === 'qa-random') { qaRandom(); return; }
    if (a === 'sim-scn') { simInit(act.dataset.scn, true); renderSimPanel(); return; }
    if (a === 'sim-toggle') { simToggle(); return; }
    if (a === 'sim-reset') { if (state.sim) { simInit(state.sim.scn, true); renderSimPanel(); } return; }
    if (a === 'dwg') { state.dwg = act.dataset.dwg || 'pfd'; render(true); return; }
    if (a === 'site-view') { state.siteView = act.dataset.view || '3d'; render(true); return; }
    if (a === 'dwg-print') { openDwgPrint('one'); return; }
    if (a === 'dwg-all') { openDwgPrint('all'); return; }
    if (a === 'dwg-svg') { exportDwgSvg(); return; }
    if (a === 'dwg-html') { exportDwgHtml(); return; }
  }

  function onDocClick(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const nav = t.closest('.nav-item');
    if (nav && nav.dataset.tab) { setTab(nav.dataset.tab); return; }
    const front = t.closest('.pt-front[data-front]');
    if (front) {
      if (!state.opt) return;
      state.pickFront = +front.dataset.front;
      render(true);
      const fp = $('#frontPick');
      if (fp && fp.scrollIntoView) fp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const cell = t.closest('.rm-cell[data-band]');
    if (cell) {
      const band = cell.dataset.band;
      if (!CH.BAND_META[band]) return;
      state.hazop.band = band;
      const sel = $('#hazopBandSel'); if (sel) sel.value = band;
      updateHazopTable();
      const ht = $('#hazopTable');
      if (ht && ht.scrollIntoView) ht.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const act = t.closest('[data-act]');
    if (act) { e.preventDefault(); handleAct(act); }
  }

  function onViewInput(e) {
    const el = e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.range !== undefined) {
      const twin = $('input[data-bind="' + el.dataset.range + '"]');
      if (twin) twin.value = el.value;
      return;
    }
    if (el.dataset.dispRange !== undefined) {
      const key = el.dataset.dispRange;
      const twin = $('input[data-disp="' + key + '"]');
      if (twin) twin.value = el.value;
      const v = parseFloat(el.value);
      if (isFinite(v)) { state.disp[key] = v; updateDispOut(); }
      return;
    }
    if (el.dataset.hazop === 'q') { state.hazop.q = el.value; updateHazopTable(); return; }
    if (el.dataset.qa === 'q') { state.qa.q = el.value; updateQaList(); return; }
  }

  function onViewChange(e) {
    const el = e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.range !== undefined) { commitParam(el.dataset.range, el.value, el); return; }
    if (el.dataset.bind !== undefined) { commitParam(el.dataset.bind, el.value, el); return; }
    if (el.dataset.toggle === 'linkSurrogate') {
      state.linkSurrogate = !!el.checked;
      if (state.linkSurrogate) syncSurrogate();
      persistParams(); applyModel(); render(true);
      toast(state.linkSurrogate ? '已开启代理模型联动：修改 T / P / H₂/NB 时转化率与选择性自动重算。' : '已关闭代理模型联动：转化率与选择性改为手动设置。', 'info', 3200);
      return;
    }
    if (el.dataset.disp !== undefined) { commitDisp(el); return; }
    if (el.dataset.hazop !== undefined) {
      const fld = el.dataset.hazop;
      if (fld === 'node' || fld === 'band') { state.hazop[fld] = el.value; updateHazopTable(); }
      return;
    }
  }

  function bindEvents() {
    document.addEventListener('click', onDocClick);
    const view = $('#view');
    if (view) {
      view.addEventListener('input', onViewInput);
      view.addEventListener('change', onViewChange);
    }
    window.addEventListener('beforeunload', function () { if (state.sim) simStopTimer(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeReportOverlay(); closeDwgOverlay(); } });
  }

  // ======================= 开启页与页脚参考资料 =======================
  function renderFooter() {
    const el = $('#siteFoot'); if (!el) return;
    const links = D.SOURCE_LINKS || [];
    const items = D.SOURCES.map((s, i) => {
      const ls = (links[i] || []).map(l => `<a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer" title="${esc(l.t)}">${esc(l.t)}</a>`).join('');
      return `<li><span>${esc(s)}</span>${ls ? `<span class="src-links">${ls}</span>` : ''}</li>`;
    }).join('');
    el.innerHTML = `<div class="site-foot-card">
      <div class="site-foot-h"><h3>引用参考资料</h3><span>以下标准、物性数据与排放因子是本平台公式、限值、权重及安全数据的依据；标准限值以现行有效文本为准。</span></div>
      <ol class="src-foot">${items}</ol>
      <div class="site-foot-base"><span>苯胺清洁生产全流程智能优化与能碳安全管控平台 · 概念设计精度 ±30%</span><span>全部计算在浏览器本地完成 · 离线可用 · 数据不上传</span></div>
    </div>`;
  }

  function initSplash() {
    const sp = $('#splash'); if (!sp) return;
    const root = document.documentElement, app = document.querySelector('.app');
    const skip = /[?&]nointro=1/.test(location.search) || location.hash === '#app';
    function lock(on) {
      root.classList.toggle('splash-open', on);
      if (app) { try { app.inert = on; } catch (e) { /* 旧浏览器无 inert */ } }
    }
    function isOpen() { return !sp.hidden && !sp.classList.contains('out'); }
    function open() {
      sp.hidden = false; sp.classList.remove('out'); lock(true);
      const b = $('#enterApp'); if (b) b.focus();
    }
    function close() {
      if (!isOpen()) return;
      sp.classList.add('out'); lock(false);
      const cur = $('.nav-item.on');
      if (cur) { try { cur.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      setTimeout(() => { sp.hidden = true; }, 650);
    }
    const btn = $('#enterApp'); if (btn) btn.addEventListener('click', close);
    const brand = $('.brand');
    if (brand) {
      brand.setAttribute('role', 'button'); brand.setAttribute('tabindex', '0'); brand.setAttribute('title', '返回开启页');
      brand.addEventListener('click', open);
      brand.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    }
    document.addEventListener('keydown', e => {
      if (isOpen() && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); close(); }
    });
    if (skip) { sp.hidden = true; lock(false); }
    else { lock(true); const b = $('#enterApp'); if (b) setTimeout(() => b.focus(), 60); }
  }

  function init() {
    if (!window.AVIEWS) { setTimeout(init, 30); return; }
    bindEvents();
    renderFooter();
    initSplash();
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
