window.ACharts = (function () {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const nf = (v, d) => {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  const C = {
    accent: '#0f8a6e', blue: '#2c8fb8', amber: '#d98e04', red: '#d64545', violet: '#6a5acd',
    grid: '#e3edea', axis: '#9cb1ad', text: '#263a38', muted: '#6d817e'
  };
  const LEVEL_COLORS = { 1: '#0f8a6e', 2: '#2c8fb8', 3: '#d98e04', 4: '#d64545' };
  const PALETTE = ['#0f8a6e', '#2c8fb8', '#d98e04', '#d64545', '#6a5acd', '#0e9aa7', '#c2569a', '#4a9d7f', '#8a6d3b', '#5b7c99'];

  function star(cx, cy, r) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.45 : r;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1);
    }
    return d + 'Z';
  }

  // ---------- 雷达图：8 项清洁生产指标得分（0–100） ----------
  function radar(items) {
    const W = 380, H = 318, cx = 190, cy = 162, R = 100, n = items.length;
    const ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
    const pt = (i, r) => [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r];
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="清洁生产指标雷达图">`;
    [0.25, 0.5, 0.75, 1].forEach(k => {
      const p = items.map((_, i) => pt(i, R * k).map(v => v.toFixed(1)).join(',')).join(' ');
      s += `<polygon points="${p}" fill="${k === 1 ? '#f6faf9' : 'none'}" stroke="${C.grid}" stroke-width="1"/>`;
    });
    [25, 50, 75, 100].forEach(t => {
      s += `<text x="${cx + 4}" y="${(cy - R * t / 100 + 11).toFixed(1)}" font-size="9" fill="${C.axis}">${t}</text>`;
    });
    items.forEach((it, i) => {
      const [x, y] = pt(i, R);
      const [lx, ly] = pt(i, R + 22);
      s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${C.grid}"/>`;
      const cos = Math.cos(ang(i));
      const anchor = Math.abs(cos) < 0.25 ? 'middle' : (cos > 0 ? 'start' : 'end');
      const ly2 = ly + (Math.sin(ang(i)) < -0.9 ? -8 : 3);
      s += `<text x="${lx.toFixed(1)}" y="${(ly2).toFixed(1)}" text-anchor="${anchor}" font-size="11" font-weight="700" fill="${C.text}">${esc(it.label)}</text>`;
      s += `<text x="${lx.toFixed(1)}" y="${(ly2 + 13).toFixed(1)}" text-anchor="${anchor}" font-size="9.5" fill="${LEVEL_COLORS[it.level] || C.muted}">${esc(it.levelLabel || '')}</text>`;
    });
    const dp = items.map((it, i) => pt(i, R * Math.max(0, Math.min(100, it.score)) / 100).map(v => v.toFixed(1)).join(',')).join(' ');
    s += `<polygon points="${dp}" fill="rgba(15,138,110,.16)" stroke="${C.accent}" stroke-width="2" stroke-linejoin="round"/>`;
    items.forEach((it, i) => {
      const [x, y] = pt(i, R * Math.max(0, Math.min(100, it.score)) / 100);
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="${LEVEL_COLORS[it.level] || C.accent}" stroke="#fff" stroke-width="1.5"><title>${esc(it.title || it.label)}：${esc(it.valueText || '')}，得分 ${it.score}</title></circle>`;
    });
    return s + '</svg>';
  }

  // ---------- 帕累托前沿散点图（x=年净利润，y=单位净碳排） ----------
  function pareto(res, cur) {
    const pts = res.scatter, front = res.front, best = res.best;
    const c0 = cur || res.current;
    const W = 760, H = 410, L = 66, R = 20, T = 36, B = 50;
    const xs = pts.map(p => p.profit).concat(front.map(p => p.profit), [c0.profit, best.profit]);
    const ys = pts.map(p => p.carbon).concat(front.map(p => p.carbon), [c0.carbon, best.carbon]);
    let x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    let y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const px = (x1 - x0) * 0.06 + 1e-6, py = (y1 - y0) * 0.10 + 1e-6;
    x0 -= px; x1 += px; y0 -= py; y1 += py;
    const X = v => L + (v - x0) / (x1 - x0) * (W - L - R);
    const Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="帕累托前沿散点图">`;
    for (let i = 0; i <= 4; i++) {
      const gx = x0 + (x1 - x0) * i / 4, gy = y0 + (y1 - y0) * i / 4;
      s += `<line x1="${X(gx).toFixed(1)}" y1="${T}" x2="${X(gx).toFixed(1)}" y2="${H - B}" stroke="${C.grid}"/>`;
      s += `<text x="${X(gx).toFixed(1)}" y="${H - B + 16}" text-anchor="middle" font-size="10.5" fill="${C.muted}">${nf(Math.round(gx), 0)}</text>`;
      s += `<line x1="${L}" y1="${Y(gy).toFixed(1)}" x2="${W - R}" y2="${Y(gy).toFixed(1)}" stroke="${C.grid}"/>`;
      s += `<text x="${L - 8}" y="${(Y(gy) + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${C.muted}">${nf(gy, 0)}</text>`;
    }
    s += `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${C.axis}"/>`;
    s += `<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${C.axis}"/>`;
    s += `<text x="${(L + W - R) / 2}" y="${H - 10}" text-anchor="middle" font-size="11.5" fill="${C.muted}">年净利润（万元/a）→ 越大越好</text>`;
    s += `<text x="16" y="${(T + H - B) / 2}" text-anchor="middle" font-size="11.5" fill="${C.muted}" transform="rotate(-90 16 ${(T + H - B) / 2})">单位产品净碳排（kgCO₂e/t）→ 越低越好</text>`;
    // 图例
    let lx = L + 8;
    const legY = 21;
    [[1, '一级'], [2, '二级'], [3, '三级'], [4, '未达三级']].forEach(([lv, nm]) => {
      s += `<circle cx="${lx}" cy="${legY}" r="4" fill="${LEVEL_COLORS[lv]}" opacity=".7"/><text x="${lx + 8}" y="${legY + 3.5}" font-size="10.5" fill="${C.muted}">${nm}</text>`;
      lx += 26 + nm.length * 11;
    });
    s += `<line x1="${lx}" y1="${legY}" x2="${lx + 18}" y2="${legY}" stroke="${C.accent}" stroke-width="2.5"/><text x="${lx + 23}" y="${legY + 3.5}" font-size="10.5" fill="${C.muted}">帕累托前沿</text>`;
    lx += 23 + 68;
    s += `<path d="M${lx},${legY - 6}L${lx + 6},${legY}L${lx},${legY + 6}L${lx - 6},${legY}Z" fill="${C.amber}" stroke="#fff"/><text x="${lx + 10}" y="${legY + 3.5}" font-size="10.5" fill="${C.muted}">寻优前方案</text>`;
    lx += 10 + 68;
    s += `<path d="${star(lx, legY, 6.5)}" fill="${C.red}" stroke="#fff" stroke-width="1"/><text x="${lx + 10}" y="${legY + 3.5}" font-size="10.5" fill="${C.muted}">推荐点</text>`;
    // 散点
    pts.forEach(p => {
      s += `<circle cx="${X(p.profit).toFixed(1)}" cy="${Y(p.carbon).toFixed(1)}" r="3" fill="${LEVEL_COLORS[p.level] || C.muted}" opacity=".5"><title>T=${p.x.temp.toFixed(1)} ℃，P=${p.x.pressure.toFixed(3)} MPa，H₂/NB=${p.x.h2NbRatio.toFixed(2)}，回收率=${p.x.anRecovery.toFixed(1)}%，H₂ 回收=${p.x.h2PurgeRecovery.toFixed(0)}%\n净利润 ${nf(p.profit, 0)} 万元/a · 净碳排 ${nf(p.carbon, 1)} kg/t · 指数 ${nf(p.index, 1)}（${p.levelName}）</title></circle>`;
    });
    // 前沿
    s += `<polyline points="${front.map(p => X(p.profit).toFixed(1) + ',' + Y(p.carbon).toFixed(1)).join(' ')}" fill="none" stroke="${C.accent}" stroke-width="2.4" stroke-linejoin="round" opacity=".9"/>`;
    front.forEach((p, i) => {
      s += `<circle cx="${X(p.profit).toFixed(1)}" cy="${Y(p.carbon).toFixed(1)}" r="5.2" fill="${C.accent}" stroke="#fff" stroke-width="1.6" class="pt-front" data-front="${i}" style="cursor:pointer"><title>点击查看该前沿点\nT=${p.x.temp.toFixed(1)} ℃，P=${p.x.pressure.toFixed(3)} MPa，H₂/NB=${p.x.h2NbRatio.toFixed(2)}\n净利润 ${nf(p.profit, 0)} 万元/a · 净碳排 ${nf(p.carbon, 1)} kg/t · 指数 ${nf(p.index, 1)}（${p.levelName}）</title></circle>`;
    });
    // 寻优前（当前）方案
    const cx0 = X(c0.profit), cy0 = Y(c0.carbon);
    s += `<path d="M${cx0.toFixed(1)},${(cy0 - 8).toFixed(1)}L${(cx0 + 8).toFixed(1)},${cy0.toFixed(1)}L${cx0.toFixed(1)},${(cy0 + 8).toFixed(1)}L${(cx0 - 8).toFixed(1)},${cy0.toFixed(1)}Z" fill="${C.amber}" stroke="#fff" stroke-width="1.6"/>`;
    s += `<text x="${(cx0 + 11).toFixed(1)}" y="${(cy0 + 18).toFixed(1)}" font-size="11" font-weight="700" fill="#9a6500">寻优前 ${nf(c0.profit, 0)} 万元</text>`;
    // 推荐点
    const bx = X(best.profit), by = Y(best.carbon);
    s += `<path d="${star(bx, by, 10)}" fill="${C.red}" stroke="#fff" stroke-width="1.6"/>`;
    const bAnchor = bx > W * 0.72 ? 'end' : 'start';
    const bdx = bAnchor === 'end' ? -13 : 13;
    s += `<text x="${(bx + bdx).toFixed(1)}" y="${(by - 9).toFixed(1)}" text-anchor="${bAnchor}" font-size="11.5" font-weight="800" fill="${C.red}">推荐点 ${nf(best.profit, 0)} 万元</text>`;
    return s + '</svg>';
  }

  // ---------- 横向条形图（支持 signed：含负值时以 0 为轴） ----------
  function hbar(items, opts) {
    opts = opts || {};
    const w = opts.w || 640, labelW = opts.labelW || 156, rowH = opts.rowH || 28, valW = opts.valW || 96;
    const digits = opts.digits == null ? 1 : opts.digits;
    const vals = items.map(i => +i.value || 0);
    const signed = !!opts.signed;
    const maxV = Math.max.apply(null, vals.map(Math.abs).concat([1e-9]));
    const barX = labelW + 10, barW = Math.max(40, w - labelW - valW - 24);
    const H = items.length * rowH + 8;
    let s = `<svg viewBox="0 0 ${w} ${H}" class="chart">`;
    let zeroX = barX;
    let lo = 0, hi = opts.max || maxV;
    if (signed) {
      lo = Math.min.apply(null, vals.concat([0])); hi = Math.max.apply(null, vals.concat([0]));
      if (hi === lo) hi = lo + 1;
      zeroX = barX + (0 - lo) / (hi - lo) * barW;
      s += `<line x1="${zeroX.toFixed(1)}" y1="2" x2="${zeroX.toFixed(1)}" y2="${H - 2}" stroke="${C.axis}" stroke-dasharray="3 3"/>`;
      s += `<rect x="${barX}" y="2" width="${barW}" height="${H - 4}" fill="#f1f6f5" rx="4"/>`;
    }
    items.forEach((it, i) => {
      const y = 4 + i * rowH, cy = y + rowH / 2;
      const col = it.color || opts.color || C.accent;
      const v = vals[i];
      let x, bw;
      if (signed) { const xv = barX + (v - lo) / (hi - lo) * barW; x = Math.min(zeroX, xv); bw = Math.max(1, Math.abs(xv - zeroX)); }
      else { x = barX; bw = Math.max(1, Math.abs(v) / maxV * barW); }
      s += `<text x="${labelW}" y="${cy + 4}" text-anchor="end" font-size="11.5" fill="${C.text}">${esc(it.label)}</text>`;
      if (!signed) s += `<rect x="${barX}" y="${cy - 6}" width="${barW}" height="12" rx="3" fill="#eef4f2"/>`;
      s += `<rect x="${x.toFixed(1)}" y="${cy - 6}" width="${bw.toFixed(1)}" height="12" rx="3" fill="${col}"><title>${esc(it.label)}：${nf(v, digits)}${esc(opts.unit || '')}</title></rect>`;
      const tx = signed ? (v >= 0 ? Math.max(barX + (0 - lo) / (hi - lo) * barW, x + bw) + 6 : Math.min(zeroX, x) - 6) : barX + barW + 8;
      const anchor = signed && v < 0 ? 'end' : 'start';
      s += `<text x="${tx.toFixed(1)}" y="${cy + 4}" text-anchor="${anchor}" font-size="11.5" font-weight="600" fill="${C.text}">${nf(v, digits)}${opts.unit ? ' ' + esc(opts.unit) : ''}</text>`;
    });
    return s + '</svg>';
  }

  // ---------- 通用折线图（线性/对数坐标，阈值线，标记点） ----------
  function lineChart(cfg) {
    const W = cfg.w || 680, H = cfg.h || 330, L = cfg.L || 62, R = cfg.R || 22, T = cfg.T || 26, B = cfg.B || 46;
    const logX = !!cfg.logX, logY = !!cfg.logY;
    const series = cfg.series, thresholds = cfg.thresholds || [], markers = cfg.markers || [];
    const tx = logX ? Math.log10 : (v => v), ty = logY ? Math.log10 : (v => v);
    const xs = [], ys = [];
    series.forEach(s => (s.pts || []).forEach(p => { xs.push(p.x); ys.push(p.y); }));
    thresholds.forEach(t => ys.push(t.y));
    markers.forEach(m => ys.push(m.y));
    let x0 = cfg.xDomain ? cfg.xDomain[0] : Math.min.apply(null, xs);
    let x1 = cfg.xDomain ? cfg.xDomain[1] : Math.max.apply(null, xs);
    let y0 = cfg.yDomain ? cfg.yDomain[0] : Math.min.apply(null, ys);
    let y1 = cfg.yDomain ? cfg.yDomain[1] : Math.max.apply(null, ys);
    if (!cfg.yDomain) { const padY = (y1 - y0) * 0.12 || 1; y0 -= padY; y1 += padY; if (cfg.yMinZero) y0 = Math.min(0, y0); }
    const tx0 = tx(x0), tx1 = tx(x1), ty0 = ty(y0), ty1 = ty(y1);
    const X = v => L + (tx(v) - tx0) / (tx1 - tx0) * (W - L - R);
    const Y = v => T + (1 - (ty(v) - ty0) / (ty1 - ty0)) * (H - T - B);
    const xFmt = cfg.xFmt || (v => nf(v, Math.abs(v) < 10 ? 1 : 0));
    const yFmt = cfg.yFmt || (v => nf(v, Math.abs(v) < 10 ? 1 : 0));
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(cfg.aria || '折线图')}">`;
    let xt = cfg.xTicks, yt = cfg.yTicks;
    if (!xt) { xt = []; for (let i = 0; i <= 4; i++) xt.push(logX ? Math.pow(10, tx0 + (tx1 - tx0) * i / 4) : x0 + (x1 - x0) * i / 4); }
    if (!yt) { yt = []; for (let i = 0; i <= 4; i++) yt.push(logY ? Math.pow(10, ty0 + (ty1 - ty0) * i / 4) : y0 + (y1 - y0) * i / 4); }
    xt.forEach(v => {
      s += `<line x1="${X(v).toFixed(1)}" y1="${T}" x2="${X(v).toFixed(1)}" y2="${H - B}" stroke="${C.grid}"/>`;
      s += `<text x="${X(v).toFixed(1)}" y="${H - B + 15}" text-anchor="middle" font-size="10.5" fill="${C.muted}">${esc(xFmt(v))}</text>`;
    });
    yt.forEach(v => {
      s += `<line x1="${L}" y1="${Y(v).toFixed(1)}" x2="${W - R}" y2="${Y(v).toFixed(1)}" stroke="${C.grid}"/>`;
      s += `<text x="${L - 8}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${C.muted}">${esc(yFmt(v))}</text>`;
    });
    s += `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${C.axis}"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${C.axis}"/>`;
    thresholds.forEach(t => {
      const y = Y(t.y);
      if (y < T - 1 || y > H - B + 1) return;
      s += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="${t.color || C.red}" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>`;
      s += `<text x="${W - R - 4}" y="${(y - 4).toFixed(1)}" text-anchor="end" font-size="10" font-weight="600" fill="${t.color || C.red}">${esc(t.label)}</text>`;
    });
    series.forEach((se, si) => {
      const col = se.color || PALETTE[si % PALETTE.length];
      const d = (se.pts || []).map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join('');
      if (se.area && se.pts.length) {
        const bottom = H - B;
        s += `<path d="${d}L${X(se.pts[se.pts.length - 1].x).toFixed(1)},${bottom}L${X(se.pts[0].x).toFixed(1)},${bottom}Z" fill="${col}" opacity=".10"/>`;
      }
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${se.width || 2.4}" stroke-linejoin="round" stroke-linecap="round" ${se.dash ? 'stroke-dasharray="' + se.dash + '"' : ''}/>`;
    });
    markers.forEach(m => {
      const col = m.color || C.accent;
      s += `<circle cx="${X(m.x).toFixed(1)}" cy="${Y(m.y).toFixed(1)}" r="4.6" fill="${col}" stroke="#fff" stroke-width="1.6"/>`;
      if (m.label) {
        const anchor = m.anchor || (X(m.x) > W - 120 ? 'end' : 'start');
        const dx = anchor === 'end' ? -8 : 8;
        s += `<text x="${(X(m.x) + dx).toFixed(1)}" y="${(Y(m.y) + (m.dy == null ? -8 : m.dy)).toFixed(1)}" text-anchor="${anchor}" font-size="10.5" font-weight="700" fill="${col}">${esc(m.label)}</text>`;
      }
    });
    if (series.length > 1) {
      let lx = L + 8;
      series.forEach((se, si) => {
        const col = se.color || PALETTE[si % PALETTE.length];
        s += `<line x1="${lx}" y1="12" x2="${lx + 16}" y2="12" stroke="${col}" stroke-width="2.6"/><text x="${lx + 21}" y="15.5" font-size="10.5" fill="${C.muted}">${esc(se.name || '')}</text>`;
        lx += 21 + String(se.name || '').length * 11 + 16;
      });
    }
    if (cfg.xLabel) s += `<text x="${(L + W - R) / 2}" y="${H - 8}" text-anchor="middle" font-size="11.5" fill="${C.muted}">${esc(cfg.xLabel)}</text>`;
    if (cfg.yLabel) s += `<text x="15" y="${(T + H - B) / 2}" text-anchor="middle" font-size="11.5" fill="${C.muted}" transform="rotate(-90 15 ${(T + H - B) / 2})">${esc(cfg.yLabel)}</text>`;
    return s + '</svg>';
  }

  // ---------- 龙卷风图（敏感性） ----------
  function tornado(items) {
    const w = 660, lw = 156, vw = 118, rowH = 32, top = 14;
    const H = items.length * rowH + top + 22;
    const maxV = Math.max.apply(null, items.map(i => Math.abs(i.deltaWan)).concat([1]));
    const plotX = lw + 14, plotW = w - lw - vw - 34, cx = plotX + plotW / 2, half = plotW / 2;
    const cols = [C.blue, C.amber, '#7a6bd6', '#0e9aa7', '#c2569a', '#4a9d7f'];
    let s = `<svg viewBox="0 0 ${w} ${H}" class="chart" role="img" aria-label="敏感性分析龙卷风图">`;
    [0.5, 1].forEach(k => {
      s += `<line x1="${(cx - half * k / 2).toFixed(1)}" y1="${top}" x2="${(cx - half * k / 2).toFixed(1)}" y2="${H - 20}" stroke="${C.grid}" stroke-dasharray="3 3"/>`;
      s += `<line x1="${(cx + half * k / 2).toFixed(1)}" y1="${top}" x2="${(cx + half * k / 2).toFixed(1)}" y2="${H - 20}" stroke="${C.grid}" stroke-dasharray="3 3"/>`;
    });
    s += `<line x1="${cx}" y1="${top - 4}" x2="${cx}" y2="${H - 18}" stroke="${C.axis}"/>`;
    items.forEach((it, i) => {
      const y = top + i * rowH, cy = y + 14;
      const d = Math.abs(it.deltaWan) / maxV * half;
      const col = cols[i % cols.length];
      s += `<text x="${lw}" y="${cy + 4}" text-anchor="end" font-size="12" font-weight="600" fill="${C.text}">${esc(it.name)}</text>`;
      s += `<rect x="${(cx - d).toFixed(1)}" y="${cy - 8}" width="${(2 * d).toFixed(1)}" height="16" rx="4" fill="${col}" opacity=".82"><title>${esc(it.name)}：年净利润变动 ±${nf(it.deltaWan, 0)} 万元</title></rect>`;
      s += `<text x="${(cx + half + 10).toFixed(1)}" y="${cy + 4}" font-size="11.5" font-weight="700" fill="${C.text}">± ${nf(it.deltaWan, 0)} 万元</text>`;
    });
    s += `<text x="${cx - half}" y="${H - 5}" font-size="10" fill="${C.muted}">← 利润下降</text><text x="${cx + half}" y="${H - 5}" text-anchor="end" font-size="10" fill="${C.muted}">利润上升 →</text>`;
    return s + '</svg>';
  }

  // ---------- 5×5 风险矩阵 ----------
  function riskBand(score) { return score >= 20 ? 'major' : score >= 12 ? 'high' : score >= 6 ? 'medium' : 'low'; }
  const BAND_META = {
    major: { name: '重大风险', color: '#d64545', fill: '#f3b0ac' },
    high: { name: '较大风险', color: '#c47a04', fill: '#f8d3a3' },
    medium: { name: '一般风险', color: '#8a7a12', fill: '#f5e7a8' },
    low: { name: '低风险', color: '#1c7f9b', fill: '#c4e3da' }
  };
  function riskMatrix(rows) {
    const count = {};
    rows.forEach(r => { const k = r.L + '-' + r.S; count[k] = (count[k] || 0) + 1; });
    const cw = 60, ch = 44, L = 58, T = 30, W = L + 5 * cw + 16, H = T + 5 * ch + 40;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="HAZOP 风险矩阵">`;
    for (let S = 5; S >= 1; S--) {
      for (let Lk = 1; Lk <= 5; Lk++) {
        const score = Lk * S, band = riskBand(score), meta = BAND_META[band];
        const x = L + (Lk - 1) * cw, y = T + (5 - S) * ch, n = count[Lk + '-' + S] || 0;
        s += `<g class="${n ? 'rm-cell' : ''}" data-band="${band}" data-l="${Lk}" data-s="${S}" ${n ? 'style="cursor:pointer"' : ''}>`;
        s += `<rect x="${x + 1.5}" y="${y + 1.5}" width="${cw - 3}" height="${ch - 3}" rx="6" fill="${meta.fill}" stroke="#fff" stroke-width="1.5" ${n ? '' : 'opacity=".38"'}/>`;
        s += `<text x="${x + cw / 2}" y="${y + ch / 2 - 2}" text-anchor="middle" font-size="15" font-weight="800" fill="${n ? '#3a2a1a' : '#8a9a97'}">${n || '·'}</text>`;
        s += `<text x="${x + cw / 2}" y="${y + ch / 2 + 12}" text-anchor="middle" font-size="8.5" fill="${n ? '#5a4a3a' : '#9aaba8'}">R=${score}</text>`;
        s += `</g>`;
      }
    }
    for (let S = 1; S <= 5; S++) s += `<text x="${L - 10}" y="${T + (5 - S) * ch + ch / 2 + 4}" text-anchor="end" font-size="11" fill="${C.muted}">S=${S}</text>`;
    for (let Lk = 1; Lk <= 5; Lk++) s += `<text x="${L + (Lk - 1) * cw + cw / 2}" y="${T + 5 * ch + 16}" text-anchor="middle" font-size="11" fill="${C.muted}">L=${Lk}</text>`;
    s += `<text x="14" y="${T + 2.5 * ch}" text-anchor="middle" font-size="11" fill="${C.muted}" transform="rotate(-90 14 ${T + 2.5 * ch})">后果严重性 S</text>`;
    s += `<text x="${L + 2.5 * cw}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${C.muted}">发生可能性 L（R = L × S）</text>`;
    return s + '</svg>';
  }

  // ---------- 环形图 ----------
  function donut(items, opts) {
    opts = opts || {};
    const size = opts.size || 200, r = size * 0.34, r2 = size * 0.56, cx = size / 2, cy = size / 2;
    const total = items.reduce((s, i) => s + Math.max(0, i.value), 0) || 1;
    let a0 = -Math.PI / 2;
    let s = `<svg viewBox="0 0 ${size} ${size}" class="chart" style="max-width:${size}px;margin:0 auto">`;
    const P = (rr, a) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    items.forEach(it => {
      const frac = Math.max(0, it.value) / total;
      const a1 = a0 + frac * Math.PI * 2;
      if (frac >= 0.9999) {
        s += `<circle cx="${cx}" cy="${cy}" r="${(r + r2) / 2}" fill="none" stroke="${it.color}" stroke-width="${r2 - r}"><title>${esc(it.label)}：${nf(it.value, 1)}</title></circle>`;
      } else if (frac > 0.0005) {
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p1 = P(r2, a0), p2 = P(r2, a1), p3 = P(r, a1), p4 = P(r, a0);
        s += `<path d="M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} A${r2} ${r2} 0 ${large} 1 ${p2[0].toFixed(1)} ${p2[1].toFixed(1)} L${p3[0].toFixed(1)} ${p3[1].toFixed(1)} A${r} ${r} 0 ${large} 0 ${p4[0].toFixed(1)} ${p4[1].toFixed(1)} Z" fill="${it.color}" stroke="#fff" stroke-width="1.5"><title>${esc(it.label)}：${nf(it.value, 1)}（${(frac * 100).toFixed(1)}%）</title></path>`;
      }
      a0 = a1;
    });
    if (opts.center) {
      s += `<text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="${opts.centerSize || 21}" font-weight="800" fill="${C.text}">${esc(opts.center.title)}</text>`;
      s += `<text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="10" fill="${C.muted}">${esc(opts.center.sub || '')}</text>`;
    }
    return s + '</svg>';
  }

  // ---------- 泄漏扩散曲线（双对数） ----------
  function dispChart(disp) {
    const W = 740, H = 350, L = 62, R = 92, T = 22, B = 50;
    const xMax = disp.xMax || 5000;
    const pts = disp.pts;
    const logx = v => Math.log10(v), logy = v => Math.log10(v);
    const lx0 = logx(10), lx1 = logx(xMax);
    const maxC = Math.max(pts[0].c, 10);
    const ly0 = 0, ly1 = Math.ceil(logy(maxC * 1.8));
    const X = v => L + (logx(v) - lx0) / (lx1 - lx0) * (W - L - R);
    const Y = v => T + (1 - (logy(Math.max(v, Math.pow(10, ly0))) - ly0) / (ly1 - ly0)) * (H - T - B);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="泄漏扩散浓度曲线">`;
    [10, 30, 100, 300, 1000, 3000].filter(v => v <= xMax).forEach(v => {
      s += `<line x1="${X(v).toFixed(1)}" y1="${T}" x2="${X(v).toFixed(1)}" y2="${H - B}" stroke="${C.grid}"/>`;
      s += `<text x="${X(v).toFixed(1)}" y="${H - B + 16}" text-anchor="middle" font-size="10.5" fill="${C.muted}">${nf(v, 0)}</text>`;
    });
    for (let p = ly0; p <= ly1; p++) {
      const y = Y(Math.pow(10, p));
      s += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="${C.grid}"/>`;
      s += `<text x="${L - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${C.muted}">${p === 0 ? '1' : '10' + '⁰¹²³⁴⁵'[p]}</text>`;
    }
    s += `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${C.axis}"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${C.axis}"/>`;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p.c).toFixed(1)).join('');
    s += `<path d="${d}L${X(pts[pts.length - 1].x).toFixed(1)},${H - B}L${X(pts[0].x).toFixed(1)},${H - B}Z" fill="${C.accent}" opacity=".10"/>`;
    s += `<path d="${d}" fill="none" stroke="${C.accent}" stroke-width="2.6" stroke-linejoin="round"/>`;
    const ths = [
      { y: 45700, label: '爆炸下限 LEL 45,700 mg/m³', color: C.red },
      { y: 380, label: 'IDLH 380 mg/m³（≈100 ppm）', color: '#b84a1e' },
      { y: 3, label: 'PC-TWA 3 mg/m³', color: C.amber }
    ];
    ths.forEach(t => {
      if (t.y > Math.pow(10, ly1) || t.y < 1) {
        s += `<text x="${W - R + 6}" y="${T + 12 + ths.indexOf(t) * 26}" font-size="9.5" fill="${t.color}" opacity=".8">${esc(t.label.split(' ')[0])} 超出坐标范围</text>`;
        return;
      }
      const y = Y(t.y);
      s += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="${t.color}" stroke-width="1.2" stroke-dasharray="5 4" opacity=".85"/>`;
      s += `<text x="${W - R + 6}" y="${(y + 3.5).toFixed(1)}" font-size="9.5" font-weight="600" fill="${t.color}">${esc(t.label)}</text>`;
    });
    if (disp.distIdlh != null && disp.distIdlh > 0 && 380 <= Math.pow(10, ly1)) {
      const x = X(disp.distIdlh), y = Y(380);
      s += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${H - B}" stroke="#b84a1e" stroke-width="1" stroke-dasharray="2 3"/>`;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#b84a1e" stroke="#fff" stroke-width="1.4"/>`;
      s += `<text x="${(x + 6).toFixed(1)}" y="${(H - B - 6).toFixed(1)}" font-size="10.5" font-weight="700" fill="#b84a1e">IDLH 距离 ${disp.distIdlh >= 1000 ? nf(disp.distIdlh / 1000, 2) + ' km' : nf(disp.distIdlh, 0) + ' m'}</text>`;
    }
    if (disp.distTwa != null && disp.distTwa > 0 && 3 <= Math.pow(10, ly1)) {
      const x = X(disp.distTwa), y = Y(3);
      s += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${H - B}" stroke="${C.amber}" stroke-width="1" stroke-dasharray="2 3"/>`;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${C.amber}" stroke="#fff" stroke-width="1.4"/>`;
      s += `<text x="${(x - 6).toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="end" font-size="10.5" font-weight="700" fill="#9a6500">3 mg/m³ 距离 ${nf(disp.distTwa, 0)} m</text>`;
    }
    s += `<text x="${(L + W - R) / 2}" y="${H - 8}" text-anchor="middle" font-size="11.5" fill="${C.muted}">下风向距离 x（m，对数坐标）</text>`;
    s += `<text x="15" y="${(T + H - B) / 2}" text-anchor="middle" font-size="11.5" fill="${C.muted}" transform="rotate(-90 15 ${(T + H - B) / 2})">地面轴线浓度（mg/m³，对数坐标）</text>`;
    return s + '</svg>';
  }

  // ---------- 迷你趋势线 ----------
  function spark(hist, opts) {
    opts = opts || {};
    const W = 132, H = 34, n = Math.max(hist.length, 2);
    const lo = opts.min != null ? opts.min : Math.min.apply(null, hist.concat([0]));
    const hi = opts.max != null ? opts.max : Math.max.apply(null, hist.concat([1]));
    const span = (hi - lo) || 1;
    const X = i => 4 + i / (n - 1) * (W - 8);
    const Y = v => H - 4 - (Math.max(lo, Math.min(hi, v)) - lo) / span * (H - 8);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="spark" aria-hidden="true">`;
    (opts.bands || []).forEach(b => {
      const y = Y(b.y);
      s += `<line x1="2" y1="${y.toFixed(1)}" x2="${W - 2}" y2="${y.toFixed(1)}" stroke="${b.color || C.red}" stroke-width="1" stroke-dasharray="3 3" opacity=".55"/>`;
    });
    if (hist.length >= 2) {
      const d = hist.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join('');
      s += `<path d="${d}" fill="none" stroke="${opts.color || C.accent}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`;
      s += `<circle cx="${X(hist.length - 1).toFixed(1)}" cy="${Y(hist[hist.length - 1]).toFixed(1)}" r="2.6" fill="${opts.color || C.accent}"/>`;
    }
    return s + '</svg>';
  }

  return { radar, pareto, hbar, lineChart, tornado, riskMatrix, riskBand, BAND_META, donut, dispChart, spark, PALETTE, LEVEL_COLORS, C, nf, esc };
})();
