/* 工程图纸模块：带控制点工艺流程图（PFD）、设备布置示意图、厂区总平面布置示意图
   三张 A3 横版图纸均以 1680 × 1188 的用户单位绘制（1 单位 = 0.25 mm，420 mm × 297 mm），
   全部图形为纯 SVG 图元（无 <defs>/<marker>/ID），三图嵌入同一页面或合并打印时互不冲突。 */
window.ADRAW = (function () {
  'use strict';
  const A = window.AUI;
  const esc = A.esc, f = A.f;

  const FONT = "'Microsoft YaHei','PingFang SC','Noto Sans SC','Segoe UI',Arial,sans-serif";
  const INK = '#16211f', INK2 = '#3b4d4a', MUT = '#66787a';
  const C = { proc: '#1c2b29', gas: '#0f6f9c', steam: '#c05a17', ww: '#0e7c66', waste: '#7a5aa8' };
  const SHEETS = {
    pfd: { no: 'AN-PFD-01', title: '带控制点的工艺流程图（PFD）', scale: '无（示意）', stage: '概念设计 · 工艺', file: 'AN-PFD-01_带控制点工艺流程图' },
    equip: { no: 'AN-LAY-01', title: '设备布置示意图（平面 + 立面）', scale: '约 1:300（A3 原幅）', stage: '概念设计 · 布置', file: 'AN-LAY-01_设备布置示意图' },
    site: { no: 'AN-SIT-01', title: '厂区总平面布置示意图', scale: '1:2 000（A3 原幅）', stage: '概念设计 · 总图', file: 'AN-SIT-01_厂区总平面布置示意图' }
  };
  const ORDER = ['pfd', 'equip'];
  const ALL = ['pfd', 'equip', 'site'];
  const SHORT = {
    pfd: ['带控制点工艺流程图', 'PFD · 12 个控制点 + 12 股物流'],
    equip: ['设备布置示意图', '平面 + 立面 · 含设备一览表'],
    site: ['厂区总平面示意图', '总图 1:2 000 · 含建构筑物表']
  };

  // ======================= SVG 基础图元 =======================
  function attrs(o) {
    let s = '';
    for (const k in o) { const v = o[k]; if (v !== undefined && v !== null && v !== '' && v !== false) s += ' ' + k + '="' + esc(v) + '"'; }
    return s;
  }
  function T(x, y, txt, o) {
    o = o || {};
    const a = { x: x, y: y, 'text-anchor': o.anchor || 'start', 'font-size': o.size || 11, 'font-weight': o.weight || 400, fill: o.fill || INK };
    if (o.ls) a['letter-spacing'] = o.ls;
    if (o.rot) a.transform = 'rotate(' + o.rot + ' ' + x + ' ' + y + ')';
    if (o.halo) { a.stroke = '#ffffff'; a['stroke-width'] = 4.2; a['paint-order'] = 'stroke'; a['stroke-linejoin'] = 'round'; }
    if (o.op != null) a.opacity = o.op;
    return '<text' + attrs(a) + '>' + esc(txt) + '</text>';
  }
  function ln(x1, y1, x2, y2, o, w, dash) {
    if (typeof o === 'string') o = { c: o, w: w, dash: dash };
    o = o || {};
    const a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: o.c || INK, 'stroke-width': o.w || 1.2 };
    if (o.dash) a['stroke-dasharray'] = o.dash;
    if (o.op != null) a.opacity = o.op;
    return '<line' + attrs(a) + '/>';
  }
  function rect(x, y, w, h, o) {
    o = o || {};
    const a = { x: x, y: y, width: w, height: h, fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.sw || 1 };
    if (o.rx) a.rx = o.rx;
    if (o.dash) a['stroke-dasharray'] = o.dash;
    if (o.op != null) a.opacity = o.op;
    if (o.fillOp != null) a['fill-opacity'] = o.fillOp;
    return '<rect' + attrs(a) + '/>';
  }
  function cir(cx, cy, r, o) {
    o = o || {};
    const a = { cx: cx, cy: cy, r: r, fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.sw || 1 };
    if (o.dash) a['stroke-dasharray'] = o.dash;
    if (o.op != null) a.opacity = o.op;
    return '<circle' + attrs(a) + '/>';
  }
  function ell(cx, cy, rx, ry, fill, sw) {
    return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + (fill || 'none') + '" stroke="' + INK + '" stroke-width="' + (sw || 2.2) + '"/>';
  }
  function P(d, color, w, dash) {
    return '<path d="' + d + '" fill="none" stroke="' + (color || INK) + '" stroke-width="' + (w || 2) + '" stroke-linejoin="round" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
  }
  function ahA(x, y, ang, c, s) {
    s = s || 9;
    const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const bx = x - s * ca, by = y - s * sa, hw = s * 0.38;
    return '<polygon points="' + [x, y, bx - sa * hw, by + ca * hw, bx + sa * hw, by - ca * hw].map(v => (+v.toFixed(2))).join(' ') + '" fill="' + (c || INK) + '"/>';
  }
  function ah(x, y, dir, c, s) {
    const m = { r: 0, d: 90, l: 180, u: 270 };
    return ahA(x, y, m[dir] != null ? m[dir] : 0, c, s);
  }

  // ======================= P&ID 符号 =======================
  function valve(x, y, vert, flip) {
    let s = '';
    if (!vert) {
      s += '<polygon points="' + (x - 9) + ',' + (y - 6) + ' ' + (x - 9) + ',' + (y + 6) + ' ' + (x + 9) + ',' + y + '" fill="#fff" stroke="' + INK + '" stroke-width="1.5"/>';
      s += '<polygon points="' + (x + 9) + ',' + (y - 6) + ' ' + (x + 9) + ',' + (y + 6) + ' ' + (x - 9) + ',' + y + '" fill="#fff" stroke="' + INK + '" stroke-width="1.5"/>';
      const d = flip ? 1 : -1, dy = y + d * 15;
      s += ln(x, y, x, dy, { c: INK, w: 1.4 });
      s += '<path d="M' + (x - 8) + ',' + dy + ' A 8,7.5 0 0 ' + (flip ? 0 : 1) + ' ' + (x + 8) + ',' + dy + ' Z" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/>';
    } else {
      s += '<polygon points="' + (x - 6) + ',' + (y - 9) + ' ' + (x + 6) + ',' + (y - 9) + ' ' + x + ',' + (y + 9) + '" fill="#fff" stroke="' + INK + '" stroke-width="1.5"/>';
      s += '<polygon points="' + (x - 6) + ',' + (y + 9) + ' ' + (x + 6) + ',' + (y + 9) + ' ' + x + ',' + (y - 9) + '" fill="#fff" stroke="' + INK + '" stroke-width="1.5"/>';
      s += ln(x, y, x + 15, y, { c: INK, w: 1.4 });
      s += '<path d="M' + (x + 15) + ',' + (y - 8) + ' A 8,7.5 0 0 1 ' + (x + 15) + ',' + (y + 8) + ' Z" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/>';
    }
    return s;
  }
  function bubble(x, y, tag, r) {
    r = r || 18;
    let s = '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff" stroke="' + INK + '" stroke-width="' + (r < 14 ? 1.4 : 1.6) + '"/>';
    const m = String(tag).match(/^([A-Z]+)[-\s]+(\d+.*)$/);
    if (m) {
      s += ln(x - r, y, x + r, y, { c: INK, w: r < 14 ? 1 : 1.2 });
      s += '<text x="' + x + '" y="' + (+(y - r * 0.16).toFixed(2)) + '" text-anchor="middle" font-size="' + (+(r * 0.56).toFixed(2)) + '" font-weight="700" fill="' + INK + '">' + esc(m[1]) + '</text>';
      s += '<text x="' + x + '" y="' + (+(y + r * 0.62).toFixed(2)) + '" text-anchor="middle" font-size="' + (+(r * 0.58).toFixed(2)) + '" font-weight="700" fill="' + INK + '">' + esc(m[2]) + '</text>';
    } else {
      s += '<text x="' + x + '" y="' + (+(y + r * 0.26).toFixed(2)) + '" text-anchor="middle" font-size="' + (+(r * 0.64).toFixed(2)) + '" font-weight="700" fill="' + INK + '">' + esc(tag) + '</text>';
    }
    return s;
  }
  function pump(x, y, dir, r) {
    r = r || 14;
    const k = r * 0.62;
    const rot = { r: 0, d: 90, l: 180, u: 270 }[dir || 'r'] || 0;
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')">' +
      '<circle r="' + r + '" fill="#fff" stroke="' + INK + '" stroke-width="1.9"/>' +
      '<polygon points="' + (+k.toFixed(2)) + ',0 ' + (+(-0.55 * k).toFixed(2)) + ',' + (+(0.72 * k).toFixed(2)) + ' ' + (+(-0.55 * k).toFixed(2)) + ',' + (+(-0.72 * k).toFixed(2)) + '" fill="#fff" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/>' +
      '</g>';
  }
  function exch(x, y, r) {
    r = r || 30;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#f0ecfb" stroke="' + INK + '" stroke-width="' + Math.max(1.6, +(r * 0.073).toFixed(2)) + '"/>' +
      '<path d="M' + (x - 0.56 * r) + ',' + (y + 0.30 * r) + ' C ' + (x - 0.26 * r) + ',' + (y - 0.62 * r) + ' ' + (x + 0.02 * r) + ',' + (y + 0.62 * r) + ' ' + (x + 0.56 * r) + ',' + (y - 0.30 * r) + '" fill="none" stroke="' + INK + '" stroke-width="' + Math.max(1.4, +(r * 0.062).toFixed(2)) + '" stroke-linecap="round"/>';
  }
  function column(cx, top, w, h, fill, o) {
    o = o || {};
    const rx = Math.min(o.rx || 14, w / 2), ry = o.domeRy || 6;
    let s = rect(cx - w / 2, top + ry, w, h - ry, { rx: rx, fill: fill, stroke: INK, sw: 2.2 });
    s += ell(cx, top + ry, w / 2, ry, o.dome || fill, 2.2);
    if (o.trays) {
      const step = o.step || 17, gap = o.gap || [];
      const y0 = o.trayFrom != null ? o.trayFrom : top + 16;
      for (let yy = y0; yy <= top + h - 14; yy += step) {
        if (yy >= gap[0] && yy <= gap[1]) continue;
        s += ln(cx - w / 2 + 5, yy, cx + w / 2 - 5, yy, { c: '#8aa5a0', w: 1.2 });
      }
    }
    return s;
  }
  function plate(cx, cy, w, h, lines) {
    let s = rect(cx - w / 2, cy - h / 2, w, h, { rx: 5, fill: '#fff', fillOp: 0.94 });
    const n = lines.length;
    lines.forEach((l, i) => {
      const size = l[1], wt = l[2] || 400, fill = l[3] || INK;
      const ty = cy - h / 2 + h * (i + 0.5) / n + size * 0.35;
      s += T(cx, +ty.toFixed(2), l[0], { anchor: 'middle', size: size, weight: wt, fill: fill });
    });
    return s;
  }
  function drum(x, y, w, h, fill) {
    return rect(x, y, w, h, { rx: h / 2, fill: fill, stroke: INK, sw: 2.2 });
  }

  // ======================= 文本工具 =======================
  function charU(ch) {
    if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/.test(ch)) return 1;
    if (ch === ' ') return 0.32;
    if (/[A-Z]/.test(ch)) return 0.66;
    return 0.55;
  }
  function wrapUnits(text, maxU) {
    const out = []; let line = '', w = 0;
    const noStart = /[，。；、）】》」』”％%,.;:!?！？：]/;
    for (const ch of String(text)) {
      const cw = charU(ch);
      if (w + cw > maxU && line && !noStart.test(ch)) { out.push(line); line = ''; w = 0; }
      line += ch; w += cw;
    }
    if (line) out.push(line);
    return out;
  }
  function notesBlock(x, y, w, font, lh, paras) {
    let s = '', cy = y + font;
    const maxU = (w - font * 1.45) / font;
    paras.forEach((p, i) => {
      const lines = wrapUnits((i + 1) + '. ' + p, maxU);
      lines.forEach((t, j) => {
        s += T(j === 0 ? x : +(x + font * 1.45).toFixed(2), +cy.toFixed(2), t, { size: font, fill: INK2 });
        cy += lh;
      });
    });
    return s;
  }
  function todayStr() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function mono(t) { return '<b class="mono">' + esc(t) + '</b>'; }
  function tblCard(title, sub, heads, rows, note) {
    return '<div class="card"><div class="card-h"><div><h3>' + esc(title) + '</h3><div class="sub">' + esc(sub) + '</div></div></div>' +
      '<div class="table-wrap"><table class="tbl compact"><thead><tr>' + heads.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>' + (note ? '<div class="dwg-hint">' + note + '</div>' : '') + '</div>';
  }

  // ======================= 图框 + 标题栏 =======================
  function titleBlock(m, meta) {
    let s = '';
    s += rect(1098, 972, 534, 168, { fill: '#fbfdfc', stroke: INK, sw: 2.2 });
    s += ln(1098, 1006, 1632, 1006, { w: 1.4 });
    s += ln(1098, 1068, 1632, 1068, { w: 1.4 });
    s += ln(1098, 1102, 1632, 1102, { w: 1.4 });
    // 第一行：项目名称
    s += rect(1098, 972, 74, 34, { fill: '#edf3f1', stroke: INK, sw: 1.2 });
    s += T(1135, 993.5, '项目名称', { anchor: 'middle', size: 11.5, weight: 700 });
    s += T(1184, 994, f(m.p.capacity, 0) + ' 万 t/a 苯胺清洁生产装置（硝基苯催化加氢法）', { size: 12.6, weight: 700 });
    // 第二行：图名
    s += rect(1098, 1006, 74, 62, { fill: '#edf3f1', stroke: INK, sw: 1.2 });
    s += T(1135, 1041.5, '图　名', { anchor: 'middle', size: 12, weight: 700 });
    s += T(1402, 1046, meta.title, { anchor: 'middle', size: 22.5, weight: 800 });
    // 第三行：图号 / 比例 / 版次
    s += rect(1098, 1068, 74, 34, { fill: '#edf3f1', stroke: INK, sw: 1.2 });
    s += T(1135, 1089.5, '图　号', { anchor: 'middle', size: 11.2, weight: 700 });
    s += ln(1280, 1068, 1280, 1102, { w: 1.2 });
    s += T(1226, 1085, meta.no, { anchor: 'middle', size: 14.5, weight: 800, fill: '#0b5e4c' });
    s += rect(1280, 1068, 54, 34, { fill: '#edf3f1', stroke: INK, sw: 1.2 });
    s += T(1307, 1089.5, '比　例', { anchor: 'middle', size: 11.2, weight: 700 });
    s += ln(1334, 1068, 1334, 1102, { w: 1.2 });
    s += T(1388, 1089, meta.scale, { anchor: 'middle', size: 10.2 });
    s += ln(1442, 1068, 1442, 1102, { w: 1.2 });
    s += rect(1442, 1068, 54, 34, { fill: '#edf3f1', stroke: INK, sw: 1.2 });
    s += T(1469, 1089.5, '版　次', { anchor: 'middle', size: 11.2, weight: 700 });
    s += ln(1496, 1068, 1496, 1102, { w: 1.2 });
    s += T(1564, 1089, 'Rev A', { anchor: 'middle', size: 11.5, weight: 700 });
    // 第四行：设计阶段 / 日期
    s += rect(1098, 1102, 74, 38, { fill: '#edf3f1', stroke: INK, sw: 1.2 });
    s += T(1135, 1125.5, '设计阶段', { anchor: 'middle', size: 10.6, weight: 700 });
    s += T(1184, 1125, meta.stage, { size: 11.6, weight: 600 });
    s += ln(1382, 1102, 1382, 1140, { w: 1.2 });
    s += rect(1382, 1102, 54, 38, { fill: '#edf3f1', stroke: INK, sw: 1.2 });
    s += T(1409, 1125.5, '日　期', { anchor: 'middle', size: 10.6, weight: 700 });
    s += T(1438, 1125, todayStr(), { size: 11.4 });
    return s;
  }
  function frame(m, meta, bandLeft) {
    let s = rect(0, 0, 1680, 1188, { fill: '#ffffff' });
    s += rect(16, 16, 1648, 1156, { stroke: INK, sw: 1.4 });
    s += rect(48, 48, 1584, 1092, { stroke: INK, sw: 3 });
    const cellW = 198, cellH = 273;
    for (let i = 0; i <= 8; i++) {
      const x = 48 + cellW * i;
      s += ln(x, 16, x, 48, { w: 1 });
      s += ln(x, 1140, x, 1172, { w: 1 });
      if (i < 8) {
        s += T(x + cellW / 2, 37.5, i + 1, { anchor: 'middle', size: 12, weight: 700, fill: INK2 });
        s += T(x + cellW / 2, 1162.5, i + 1, { anchor: 'middle', size: 12, weight: 700, fill: INK2 });
      }
    }
    const rl = ['A', 'B', 'C', 'D'];
    for (let j = 0; j <= 4; j++) {
      const y = 48 + cellH * j;
      s += ln(16, y, 48, y, { w: 1 });
      s += ln(1632, y, 1664, y, { w: 1 });
      if (j < 4) {
        s += T(32, y + 140.2, rl[j], { anchor: 'middle', size: 12, weight: 700, fill: INK2 });
        s += T(1648, y + 140.2, rl[j], { anchor: 'middle', size: 12, weight: 700, fill: INK2 });
      }
    }
    s += rect(48, 972, 1584, 168, { fill: '#fbfdfc' });
    s += ln(48, 972, 1632, 972, { w: 2.2 });
    s += ln(384, 972, 384, 1140, { w: 1.2 });
    s += bandLeft;
    s += titleBlock(m, meta);
    return s;
  }
  function svgOpen(meta, standalone) {
    const ff = ' font-family="' + FONT + '"';
    if (standalone) return '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 1680 1188"' + ff + '>';
    return '<svg class="dwg-svg" viewBox="0 0 1680 1188" role="img" aria-label="' + esc(meta.title + ' ' + meta.no) + '"' + ff + '>';
  }
  function sheetSvg(kind, m, standalone) {
    const k = SHEETS[kind] ? kind : 'pfd', meta = SHEETS[k];
    const band = k === 'equip' ? bandEquip(m) : k === 'site' ? bandSite(m) : bandPfd(m);
    const body = k === 'equip' ? bodyEquip(m) : k === 'site' ? bodySite(m) : bodyPfd(m);
    return svgOpen(meta, standalone) + frame(m, meta, band) + body + '</svg>';
  }

    // ======================= 图纸 1：带控制点工艺流程图（PFD） =======================
  function bodyPfd(m) {
    const p = m.p, h2 = m.h2, u = m.utilities, ww = m.ww, gas = m.gas;
    const nbKg = m.mb.inputs[0].kgT;
    const tarKg = m.mb.outputs.reduce((s, o) => s + (/重组分|未回收硝基苯|原料带入杂质/.test(o.name) ? o.kgT : 0), 0);
    const wwFlow = ww.annualM3 / m.hours;
    let s = '';

    // ---------- 管线（先画，设备覆盖端点） ----------
    s += P('M60,156 H472 V176', C.gas);
    s += P('M250,300 V156', C.proc);
    s += P('M650,192 V156 H472', C.gas);
    s += P('M628,130 V156', C.gas);
    s += ah(318, 156, 'r', C.gas, 8) + ah(540, 156, 'l', C.gas, 8) + ah(472, 174, 'd', C.proc, 8);
    s += cir(250, 156, 2.8, { fill: C.proc }) + cir(472, 156, 2.8, { fill: C.proc }) + cir(628, 156, 2.8, { fill: C.gas });
    s += P('M860,223 H708', C.gas) + ah(713, 223, 'l', C.gas, 8);
    s += P('M962,195 V94 H780', C.waste, 2, '7 4') + ah(784, 94, 'l', C.waste, 8);
    s += P('M560,94 H236', C.waste, 2, '7 4') + ah(232, 94, 'l', C.waste, 8);
    s += P('M122,440 V468', C.proc);
    s += P('M136,482 H250 V364', C.proc) + ah(218, 482, 'r', C.proc, 8) + ah(250, 362, 'u', C.proc, 8);
    s += P('M472,470 V512 H530', C.proc) + ah(525, 512, 'r', C.proc, 8);
    s += P('M664,512 H696', C.proc) + ah(692, 512, 'r', C.proc, 8);
    s += P('M756,512 H810', C.proc) + ah(806, 512, 'r', C.proc, 8);
    s += P('M562,470 V436', C.steam, 1.8, '6 4') + ah(562, 432, 'u', C.steam, 7);
    s += P('M922,480 V251', C.gas) + ah(922, 256, 'u', C.gas, 8);
    s += P('M990,530 H1014 V430 H1036', C.proc) + ah(1032, 430, 'r', C.proc, 8);
    s += P('M854,586 V700', C.ww) + ah(854, 664, 'd', C.ww, 7);
    s += P('M854,700 H1030 V724', C.ww) + ah(952, 700, 'r', C.ww, 7) + ah(1030, 721, 'd', C.ww, 8);
    s += cir(854, 700, 2.8, { fill: C.ww }) + cir(1030, 700, 2.8, { fill: C.ww });
    s += P('M1272,194 V388 A 12,12 0 0 1 1272,412 V700 H1030', C.ww) + ah(1132, 700, 'l', C.ww, 7);
    s += P('M1070,200 V170 H1098', C.proc) + ah(1098, 170, 'r', C.proc, 7);
    s += P('M1160,170 H1186', C.proc) + ah(1186, 170, 'r', C.proc, 7);
    s += P('M1240,194 V232', C.proc) + ah(1240, 229, 'd', C.proc, 7);
    s += P('M1226,246 H1106', C.proc) + ah(1107, 246, 'l', C.proc, 8);
    s += P('M1070,540 V638', C.proc) + ah(1070, 633, 'd', C.proc, 8) + cir(1070, 604, 2.8, { fill: C.proc });
    s += P('M1070,604 H1010', C.proc) + ah(1006, 604, 'l', C.proc, 8);
    s += P('M982,580 V520 H1036', C.proc) + ah(1033, 520, 'r', C.proc, 8);
    s += P('M982,656 V634', C.steam, 1.8, '6 4') + ah(982, 630, 'u', C.steam, 7);
    s += P('M1084,650 H1150 V400 H1306', C.proc) + ah(1104, 650, 'r', C.proc, 8) + ah(1150, 566, 'u', C.proc, 8) + ah(1302, 400, 'r', C.proc, 8);
    s += P('M1340,216 V176 H1408', C.proc) + ah(1406, 176, 'r', C.proc, 8);
    s += P('M1468,176 H1484', C.proc) + ah(1486, 176, 'r', C.proc, 8);
    s += P('M1566,198 V232', C.proc) + ah(1566, 229, 'd', C.proc, 7);
    s += P('M1552,246 H1378', C.proc) + ah(1376, 246, 'l', C.proc, 8) + cir(1510, 246, 2.8, { fill: C.proc });
    s += P('M1510,246 V284', C.proc) + ah(1510, 281, 'd', C.proc, 8);
    s += P('M1510,336 V372', C.proc) + ah(1510, 370, 'd', C.proc, 8);
    s += P('M1514,500 V534', C.proc) + ah(1514, 531, 'd', C.proc, 8);
    s += P('M1514,562 V616', C.proc) + ah(1514, 616, 'd', C.proc, 8);
    s += P('M1340,566 V712', C.waste) + ah(1340, 708, 'd', C.waste, 8) + cir(1340, 612, 2.8, { fill: C.waste });
    s += P('M1340,612 H1386', C.proc) + ah(1386, 612, 'r', C.proc, 8);
    s += P('M1410,588 V540 H1374', C.proc) + ah(1377, 540, 'l', C.proc, 8);
    s += P('M1410,664 V638', C.steam, 1.8, '6 4') + ah(1410, 637, 'u', C.steam, 7);
    s += P('M1212,146 V92 H1298', C.waste, 2, '7 4') + ah(1298, 92, 'r', C.waste, 8);
    s += P('M1539,152 V128', C.waste, 2, '7 4') + ah(1539, 126, 'u', C.waste, 7);
    s += P('M1560,90 H1584', C.waste) + ah(1588, 90, 'r', C.waste, 6);
    s += P('M1084,870 H1146', C.ww) + ah(1150, 870, 'r', C.ww, 8);

    // ---------- 设备 ----------
    s += rect(560, 58, 220, 72, { rx: 10, fill: '#f0ecfb', stroke: C.waste, sw: 1.8 });
    s += T(576, 80, 'X-302 弛放气 H₂ 回收', { size: 12, weight: 700, fill: '#4a3a86' });
    s += T(576, 98, 'PSA / 膜分离 · ' + f(h2.purgeNm3T, 1) + ' Nm³/t', { size: 9.6, fill: INK2 });
    s += T(576, 115, '回收 H₂ ' + f(h2.recoveredNm3T, 1) + ' Nm³/t → 循环氢', { size: 9.6, fill: INK2 });

    s += rect(592, 192, 116, 62, { rx: 8, fill: '#f1ecfa', stroke: INK, sw: 1.8 });
    s += T(650, 213, 'C-101', { anchor: 'middle', size: 12.5, weight: 800 });
    s += T(650, 231, '循环氢压缩机', { anchor: 'middle', size: 10.4, fill: INK2 });
    s += T(650, 246, '循环回路', { anchor: 'middle', size: 9.4, fill: MUT });

    s += drum(860, 195, 130, 56, '#e8f5f1');
    s += T(925, 217, 'V-102', { anchor: 'middle', size: 12.5, weight: 800 });
    s += T(925, 234, '循环氢缓冲罐', { anchor: 'middle', size: 10.2, fill: INK2 });

    s += rect(1300, 54, 260, 70, { rx: 10, fill: '#f0ecfb', stroke: C.waste, sw: 1.8 });
    s += T(1430, 76, 'X-303 尾气治理', { anchor: 'middle', size: 12.4, weight: 700, fill: '#4a3a86' });
    s += T(1430, 94, '两级冷凝 + 活性炭吸附', { anchor: 'middle', size: 10.4, fill: INK2 });
    s += T(1430, 111, '苯胺 ' + f(gas.voc.anAfterAds, 1) + ' · NMHC ' + f(gas.voc.nmhcOutlet, 1) + ' mg/m³', { anchor: 'middle', size: 9.6, fill: INK2 });
    s += '<polygon points="1590,124 1595,68 1605,68 1610,124" fill="#e9edec" stroke="' + INK + '" stroke-width="1.6"/>';
    s += ln(1595, 79, 1605, 79, { c: C.steam, w: 2 }) + ln(1595, 86, 1605, 86, { c: C.steam, w: 2 });
    s += P('M1600,62 q -5,-6 0,-11 q 5,-5 0,-11', '#9fb0ad', 2);
    s += T(1600, 139, '排气筒', { anchor: 'middle', size: 9.6, fill: MUT });

    s += rect(70, 296, 104, 144, { rx: 12, fill: '#eff5fa', stroke: INK, sw: 2.2 });
    s += ell(122, 296, 52, 6, '#e1ebf6', 2.2);
    s += ln(76, 336, 168, 336, { c: '#6f9cc4', dash: '5 4' });
    s += plate(122, 372, 92, 62, [['T-101', 13.5, 800], ['硝基苯储罐', 10.8], ['2 000 m³', 10.2, 400, MUT]]);

    s += exch(250, 330, 30);

    s += column(472, 176, 68, 294, '#fdf3dc', { rx: 16, dome: '#f9e7c4', domeRy: 6 });
    s += rect(441, 198, 62, 30, { rx: 4, fill: '#f1d094', stroke: INK, sw: 1.2, op: 0.85 });
    s += rect(441, 240, 62, 30, { rx: 4, fill: '#f1d094', stroke: INK, sw: 1.2, op: 0.85 });
    s += plate(472, 322, 60, 50, [['R-101', 13.5, 800], ['氢化反应器', 10.6]]);
    s += T(472, 420, 'Cu-SiO₂ 催化剂', { anchor: 'middle', size: 10, fill: INK2 });

    s += rect(530, 470, 134, 86, { rx: 8, fill: '#f0ecfb', stroke: INK, sw: 2.2 });
    s += T(597, 490, 'E-102', { anchor: 'middle', size: 13, weight: 800 });
    s += T(597, 506, '余热锅炉 WHB', { anchor: 'middle', size: 10.4, fill: INK2 });
    s += T(597, 522, '副产蒸汽 ' + f(u.steamGen, 2) + ' t/t', { anchor: 'middle', size: 10.2, fill: INK2 });
    s += T(597, 538, '回收 ' + f(u.qSteamGen, 1) + ' GJ/t · η ' + f(u.whbEff * 100, 0) + '%', { anchor: 'middle', size: 9.4, fill: MUT });

    s += exch(726, 512, 30);

    s += drum(810, 480, 180, 68, '#e8f5f1');
    s += '<path d="M836,548 V576 a 10,10 0 0 0 10,10 h16 a 10,10 0 0 0 10,-10 V548 Z" fill="#e8f5f1" stroke="' + INK + '" stroke-width="2.2"/>';
    s += T(908, 508, 'V-101', { anchor: 'middle', size: 12.5, weight: 800 });
    s += T(908, 525, '气液分离器', { anchor: 'middle', size: 10.4, fill: INK2 });

    s += column(1070, 200, 68, 340, '#eaf5f1', { rx: 14, dome: '#dcefe8', trays: true, trayFrom: 214, step: 17, gap: [262, 334] });
    s += plate(1070, 296, 58, 54, [['T-201', 13.5, 800], ['脱水塔', 10.8], ['共沸脱水', 9.6, 400, MUT]]);
    s += exch(1130, 170, 30);
    s += drum(1190, 146, 100, 48, '#e8f5f1');
    s += T(1240, 166, 'V-201', { anchor: 'middle', size: 12.5, weight: 800 });
    s += T(1240, 183, '回流罐 / 分相', { anchor: 'middle', size: 10, fill: INK2 });
    s += pump(1240, 246, 'l', 14);
    s += exch(982, 604, 24);
    s += pump(1070, 650, 'r', 14);

    s += column(1340, 216, 68, 350, '#eaf5f1', { rx: 14, dome: '#dcefe8', trays: true, trayFrom: 230, step: 17, gap: [276, 344] });
    s += plate(1340, 310, 58, 54, [['T-202', 13.5, 800], ['精馏塔', 10.8], ['常压精馏', 9.6, 400, MUT]]);
    s += exch(1438, 176, 30);
    s += drum(1486, 152, 106, 46, '#e8f5f1');
    s += T(1534, 171, 'V-202', { anchor: 'middle', size: 12.5, weight: 800 });
    s += T(1534, 187, '回流罐', { anchor: 'middle', size: 10, fill: INK2 });
    s += pump(1566, 246, 'l', 14);
    s += exch(1410, 612, 24);
    s += exch(1510, 310, 26);

    s += rect(1436, 378, 156, 122, { rx: 12, fill: '#eff5fa', stroke: INK, sw: 2.2 });
    s += ell(1514, 378, 78, 6, '#e1ebf6', 2.2);
    s += ln(1442, 400, 1586, 400, { c: '#6f9cc4', dash: '5 4' });
    s += plate(1514, 444, 100, 62, [['T-102', 13.5, 800], ['苯胺储罐', 10.8], ['1 500 m³', 10.2, 400, MUT]]);
    s += pump(1514, 548, 'd', 14);
    s += pump(122, 482, 'r', 14);

    // ---------- 控制阀 + 仪表气泡 ----------
    s += valve(200, 156, false, false) + bubble(200, 100, 'FIC-102') + ln(200, 118, 200, 133);
    s += valve(962, 132, true) + bubble(1014, 132, 'PIC-101') + ln(996, 132, 977, 132);
    s += bubble(122, 236, 'LIC-103') + ln(122, 254, 122, 291);
    s += bubble(552, 213, 'TIC-101') + ln(534, 213, 506, 213);
    s += bubble(552, 255, 'TI-102') + ln(534, 255, 506, 255);
    s += valve(1160, 246, false, true) + bubble(1160, 296, 'FIC-201') + ln(1160, 278, 1160, 268);
    s += bubble(1124, 580, 'LIC-201') + ln(1116, 564, 1104, 538);
    s += valve(1408, 246, false, true) + bubble(1408, 292, 'FIC-202') + ln(1408, 274, 1408, 268);
    s += bubble(1250, 332, 'TIC-202') + ln(1268, 332, 1304, 332);
    s += bubble(1250, 378, 'PIC-202') + ln(1268, 378, 1304, 378);
    s += bubble(1458, 338, 'LIC-104') + ln(1458, 356, 1458, 373);
    s += bubble(1112, 806, 'AI-301') + ln(1094, 806, 1084, 806);

    // ---------- 物流文字标注 ----------
    s += T(60, 132, '新鲜氢气（来自界区）', { size: 12, weight: 700, fill: C.gas });
    s += T(60, 176, f(h2.freshNm3T, 1) + ' Nm³/t · ' + f(h2.freshKgT, 1) + ' kg/t', { size: 10.2, fill: INK2 });
    s += T(352, 146, '混合进料（NB + H₂ + 循环氢）', { anchor: 'middle', size: 10, fill: INK2 });
    s += T(618, 145, '回收 H₂', { anchor: 'end', size: 10.2, fill: C.waste });
    s += T(784, 213, '循环氢', { anchor: 'middle', size: 10.2, fill: INK2 });
    s += T(880, 82, '弛放气', { anchor: 'middle', size: 10.4, fill: C.waste });
    s += T(360, 84, '尾气 → 燃料气管网（' + f(gas.purge.offgasMJt, 1) + ' MJ/t）', { anchor: 'middle', size: 10.2, fill: C.waste });
    s += T(196, 468, '硝基苯 ' + f(nbKg, 1) + ' kg/t', { anchor: 'middle', size: 10.2, fill: INK2 });
    s += T(122, 512, 'P-101', { anchor: 'middle', size: 11, weight: 700 });
    s += T(122, 526, '进料泵', { anchor: 'middle', size: 10, fill: INK2 });
    s += T(288, 322, 'E-101', { size: 12, weight: 700 });
    s += T(288, 338, '进料预热器', { size: 10.2, fill: INK2 });
    s += T(570, 430, '副产蒸汽 ' + f(u.steamGen, 2) + ' t/t → 精馏 / 回收用汽', { size: 10.4, fill: C.steam });
    s += T(500, 496, '反应产物', { anchor: 'middle', size: 10.2, fill: INK2 });
    s += T(726, 560, 'E-103', { anchor: 'middle', size: 12.2, weight: 700 });
    s += T(726, 574, '冷凝器', { anchor: 'middle', size: 10.2, fill: INK2 });
    s += T(862, 648, '分离水相', { size: 10, fill: C.ww });
    s += T(1008, 470, '油相', { anchor: 'end', size: 10.2, fill: INK2 });
    s += T(1284, 280, '水相', { size: 10, fill: C.ww });
    s += T(1176, 685, '工艺废水（含苯胺、氨氮）', { anchor: 'middle', size: 10.4, fill: C.ww });
    s += T(1126, 236, '回流', { anchor: 'middle', size: 10, fill: INK2 });
    s += T(1476, 236, '回流', { anchor: 'middle', size: 10, fill: INK2 });
    s += T(1160, 415, '塔釜液', { size: 10, fill: INK2 });
    s += T(1130, 131, 'E-202 冷凝器', { anchor: 'middle', size: 11.6, weight: 700 });
    s += T(952, 600, 'E-201', { anchor: 'end', size: 12, weight: 700 });
    s += T(952, 615, '再沸器', { anchor: 'end', size: 10.2, fill: INK2 });
    s += T(970, 652, '蒸汽', { anchor: 'end', size: 10, fill: C.steam });
    s += T(1050, 643, 'P-202', { anchor: 'end', size: 11, weight: 700 });
    s += T(1050, 657, '塔釜液泵', { anchor: 'end', size: 10, fill: INK2 });
    s += T(1438, 139, 'E-204 冷凝器', { anchor: 'middle', size: 11.6, weight: 700 });
    s += T(1440, 607, 'E-203', { size: 12, weight: 700 });
    s += T(1440, 622, '再沸器', { size: 10.2, fill: INK2 });
    s += T(1418, 658, '蒸汽', { size: 10, fill: C.steam });
    s += T(1566, 272, 'P-203', { anchor: 'middle', size: 11, weight: 700 });
    s += T(1566, 287, '回流泵', { anchor: 'middle', size: 10, fill: INK2 });
    s += T(1546, 307, 'E-205', { size: 11.6, weight: 700 });
    s += T(1546, 321, '产品冷却器', { size: 10.2, fill: INK2 });
    s += T(1352, 716, '塔釜焦油 / 重组分 → 危废 HW11（约 ' + f(tarKg, 1) + ' kg/t）', { size: 10.2, fill: C.waste });
    s += T(1496, 543, 'P-102', { anchor: 'end', size: 11, weight: 700 });
    s += T(1496, 557, '产品泵', { anchor: 'end', size: 10, fill: INK2 });
    s += T(1514, 636, '苯胺产品 → 装车外售', { anchor: 'middle', size: 11, weight: 700 });
    s += T(1516, 652, '1 000 kg/t（纯度 ≥ 99.5%）', { anchor: 'middle', size: 10, fill: INK2 });
    s += T(1096, 890, '达标出水 → 回用 / 排放', { size: 10.2, fill: C.ww });
    s += T(1112, 836, '在线监测', { anchor: 'middle', size: 9.2, fill: MUT });

    // ---------- X-301 废水处理站 ----------
    s += rect(70, 724, 1014, 222, { rx: 14, fill: '#f7fbfa', stroke: INK, sw: 2 });
    s += T(88, 748, 'X-301 废水处理站', { size: 14.5, weight: 800 });
    s += T(1072, 748, '处理规模 ' + f(wwFlow, 1) + ' m³/h · ' + f(ww.annualM3 / 1e4, 1) + ' 万 m³/a · 运行成本 ' + f(ww.costPerM3, 2) + ' 元/m³', { anchor: 'end', size: 10.2, fill: INK2 });
    s += ln(84, 758, 1070, 758, { c: '#c8dbd6', w: 1.2 });
    const STG_NAMES = ['调节 + 气浮', '微电解 + Fenton', '水解酸化 + UASB', 'A/O 生化', '深度氧化 + 过滤', '达标排放 / 回用'];
    const STG_DESC = [
      ['均质均量 · 隔油', '去除浮油与 SS'],
      ['·OH 开环断链', 'B/C 0.28→0.42'],
      ['产沼气 ' + f(ww.ch4Nm3h, 1) + ' Nm³/h', '有机氮氨化'],
      ['硝化 + 反硝化', '脱氮除碳'],
      ['臭氧 / Fenton 抛光', '保障稳定达标']
    ];
    for (let i = 0; i < 6; i++) {
      const x0 = 84 + 165 * i, w = 152, y0 = 766, h = 166, isOut = i === 5;
      const st = i < 5 ? ww.stages[i] : null;
      const cx = x0 + 76;
      s += rect(x0, y0, w, h, { rx: 9, fill: isOut ? '#eaf7f2' : '#ffffff', stroke: isOut ? '#5fae97' : '#b8cfc9', sw: 1.4 });
      s += '<path d="M' + (x0 + 9) + ',' + y0 + ' h134 a8,8 0 0 1 8,8 v23 h-150 v-23 a8,8 0 0 1 8,-8 z" fill="' + (isOut ? '#d3ede3' : '#e9f4f1') + '"/>';
      s += cir(x0 + 18, 782.5, 8.5, { fill: isOut ? '#0f6a5a' : '#2c8fb8' });
      s += T(x0 + 18, 786.2, String(i + 1), { anchor: 'middle', size: 10.4, weight: 800, fill: '#fff' });
      s += T(x0 + 31, 786.8, STG_NAMES[i], { size: 10.4, weight: 700 });
      if (!isOut) {
        s += T(cx, 817, 'COD ' + f(st.codIn, 0) + ' → ' + f(st.codOut, 0), { anchor: 'middle', size: 10.4, weight: 700 });
        s += T(cx, 833, '苯胺 ' + f(st.anIn, 1) + ' → ' + f(st.anOut, 1), { anchor: 'middle', size: 10, fill: INK2 });
        s += T(cx, 849, 'COD 去除率 ' + f(st.codRemoval, 0) + '%', { anchor: 'middle', size: 10, fill: INK2 });
        s += T(cx, 865, '苯胺去除率 ' + f(st.anRemoval, 0) + '%', { anchor: 'middle', size: 10, fill: '#0b6e57' });
        s += ln(x0 + 12, 877, x0 + 140, 877, { c: '#d5e3df', w: 1, dash: '3 3' });
        s += T(cx, 895, STG_DESC[i][0], { anchor: 'middle', size: 9.4, fill: MUT });
        s += T(cx, 911, STG_DESC[i][1], { anchor: 'middle', size: 9.4, fill: MUT });
      } else {
        s += T(cx, 815, 'COD ' + f(ww.effluent.cod, 1) + ' · 苯胺 ' + f(ww.effluent.an, 2), { anchor: 'middle', size: 9.8, weight: 700 });
        s += T(cx, 830, '氨氮 ' + f(ww.effluent.nh3n, 1) + ' · 总氮 ' + f(ww.effluent.tn, 1), { anchor: 'middle', size: 9.4, fill: INK2 });
        s += T(cx, 845, '（mg/L）', { anchor: 'middle', size: 8.8, fill: MUT });
        s += T(cx, 861, '回用率 ' + f(u.reusePct, 0) + '% · 外排 ' + f(u.dischargeTt, 2) + ' t/t', { anchor: 'middle', size: 9.2, fill: '#0b6e57' });
        s += ln(x0 + 12, 877, x0 + 140, 877, { c: '#bfe0d4', w: 1, dash: '3 3' });
        s += T(cx, 895, 'GB 31571 直接排放', { anchor: 'middle', size: 9.2, fill: MUT });
        s += T(cx, 911, ww.allPass ? '全部指标达标' : '存在超标项需复核', { anchor: 'middle', size: 9.6, weight: 700, fill: ww.allPass ? '#0b6e57' : '#b52f2f' });
      }
      if (i < 5) s += ln(x0 + 152.5, 849, x0 + 158, 849, { c: '#0f6a5a', w: 2 }) + ah(x0 + 164.5, 849, 'r', '#0f6a5a', 7);
    }

    // ---------- 物流编号（带圈数字） ----------
    function sn(x, y, n) {
      return cir(x, y, 8.5, { fill: '#fff', stroke: INK, sw: 1.1 }) + T(x, y + 3.5, String(n), { anchor: 'middle', size: 10.4, weight: 800, fill: INK });
    }
    s += sn(108, 156, 1) + sn(180, 482, 2) + sn(448, 156, 3) + sn(494, 512, 4);
    s += sn(928, 94, 5) + sn(520, 94, 6) + sn(1272, 312, 7) + sn(1514, 356, 8);
    s += sn(1104, 700, 9) + sn(1102, 870, 10) + sn(1571, 90, 11) + sn(562, 452, 12);
    return s;
  }

  function bandPfd(m) {
    let s = '';
    s += T(60, 993, '图　例', { size: 13, weight: 800 });
    const ly = [1024, 1048, 1072, 1096];
    const lg = [
      [C.proc, null, '工艺物料流'],
      [C.gas, null, '氢气 / 弛放气'],
      [C.steam, '6 4', '蒸汽（副产 / 外购）'],
      [C.ww, null, '工艺废水 / 净化水']
    ];
    lg.forEach((g, i) => {
      s += ln(58, ly[i], 98, ly[i], { c: g[0], w: 2.2, dash: g[1] || '' }) + ah(104, ly[i], 'r', g[0], 7);
      s += T(114, ly[i] + 4, g[2], { size: 10.8, fill: INK2 });
    });
    const cx = 236;
    s += valve(cx, ly[0], false, false) + T(266, ly[0] + 4, '控制阀（FV / PV）', { size: 10.8, fill: INK2 });
    s += bubble(cx, ly[1], 'TI', 12) + T(266, ly[1] + 4, '仪表 / 控制点', { size: 10.8, fill: INK2 });
    s += pump(cx, ly[2], 'r', 11) + T(266, ly[2] + 4, '泵', { size: 10.8, fill: INK2 });
    s += exch(cx, ly[3], 12) + T(266, ly[3] + 4, '换热设备', { size: 10.8, fill: INK2 });

    s += T(396, 993, '设计说明', { size: 13, weight: 800 });
    s += notesBlock(396, 1014, 694, 11.1, 18.2, [
      '本图为概念设计阶段带控制点工艺流程图（PFD），以 1 t 苯胺为基准，物流数据随参数实时刷新。',
      '硝基苯经 P-101 加压、E-101 预热后与新鲜氢、循环氢混合进入 R-101（Cu-SiO₂ 催化剂）。',
      '反应热由 E-102 余热锅炉回收副产蒸汽；V-101 分离油相进 T-201 共沸脱水，水相送 X-301。',
      'V-102 弛放气经 X-302 回收 H₂ 后尾气送燃料气管网；V-201 / V-202 冷凝尾气经 X-303 达标排放。',
      'T-202 塔顶采出苯胺（≥99.5%），塔釜焦油按危废 HW11 处置；X-301 五段处理出水执行 GB 31571。',
      '控制基于 DCS + SIS：TIC-101 / PIC-101 设超温超压联锁；位号执行 ISA-5.1，带圈数字为物流编号。'
    ]);
    return s;
  }

  function tablesPfd(m) {
    const p = m.p, h2 = m.h2, u = m.utilities, ww = m.ww, gas = m.gas;
    const nbKg = m.mb.inputs[0].kgT;
    const wwFlow = ww.annualM3 / m.hours;
    const wwT = m.wwStreams ? m.wwStreams.totalWWTt : wwFlow / m.tph;
    const t1 = tblCard('控制点一览（ISA-5.1 位号）', 'DCS 常规控制 + SIS 安全联锁；设定值随当前方案参数刷新', ['位号', '测量 / 控制变量', '执行机构', '控制 / 联锁说明'], [
      [mono('FIC-102'), '新鲜氢气流量', '调节阀 FV-102', '按 H₂/NB = ' + f(p.h2NbRatio, 1) + ' 控制补氢量；氢气中断联锁停止进料并泄压'],
      [mono('TIC-101'), 'R-101 床层温度', 'E-102 副产蒸汽旁路 / 进料预热', '设定 ' + f(p.temp, 1) + ' ℃；超温（≥ ' + f(p.temp + 15, 0) + ' ℃）联锁切断 H₂ 并紧急泄放'],
      [mono('TI-102'), 'R-101 床层温度（多点）', '无（指示 / 报警）', '沿床层设 3 点测温，任一点偏差 > 8 ℃ 报警'],
      [mono('PIC-101'), '循环氢系统压力', '弛放阀 PV-101', '设定 ' + f(p.pressure, 2) + ' MPa；超压自动泄放至燃料气管网 / 火炬'],
      [mono('LIC-103'), 'T-101 硝基苯储罐液位', '进料泵 P-101', '低低液位停泵保护；高高液位报警并切断进料'],
      [mono('FIC-201'), 'T-201 回流量', '调节阀 FV-201', '按回流比控制，保证塔顶共沸脱水效果'],
      [mono('LIC-201'), 'T-201 塔釜液位', '塔釜液泵 P-202', '低低液位停泵，维持塔釜液位稳定、防止抽空'],
      [mono('TIC-202'), 'T-202 塔釜温度', '再沸器 E-203 蒸汽量', '按塔釜温度调节蒸汽量，保证苯胺纯度 ≥ 99.5%'],
      [mono('PIC-202'), 'T-202 塔顶压力', '冷凝器 E-204 负荷 / 放空', '常压精馏微正压运行；超压报警并加大冷凝负荷'],
      [mono('FIC-202'), 'T-202 回流量', '调节阀 FV-202', '按回流比控制，兼顾产品纯度与再沸器能耗'],
      [mono('LIC-104'), 'T-102 苯胺储罐液位', '产品泵 P-102', '高高液位报警；低低液位停泵'],
      [mono('AI-301'), '排放水 COD / 苯胺 / 氨氮', '在线监测 + 超标回流', '执行 GB 31571；超标自动回流至调节池，不得直接外排']
    ]);
    const R = (no, name, flow, tp, comp) => [mono(no), esc(name), esc(flow), esc(tp), esc(comp)];
    const t2 = tblCard('主要物流数据表', '以 1 t 净苯胺为基准，随当前方案参数实时刷新（带圈数字对应图中物流编号）', ['编号', '物流名称', '流量 / 单耗', '温度 / 压力', '组成 / 说明'], [
      R('①', '新鲜氢气', f(h2.freshNm3T, 1) + ' Nm³/t（' + f(h2.freshKgT, 1) + ' kg/t）', '40 ℃ · ' + f(p.pressure + 0.25, 2) + ' MPa', 'H₂ ≥ ' + f(p.h2Purity, 1) + '%（V），余为 N₂ / CH₄'),
      R('②', '硝基苯进料', f(nbKg, 1) + ' kg/t（' + f(nbKg * m.tph / 1000, 2) + ' t/h）', '70 ℃ · ' + f(p.pressure + 0.4, 2) + ' MPa', '硝基苯 ' + f(p.nbPurity, 1) + '%，含微量杂质与水'),
      R('③', '混合进料', 'H₂/NB = ' + f(p.h2NbRatio, 1) + ' mol/mol', f(p.temp - 25, 0) + ' ℃ · ' + f(p.pressure, 2) + ' MPa', '硝基苯 + 新鲜 H₂ + 循环氢（惰性 ' + f(h2.loopInertPct, 1) + '%）'),
      R('④', '反应产物', '以 1 t 苯胺为基准', f(p.temp, 1) + ' ℃ · ' + f(p.pressure, 2) + ' MPa', '苯胺 + 反应水 + 环己胺 + 焦油 + 未反应 NB'),
      R('⑤', '弛放气（去 X-302）', f(h2.purgeNm3T, 1) + ' Nm³/t（' + f(h2.purgeNm3h, 1) + ' Nm³/h）', '40 ℃ · ' + f(p.pressure, 2) + ' MPa', 'H₂ 为主，含 N₂ / CH₄ 惰性气'),
      R('⑥', '尾气（燃料气管网）', f(gas.purge.offgasNm3T, 1) + ' Nm³/t（' + f(gas.purge.offgasMJt, 1) + ' MJ/t）', '40 ℃ · ≈0.05 MPa', 'H₂ ' + f(gas.purge.offgasH2VolPct, 1) + '%（V）· LHV ' + f(gas.purge.offgasLHV, 1) + ' MJ/Nm³'),
      R('⑦', '分相水（去 X-301）', f(m.wwStreams.procWater, 2) + ' t/t', '40 ℃ · 常压', '含苯胺约 ' + f(p.sepAnConc, 1) + ' g/L，含氨氮 / 有机氮'),
      R('⑧', '苯胺产品', '1 000 kg/t（' + f(m.tph, 1) + ' t/h）', '40 ℃ · 常压', '苯胺 ≥ 99.5%（质量分数），装车外售'),
      R('⑨', '工艺废水（去 X-301）', f(wwT, 2) + ' t/t（' + f(wwFlow, 1) + ' m³/h）', '≈35 ℃ · 常压', 'COD ' + f(ww.inlet.cod, 0) + ' · 苯胺 ' + f(ww.inlet.an, 1) + ' · 氨氮 ' + f(ww.inlet.nh3n, 1) + ' mg/L'),
      R('⑩', '达标出水', f(u.dischargeTt, 2) + ' t/t 外排 + ' + f(u.reuseTt, 2) + ' t/t 回用', '≤ 40 ℃ · 常压', 'COD ' + f(ww.effluent.cod, 1) + ' · 苯胺 ' + f(ww.effluent.an, 2) + ' · 氨氮 ' + f(ww.effluent.nh3n, 1) + ' mg/L · ' + (ww.allPass ? 'GB 31571 达标' : 'GB 31571 超标')),
      R('⑪', '排气筒尾气', f(gas.voc.flowNm3h, 0) + ' Nm³/h（' + f(gas.voc.gasPerTon, 0) + ' Nm³/t）', '≤ 60 ℃ · 常压', '苯胺 ' + f(gas.voc.anAfterAds, 1) + ' · NMHC ' + f(gas.voc.nmhcOutlet, 1) + ' mg/m³'),
      R('⑫', '副产蒸汽', f(u.steamGen, 2) + ' t/t（' + f(u.steamGen * m.tph, 1) + ' t/h）', '0.5 MPa 饱和 · ≈152 ℃', '自用 ' + f(u.steamDemand, 2) + ' t/t，外送 ' + f(u.steamExport, 2) + ' t/t')
    ]);
    return t1 + t2;
  }

    // ======================= 图纸 2：设备布置示意图（平面 + 立面） =======================
  function bodyEquip(m) {
    const p = m.p, u = m.utilities, ww = m.ww;
    let s = '';
    // 平面比例约 1:300：1 m 实物 = 3.33 mm 图纸 = 13.33 用户单位 → K = 40/3 px/m（1680 单位 = 420 mm）
    const K = 40 / 3, X0 = 170, Y0 = 112, r1 = v => +v.toFixed(1);
    const cols = [0, 16, 32, 48, 64, 80, 96].map(v => r1(X0 + v * K));   // 轴网 6 × 16 m
    const rows = [0, 34 / 3, 68 / 3, 34].map(v => r1(Y0 + v * K));       // 轴网 3 × 11.33 m

    // ---------- (a) 平面布置图 ----------
    s += T(170, 60, '(a) 平面布置图（比例 约 1:300，尺寸单位：m）', { size: 14, weight: 800, fill: '#0c4a41' });
    s += ln(170, 76, 1450, 76, { w: 1 });
    cols.forEach(x => {
      s += ln(x - 4, 80, x + 4, 72, { w: 1.2 });
      s += ln(x, 76, x, 112, { c: '#8fa19e', w: 0.9, dash: '4 4' });
    });
    s += rect(772, 65, 76, 15, { fill: '#fff' }) + T(810, 76.5, '96 000', { anchor: 'middle', size: 11.2, weight: 700 });
    s += ln(128, 112, 128, 565.3, { w: 1 });
    rows.forEach(y => {
      s += ln(124, y - 4, 132, y + 4, { w: 1.2 });
      s += ln(128, y, 170, y, { c: '#8fa19e', w: 0.9, dash: '4 4' });
    });
    s += rect(121, 308, 15, 62, { fill: '#fff' }) + T(133, 339, '34 000', { anchor: 'middle', size: 11.2, weight: 700, rot: -90 });

    // 底色、分区、防火堤、消防通道、道路、管廊
    s += rect(170, 112, 1280, 453.3, { fill: '#f3f7f6' });
    s += rect(196.7, 138.7, 413.3, 266.6, { fill: '#eef6f3' });
    s += rect(670, 138.7, 526.7, 266.6, { fill: '#eef3f8' });
    s += rect(1223.3, 145.3, 213.4, 285.4, { fill: '#fdf6ea', stroke: '#a97c25', sw: 2.6 });
    s += ln(1223.3, 274.7, 1436.7, 274.7, { c: '#a97c25', w: 2.2 });
    s += rect(616.7, 112, 46.6, 453.3, { fill: '#e3e8e7' });
    s += rect(170, 480, 1280, 85.3, { fill: '#e3e8e7' });
    s += ln(175, 525.3, 1445, 525.3, { c: '#ffffff', w: 1.6, dash: '14 11' });
    s += rect(210, 425.3, 960, 40, { fill: '#f1ede4', stroke: '#a8946a', sw: 1.4, dash: '6 4' });
    s += T(205, 156, '反应 / 分离区', { size: 10.8, weight: 700, fill: '#2c6e5e' });
    s += T(678, 156, '精馏 / 精制区', { size: 10.8, weight: 700, fill: '#2a5f86' });
    s += T(1330, 424, '罐区（防火堤内 · 氮封）', { anchor: 'middle', size: 10, fill: '#7a5a17' });
    s += T(640, 340, '消防通道', { anchor: 'middle', size: 10, weight: 700, fill: '#5d6b69', rot: -90 });
    s += rect(190, 513, 244, 24, { rx: 6, fill: '#f4f6f5' });
    s += T(312, 529.3, '装置区消防道路（宽 6 m · 兼检修通道）', { anchor: 'middle', size: 10.2, weight: 700, fill: '#41504e' });
    s += T(690, 449.5, '管廊（双层，宽 3 m）', { anchor: 'middle', size: 10, weight: 700, fill: '#6e5a2e' });
    cols.forEach(x => s += ln(x, 112, x, 565.3, { c: '#8fa19e', w: 1, dash: '14 4 2 4' }));
    rows.forEach(y => s += ln(170, y, 1450, y, { c: '#8fa19e', w: 1, dash: '14 4 2 4' }));

    // 设备图例符号
    function eqR(cx, cy, w, h, fill, lines, rx) {
      let g = rect(cx - w / 2, cy - h / 2, w, h, { rx: rx == null ? 5 : rx, fill: fill, stroke: INK, sw: 1.9 });
      const n = lines.length;
      lines.forEach((l, i) => {
        const size = l[1] || 9.2, wt = l[2] || 700;
        g += T(cx, +(cy - h / 2 + h * (i + 0.5) / n + size * 0.34).toFixed(2), l[0], { anchor: 'middle', size: size, weight: wt, fill: l[3] || INK });
      });
      return g;
    }
    function eqC(cx, cy, r, fill, lines) {
      let g = cir(cx, cy, r, { fill: fill, stroke: INK, sw: 1.9 });
      const n = lines.length;
      lines.forEach((l, i) => {
        const size = l[1] || 9.2, wt = l[2] || 700;
        g += T(cx, +(cy - r + 2 * r * (i + 0.5) / n + size * 0.34).toFixed(2), l[0], { anchor: 'middle', size: size, weight: wt, fill: l[3] || INK });
      });
      return g;
    }
    function ep(x, y, tag, fs) {
      fs = fs || 8.6;
      let g = cir(x, y, 10, { fill: '#fff', stroke: INK, sw: 1.7 });
      g += '<polygon points="' + (x + 6) + ',' + y + ' ' + (x - 3.2) + ',' + (y + 5) + ' ' + (x - 3.2) + ',' + (y - 5) + '" fill="' + INK + '"/>';
      g += T(x, y + 22, tag, { anchor: 'middle', size: fs, weight: 700 });
      return g;
    }

    // 设备（按工艺流程自西向东：进料 → 反应 → 脱水 → 精馏 → 储运）
    s += eqC(356.7, 229.3, 24, '#fdf3dc', [['R-101', 9.4], ['φ3.6×14', 7.8, 400]]);
    s += eqR(443.3, 176, 58.7, 34.7, '#f0ecfb', [['E-102', 9.4]]);
    s += eqR(530, 229.3, 50.7, 32, '#f0ecfb', [['E-103', 9.4]]);
    s += eqR(523.3, 309.3, 61.3, 32, '#e8f5f1', [['V-101', 9.4]]);
    s += eqR(450, 369.3, 64, 34.7, '#f1ecfa', [['C-101', 9.4], ['压缩机', 8.4, 400]]);
    s += eqR(270, 285.3, 42.7, 29.3, '#f0ecfb', [['E-101', 9.4]]);
    s += eqC(590, 170.7, 16, '#e8f5f1', [['V-102', 7.6]]);
    s += ep(244.7, 181.3, 'P-101A', 8.2) + ep(295.3, 181.3, 'P-101B', 8.2);
    s += eqC(803.3, 214.7, 21.3, '#eaf5f1', [['T-201', 9.2]]);
    s += eqC(1016.7, 214.7, 25.3, '#eaf5f1', [['T-202', 9.4]]);
    s += eqR(879.3, 157.3, 40, 29.3, '#f0ecfb', [['E-202', 8.8]]);
    s += eqC(943.3, 157.3, 14.7, '#e8f5f1', [['V-201', 8]]);
    s += eqR(1090, 157.3, 42.7, 29.3, '#f0ecfb', [['E-204', 8.8]]);
    s += eqC(1134, 157.3, 14.7, '#e8f5f1', [['V-202', 8]]);
    s += eqR(866, 276, 37.3, 26.7, '#f0ecfb', [['E-201', 8.8]]);
    s += eqR(1096.7, 276, 42.7, 29.3, '#f0ecfb', [['E-203', 8.8]]);
    s += eqR(1110, 338.7, 40, 26.7, '#f0ecfb', [['E-205', 8.8]]);
    s += ep(830, 376, 'P-201') + ep(883.3, 376, 'P-202') + ep(943.3, 376, 'P-203') + ep(1076.7, 376, 'P-102A', 8.2) + ep(1116.7, 376, 'P-102B', 8.2);
    s += eqC(1283.3, 209.3, 40, '#eaf2f9', [['T-101A', 9.4], ['2 000 m³', 8.2, 400]]);
    s += eqC(1376.7, 209.3, 40, '#eaf2f9', [['T-101B', 9.4], ['2 000 m³', 8.2, 400]]);
    s += eqC(1283.3, 338.7, 37.3, '#eaf2f9', [['T-102A', 9.4], ['1 500 m³', 8.2, 400]]);
    s += eqC(1376.7, 338.7, 37.3, '#eaf2f9', [['T-102B', 9.4], ['1 500 m³', 8.2, 400]]);

    // 图框、轴网编号
    s += rect(170, 112, 1280, 453.3, { stroke: INK, sw: 2.6 });
    cols.forEach((x, i) => {
      s += cir(x, 94, 10.5, { fill: '#fff', stroke: INK, sw: 1.4 }) + T(x, 97.8, String(i + 1), { anchor: 'middle', size: 11, weight: 700 });
    });
    ['A', 'B', 'C', 'D'].forEach((c, j) => {
      s += cir(150, rows[j], 10.5, { fill: '#fff', stroke: INK, sw: 1.4 }) + T(150, rows[j] + 3.8, c, { anchor: 'middle', size: 11, weight: 700 });
    });

    // 右侧：指北针 + 图例
    s += cir(1552, 128, 20, { fill: '#fff', stroke: INK, sw: 1.6 });
    s += '<polygon points="1552,112 1545,136 1552,130 1559,136" fill="' + INK + '"/>';
    s += T(1552, 102, 'N', { anchor: 'middle', size: 13, weight: 800 });
    s += T(1552, 168, '平面比例 约 1:300', { anchor: 'middle', size: 10.4, fill: MUT });
    s += rect(1466, 182, 160, 250, { rx: 8, fill: '#fbfdfc', stroke: '#c8d6d3', sw: 1.2 });
    s += T(1482, 204, '图　例', { size: 12, weight: 800 });
    const lr = [228, 256, 284, 312, 340, 368, 396], gx = 1492;
    s += cir(gx, lr[0], 7, { fill: '#eaf5f1', stroke: INK, sw: 1.4 }) + T(1520, lr[0] + 4, '塔器 / 反应器', { size: 10.4, fill: INK2 });
    s += rect(gx - 8, lr[1] - 6, 16, 12, { rx: 3, fill: '#f0ecfb', stroke: INK, sw: 1.4 }) + T(1520, lr[1] + 4, '换热设备', { size: 10.4, fill: INK2 });
    s += cir(gx, lr[2], 7, { fill: '#fff', stroke: INK, sw: 1.4 }) + '<polygon points="' + (gx + 3.4) + ',' + lr[2] + ' ' + (gx - 3) + ',' + (lr[2] + 4.4) + ' ' + (gx - 3) + ',' + (lr[2] - 4.4) + '" fill="' + INK + '"/>' + T(1520, lr[2] + 4, '泵', { size: 10.4, fill: INK2 });
    s += cir(gx, lr[3], 7.5, { fill: '#eaf2f9', stroke: INK, sw: 1.4 }) + T(1520, lr[3] + 4, '储罐', { size: 10.4, fill: INK2 });
    s += rect(gx - 11, lr[4] - 6, 22, 12, { fill: '#fdf6ea', stroke: '#a97c25', sw: 1.6 }) + T(1520, lr[4] + 4, '防火堤', { size: 10.4, fill: INK2 });
    s += rect(gx - 11, lr[5] - 5, 22, 10, { fill: '#f1ede4', stroke: '#a8946a', sw: 1.2, dash: '4 3' }) + T(1520, lr[5] + 4, '管廊', { size: 10.4, fill: INK2 });
    s += rect(gx - 11, lr[6] - 5, 22, 10, { fill: '#e3e8e7' }) + T(1520, lr[6] + 4, '消防道路', { size: 10.4, fill: INK2 });
    s += T(1552, 452, '装置区 96 m × 34 m', { anchor: 'middle', size: 10.4, weight: 700 });
    s += T(1552, 468, '占地约 3 264 m² · 轴网 16 × 11.33 m', { anchor: 'middle', size: 9.4, fill: MUT });

    // ---------- (b) 立面布置示意 ----------
    const GY = 900, EH = 4.3;
    function tall(x, top, w, tag, spec, kind) {
      const bx = x - w / 2;
      let g = rect(bx - 5, GY - 10, w + 10, 10, { rx: 2, fill: '#e7ecea', stroke: '#c6d2cf', sw: 1 });
      g += rect(bx, top + 6, w, GY - top - 6, { rx: 6, fill: kind === 'r' ? '#fdf3dc' : '#eaf5f1', stroke: INK, sw: 2.1 });
      g += ell(x, top + 6, w / 2, 6, kind === 'r' ? '#f9e7c4' : '#dcefe8', 2.1);
      if (kind === 'r') {
        g += rect(bx + 4, top + 15, w - 8, 7, { rx: 2, fill: '#f1d094', stroke: INK, sw: 1 });
        g += rect(bx + 4, top + 26, w - 8, 7, { rx: 2, fill: '#f1d094', stroke: INK, sw: 1 });
      } else {
        for (let yy = top + 20; yy <= 884; yy += 9.5) g += ln(bx + 4, yy, bx + w - 4, yy, { c: '#8aa5a0', w: 1 });
      }
      g += T(x, top - 19, spec, { anchor: 'middle', size: 7.6, fill: INK2 });
      g += T(x, top - 8, tag, { anchor: 'middle', size: 9.8, weight: 700, halo: true });
      return g;
    }
    function hdr(x, cy, w, h, fill, tag) {
      let g = ln(x - w * 0.26, cy + h / 2, x - w * 0.26, GY, { c: '#9fb0ad', w: 1.6 }) + ln(x + w * 0.26, cy + h / 2, x + w * 0.26, GY, { c: '#9fb0ad', w: 1.6 });
      g += rect(x - w / 2, cy - h / 2, w, h, { rx: h / 2, fill: fill, stroke: INK, sw: 1.8 });
      g += T(x, cy - h / 2 - 5.5, tag, { anchor: 'middle', size: 9.2, weight: 700, halo: true });
      return g;
    }
    function epu(x, tag) {
      let g = rect(x - 13, 889, 26, 11, { fill: '#e7ecea', stroke: '#c6d2cf', sw: 1 });
      g += rect(x - 8, 872, 16, 17, { rx: 4, fill: '#fff', stroke: INK, sw: 1.8 });
      g += ln(x - 8, 881, x + 8, 881, { w: 1.1 });
      g += T(x, 864, tag, { anchor: 'middle', size: 8.6, weight: 700, halo: true });
      return g;
    }
    function stank(x, w, top, tag, cap) {
      let g = rect(x - w / 2, top + 5, w, GY - top - 5, { rx: 5, fill: '#eaf2f9', stroke: INK, sw: 2 });
      g += ell(x, top + 5, w / 2, 5, '#dceaf6', 2);
      g += ln(x - w / 2 + 2, top + 16, x + w / 2 - 2, top + 16, { c: '#8fb0cc', w: 1 });
      g += ln(x - w / 2 + 2, top + 28, x + w / 2 - 2, top + 28, { c: '#8fb0cc', w: 1 });
      g += T(x, 893, cap, { anchor: 'middle', size: 7.4, fill: INK2 });
      g += T(x, top - 13, tag, { anchor: 'middle', size: 9.6, weight: 700, halo: true });
      return g;
    }

    s += T(150, 608, '(b) 立面布置示意（不按比例，尺寸单位：m）', { size: 14, weight: 800, fill: '#0c4a41' });
    [10, 20, 30].forEach(v => {
      const y = +(GY - v * EH).toFixed(1);
      s += ln(150, y, 1440, y, { c: '#b9c7c5', w: 1, dash: '4 5' });
      s += T(142, y + 4, '+' + v + '.0', { anchor: 'end', size: 10, fill: MUT });
    });
    s += T(142, 904, '±0.000', { anchor: 'end', size: 10, fill: MUT });
    s += rect(150, GY, 1290, 8, { fill: '#e9edec' });
    s += ln(150, GY, 1440, GY, { w: 2.6 });
    s += rect(1100, 884, 116, 14, { fill: '#f3e6cf', stroke: '#a97c25', sw: 1.6 });
    s += rect(1230, 884, 110, 14, { fill: '#f3e6cf', stroke: '#a97c25', sw: 1.6 });

    s += epu(144, 'P-101A') + epu(174, 'P-101B');
    s += tall(262, 839.8, 26, 'R-101', 'φ3.6×14 m', 'r');
    s += hdr(212, 872, 32, 13, '#f0ecfb', 'E-101');
    s += rect(296, 890, 44, 10, { rx: 2, fill: '#e7ecea', stroke: '#c6d2cf', sw: 1 });
    s += rect(298, 854, 40, 36, { rx: 4, fill: '#f0ecfb', stroke: INK, sw: 1.9 });
    s += T(318, 846, 'E-102', { anchor: 'middle', size: 9.8, weight: 700, halo: true });
    s += T(318, 876, '余热锅炉', { anchor: 'middle', size: 8.2, fill: INK2 });
    s += hdr(372, 857, 32, 13, '#f0ecfb', 'E-103');
    s += rect(393, 890, 50, 10, { rx: 2, fill: '#e7ecea', stroke: '#c6d2cf', sw: 1 });
    s += rect(395, 856, 46, 34, { rx: 2, fill: '#f1ecfa', stroke: INK, sw: 1.9 });
    s += T(418, 872, 'C-101', { anchor: 'middle', size: 9.8, weight: 700 });
    s += T(418, 885, '压缩机', { anchor: 'middle', size: 8.2, fill: INK2 });
    s += hdr(482, 865.7, 46, 17, '#e8f5f1', 'V-101');
    s += hdr(542, 834.5, 40, 15, '#e8f5f1', 'V-102');
    s += tall(604, 805.4, 24, 'T-201', 'φ3.2×22 m', 'v');
    s += hdr(642, 869.9, 30, 13, '#f0ecfb', 'E-201');
    s += epu(676, 'P-201');
    s += hdr(706, 803.2, 32, 13, '#f0ecfb', 'E-202');
    s += hdr(746, 802.7, 38, 14, '#e8f5f1', 'V-201');
    s += epu(790, 'P-202');
    s += epu(830, 'P-203');
    s += tall(876, 779.6, 26, 'T-202', 'φ3.8×28 m', 'v');
    s += hdr(918, 869.9, 30, 13, '#f0ecfb', 'E-203');
    s += hdr(954, 786, 32, 13, '#f0ecfb', 'E-204');
    s += hdr(1000, 789.8, 38, 14, '#e8f5f1', 'V-202');
    s += hdr(1040, 854.8, 32, 13, '#f0ecfb', 'E-205');
    s += epu(1078, 'P-102');
    s += stank(1130, 42, 848.4, 'T-101A', '2 000 m³');
    s += stank(1184, 42, 848.4, 'T-101B', '2 000 m³');
    s += stank(1258, 38, 852.7, 'T-102A', '1 500 m³');
    s += stank(1310, 38, 852.7, 'T-102B', '1 500 m³');
    s += T(150, 946, '注：设备高度按规格估算（不按比例）；基础顶标高 ±0.000，管廊双层标高 +5.0 / +9.0 m，塔器操作平台 +14 ～ +26 m。', { size: 9.6, fill: MUT });
    return s;
  }

  function bandEquip(m) {
    let s = '';
    s += T(60, 993, '图　例', { size: 13, weight: 800 });
    const ly = [1024, 1048, 1072, 1096];
    s += cir(68, ly[0], 8, { fill: '#eaf5f1', stroke: INK, sw: 1.5 }) + T(92, ly[0] + 4, '塔器 / 反应器', { size: 10.8, fill: INK2 });
    s += rect(60, ly[1] - 6, 16, 12, { rx: 3, fill: '#f0ecfb', stroke: INK, sw: 1.5 }) + T(92, ly[1] + 4, '换热设备', { size: 10.8, fill: INK2 });
    s += cir(68, ly[2], 8, { fill: '#fff', stroke: INK, sw: 1.5 }) + '<polygon points="72,' + ly[2] + ' 64.5,' + (ly[2] + 4.8) + ' 64.5,' + (ly[2] - 4.8) + '" fill="' + INK + '"/>' + T(92, ly[2] + 4, '泵', { size: 10.8, fill: INK2 });
    s += cir(68, ly[3], 8, { fill: '#eaf2f9', stroke: INK, sw: 1.5 }) + T(92, ly[3] + 4, '储罐', { size: 10.8, fill: INK2 });
    const cx = 226;
    s += rect(214, ly[0] - 6, 24, 12, { fill: '#fdf6ea', stroke: '#a97c25', sw: 1.6 }) + T(248, ly[0] + 4, '防火堤', { size: 10.8, fill: INK2 });
    s += rect(214, ly[1] - 5, 24, 10, { fill: '#f1ede4', stroke: '#a8946a', sw: 1.2, dash: '4 3' }) + T(248, ly[1] + 4, '管廊', { size: 10.8, fill: INK2 });
    s += rect(214, ly[2] - 5, 24, 10, { fill: '#e3e8e7' }) + T(248, ly[2] + 4, '消防道路 / 通道', { size: 10.8, fill: INK2 });
    s += cir(cx, ly[3], 9, { fill: '#fff', stroke: INK, sw: 1.4 }) + T(cx, ly[3] + 3.5, '2', { anchor: 'middle', size: 10, weight: 700 }) + T(248, ly[3] + 4, '轴网编号', { size: 10.8, fill: INK2 });

    s += T(396, 993, '设计说明', { size: 13, weight: 800 });
    s += notesBlock(396, 1014, 694, 11.1, 18.2, [
      '平面比例约 1:300（A3 原幅），轴网 16 m × 11.33 m，装置区 96 m × 34 m；立面不按比例。',
      '布置原则：按工艺流程自西向东（进料 → 反应 → 脱水 → 精馏 → 储运），功能分区明确、物流短捷。',
      '防火间距按 GB 50160 校核；装置区南侧设 6 m 消防道路，中部 3.5 m 消防通道贯通南北，满足消防车通行。',
      '管廊双层沿装置区南侧敷设（宽 3 m）；罐区设防火堤及隔堤，储罐氮封；泵集中布置于管廊附近。',
      '主要操作平台标高 +14 ～ +26 m（塔器设平台、梯子与护栏）；压缩机 C-101 设独立隔振基础。',
      '本图为概念设计阶段布置示意，设备规格与间距以设备表及后续详细设计为准。'
    ]);
    return s;
  }

  function tablesEquip(m) {
    const p = m.p, u = m.utilities, ww = m.ww, h2 = m.h2, gas = m.gas;
    const nbKg = m.mb.inputs[0].kgT;
    const wwFlow = ww.annualM3 / m.hours;
    const nbFlow = nbKg * m.tph / 1000 / 1.204;
    const prodFlow = m.tph / 1.02;
    const nbDays = 2 * 2000 * 1.204 / (nbKg * m.tph * 24 / 1000);
    const anDays = 2 * 1500 / (m.tph * 24);
    const R = (tag, name, spec, mat, qty, note) => [mono(tag), esc(name), esc(spec), esc(mat), esc(qty), esc(note)];
    const t = tblCard('主要设备一览表', '随当前方案参数刷新；规格为概念设计估算值，设备位号与图中一致', ['位号', '设备名称', '规格 / 主要参数', '材质', '数量', '备注'], [
      R('R-101', '氢化反应器', 'φ3.6 m × 14 m；' + f(p.capacity, 0) + ' 万 t/a；' + f(p.temp, 0) + ' ℃ / ' + f(p.pressure, 2) + ' MPa；Cu-SiO₂ 固定床', '16MnR + 不锈钢衬里', '1 台', 'H₂/NB = ' + f(p.h2NbRatio, 1) + '；多点测温 + 超温联锁'),
      R('E-101', '进料预热器', '热负荷 ' + f(u.qPre, 2) + ' GJ/t；管壳式', '碳钢 / 不锈钢', '1 台', '反应产物预热硝基苯进料'),
      R('E-102', '余热锅炉（WHB）', '副产蒸汽 ' + f(u.steamGen, 2) + ' t/t（' + f(u.steamGen * m.tph, 1) + ' t/h）；回收 ' + f(u.qSteamGen, 1) + ' GJ/t；η ' + f(u.whbEff * 100, 0) + '%', '碳钢（锅炉钢）', '1 台', '反应热回收，产 0.5 MPa 蒸汽'),
      R('E-103', '反应产物冷凝器', '冷凝负荷 ' + f(u.qCoolRxn, 2) + ' GJ/t；管壳式', '碳钢', '1 台', '冷凝反应水与有机物'),
      R('V-101', '气液分离器', '卧式，油 / 水 / 气三相分离', '16MnR', '1 台', '水相去 X-301，油相去 T-201'),
      R('V-102', '循环氢缓冲罐', '立式，' + f(p.pressure, 2) + ' MPa；弛放率 ' + f(p.purgeFrac, 1) + '%', '16MnR', '1 台', 'PIC-101 压力控制 + 弛放'),
      R('C-101', '循环氢压缩机', '电耗 ' + f(u.elec.recycle, 1) + ' kWh/t；往复式 / 离心式', '碳钢', '1 台', '循环氢增压，独立隔振基础'),
      R('T-101A/B', '硝基苯储罐', '2 × 2 000 m³ 内浮顶罐，氮封；' + f(nbDays, 1) + ' d 储量', '碳钢 + 防腐', '2 台', '防火堤 + 氮封 + 液位联锁'),
      R('P-101A/B', '硝基苯进料泵', f(nbFlow, 1) + ' m³/h，H = 80 m；一开一备', '不锈钢', '2 台', '变频调节，LIC-103 液位控制'),
      R('T-201', '共沸脱水塔', 'φ3.2 m × 22 m；板式塔（浮阀 / 筛板）', '不锈钢', '1 台', '塔顶共沸脱水，塔釜油相去 T-202'),
      R('E-201', '脱水塔再沸器', '管壳式；塔釜蒸汽加热', '碳钢', '1 台', '副产蒸汽自给'),
      R('E-202', '脱水塔冷凝器', '塔顶全凝；管壳式，循环水冷却', '碳钢', '1 台', '冷凝液进 V-201 分相'),
      R('V-201', '回流罐（分相）', '卧式，油 / 水两相分离', '碳钢', '1 台', '油相回流，水相去 X-301'),
      R('P-201', '回流泵', '离心泵，变频调节', '不锈钢', '1 台', 'T-201 回流'),
      R('P-202', '塔釜液泵', f(nbFlow, 1) + ' m³/h，H = 50 m', '不锈钢', '1 台', 'T-201 塔釜液送 T-202'),
      R('T-202', '精馏塔', 'φ3.8 m × 28 m；板式塔，常压精馏', '不锈钢', '1 台', '塔顶苯胺 ≥ 99.5%'),
      R('E-203', '精馏塔再沸器', '管壳式；TIC-202 控温', '碳钢', '1 台', '蒸汽加热'),
      R('E-204', '精馏塔冷凝器', '塔顶全凝；管壳式，循环水冷却', '碳钢', '1 台', '冷凝液进 V-202'),
      R('V-202', '回流罐', '卧式，常压', '碳钢', '1 台', '回流 + 采出产品'),
      R('P-203', '回流泵', '离心泵，变频调节', '不锈钢', '1 台', 'T-202 回流'),
      R('E-205', '苯胺产品冷却器', '产品冷却至 ≤ 40 ℃；管壳式', '不锈钢', '1 台', '产品去 T-102'),
      R('T-102A/B', '苯胺储罐', '2 × 1 500 m³ 内浮顶罐，氮封保温；' + f(anDays, 1) + ' d 储量', '碳钢 + 防腐', '2 台', '产品储运，装车外售'),
      R('P-102A/B', '苯胺产品泵', f(prodFlow, 1) + ' m³/h，H = 50 m；一开一备', '不锈钢', '2 台', '产品外送 / 装车'),
      R('X-301', '废水处理站', '处理规模 ' + f(wwFlow, 1) + ' m³/h（' + f(ww.annualM3 / 1e4, 1) + ' 万 m³/a）；五段处理', '混凝土 + 衬里', '1 座', '出水 COD ' + f(ww.effluent.cod, 1) + ' mg/L，' + (ww.allPass ? '全部达标' : '存在超标') + '；回用率 ' + f(u.reusePct, 0) + '%'),
      R('X-302', '弛放气 H₂ 回收装置', '处理弛放气 ' + f(h2.purgeNm3h, 1) + ' Nm³/h；回收率 ' + f(p.h2PurgeRecovery, 0) + '%，回收 H₂ ' + f(h2.recoveredNm3T, 1) + ' Nm³/t', '组合件', '1 套', 'PSA / 膜分离'),
      R('X-303', '尾气治理设施', '风量 ' + f(gas.voc.flowNm3h, 0) + ' Nm³/h；两级冷凝 + 活性炭吸附', '组合件', '1 套', '苯胺 ' + f(gas.voc.anAfterAds, 1) + ' · NMHC ' + f(gas.voc.nmhcOutlet, 1) + ' mg/m³ 达标排放'),
      R('排气筒', '尾气排放筒', 'H = 25 m；设在线监测（CEMS）', '碳钢（防腐）', '1 座', '执行 GB 31571 与 GB 37822')
    ]);
    return t;
  }

  // ======================= 图纸三：厂区总平面布置示意图 =======================
  const ZP = {
    prod: ['#dff1ea', '#12866b'], tank: ['#fdf1dc', '#c98a2b'], load: ['#e8f1fb', '#5b8fc7'],
    util: ['#ece9f8', '#7a68c9'], ww: ['#dff0f4', '#2c8fb8'], admin: ['#eef1f7', '#4a6fb5'],
    haz: ['#fdeceb', '#c0564f'], res: ['#f2f1f5', '#8a8f9c'], green: ['#e3f1e0', '#8fc48a']
  };
  const ROAD = '#e2e6e5';

  function bodySite(m) {
    const p = m.p, u = m.utilities, ww = m.ww;
    const circM3h = u.circM3t * m.tph, wwFlow = ww.annualM3 / m.hours;
    const zone = (x, y, w, h, key, sw) => rect(x, y, w, h, { rx: 3, fill: ZP[key][0], stroke: ZP[key][1], sw: sw || 1.5 });
    const name = (x, y, t, size, fill, anchor, weight) => T(x, y, t, { anchor: anchor || 'middle', size: size, weight: weight || 700, fill: fill || INK });
    let s = '';

    // ---------- 厂区边界与尺寸标注 ----------
    s += rect(170, 78, 1200, 680, { fill: '#f7f9f8', stroke: INK, sw: 2.8 });
    s += ln(170, 78, 170, 56, { w: 1, dash: '4 3', op: .6 }) + ln(770, 78, 770, 56, { w: 1, dash: '4 3', op: .6 }) + ln(1370, 78, 1370, 56, { w: 1, dash: '4 3', op: .6 });
    s += ln(170, 60, 1370, 60, { w: 1.1 }) + ln(170, 55, 170, 65, { w: 1.6 }) + ln(770, 55, 770, 65, { w: 1.6 }) + ln(1370, 55, 1370, 65, { w: 1.6 });
    s += rect(742, 43, 56, 15, { fill: '#fff' }) + T(770, 54, '600 m', { anchor: 'middle', size: 10.8, weight: 700 });
    s += ln(170, 78, 146, 78, { w: 1, dash: '4 3', op: .6 }) + ln(170, 418, 146, 418, { w: 1, dash: '4 3', op: .6 }) + ln(170, 758, 146, 758, { w: 1, dash: '4 3', op: .6 });
    s += ln(128, 78, 128, 758, { w: 1.1 }) + ln(123, 78, 133, 78, { w: 1.6 }) + ln(123, 418, 133, 418, { w: 1.6 }) + ln(123, 758, 133, 758, { w: 1.6 });
    s += rect(108, 219, 14, 62, { rx: 2, fill: '#fff' }) + T(121, 250, '340 m', { anchor: 'middle', size: 10.8, weight: 700, rot: -90 });

    // ---------- 环形消防道路 ----------
    [[194, 104, 1152, 14], [194, 718, 1152, 14], [194, 104, 14, 628], [1332, 104, 14, 628], [194, 466, 1152, 14], [646, 104, 14, 362]].forEach(r => { s += rect(r[0], r[1], r[2], r[3], { fill: ROAD }); });
    const cl = { c: '#ffffff', w: 1.3, dash: '9 7' };
    s += ln(200, 111, 1340, 111, cl) + ln(200, 725, 1340, 725, cl) + ln(201, 111, 201, 725, cl) + ln(1339, 111, 1339, 725, cl) + ln(201, 473, 1339, 473, cl) + ln(653, 111, 653, 473, cl);
    s += T(770, 133, '环形消防道路（宽 7 m）', { anchor: 'middle', size: 8.8, fill: '#4c5a58' });

    // ---------- 出入口 ----------
    s += rect(166, 384, 28, 24, { fill: ROAD }) + rect(166, 380.5, 7, 4.5, { fill: INK }) + rect(166, 407, 7, 4.5, { fill: INK });
    s += T(118, 392, '物流出入口', { anchor: 'end', size: 11, weight: 700 }) + T(118, 406, '（西侧）', { anchor: 'end', size: 9.2, fill: INK2 });
    s += rect(1230, 646, 16, 112, { fill: '#e9edec' }) + rect(1226, 752, 24, 7, { fill: '#e9edec' }) + rect(1224, 750, 3.5, 10, { fill: INK }) + rect(1248.5, 750, 3.5, 10, { fill: INK });
    s += T(1238, 778, '人流出入口（东南）', { anchor: 'middle', size: 10.6, weight: 700 });
    s += rect(1194, 737, 28, 17, { rx: 2, fill: ZP.admin[0], stroke: ZP.admin[1], sw: 1.2 }) + T(1208, 748.6, '门卫', { anchor: 'middle', size: 8.2, weight: 700 });

    // ---------- 西北区：罐区 / 装卸区 ----------
    s += zone(234, 138, 168, 176, 'tank');
    s += name(318, 160, '硝基苯罐区', 11.2) + name(318, 175, '2×2 000 m³ · 氮封', 9.2, INK2, 'middle', 400);
    s += cir(274, 246, 16, { fill: '#fff7ec', stroke: ZP.tank[1], sw: 1.6 }) + cir(346, 246, 16, { fill: '#fff7ec', stroke: ZP.tank[1], sw: 1.6 });
    s += name(274, 243.5, 'T-101A', 7.8) + name(274, 254.5, '2 000 m³', 7, INK2, 'middle', 400) + name(346, 243.5, 'T-101B', 7.8) + name(346, 254.5, '2 000 m³', 7, INK2, 'middle', 400);
    s += zone(418, 138, 168, 176, 'tank');
    s += name(502, 160, '苯胺罐区', 11.2) + name(502, 175, '2×1 500 m³ · 氮封保温', 9.2, INK2, 'middle', 400);
    s += cir(458, 246, 15.2, { fill: '#fff7ec', stroke: ZP.tank[1], sw: 1.6 }) + cir(530, 246, 15.2, { fill: '#fff7ec', stroke: ZP.tank[1], sw: 1.6 });
    s += name(458, 243.5, 'T-102A', 7.6) + name(458, 254, '1 500 m³', 6.8, INK2, 'middle', 400) + name(530, 243.5, 'T-102B', 7.6) + name(530, 254, '1 500 m³', 6.8, INK2, 'middle', 400);
    s += zone(234, 326, 352, 112, 'load') + T(244, 346, '装卸区', { size: 11.2, weight: 700 });
    s += T(244, 362, '苯胺 / 硝基苯装车台（鹤管 4 套）', { size: 9, fill: INK2 }) + T(244, 377, '地磅 60 t · 槽车等候位', { size: 9, fill: INK2 });
    for (let i = 0; i < 4; i++) {
      const bx = 244 + 84 * i;
      s += rect(bx, 388, 80, 20, { rx: 3, fill: '#fff', stroke: ZP.load[1], sw: 1.2, dash: '5 3' }) + name(bx + 40, 401.5, '鹤管 ' + (i + 1), 8.8, INK2, 'middle', 400);
    }

    // ---------- 北中部：生产装置区 / 预留地 / 中控 / 危废 / 火炬 ----------
    s += zone(694, 166, 380, 192, 'prod', 1.8);
    s += T(704, 188, '生产装置区', { size: 12.2, weight: 700 }) + T(704, 203, f(p.capacity, 0) + ' 万 t/a · 硝基苯催化加氢（详见图 AN-LAY-01）', { size: 9, fill: INK2 });
    s += cir(738, 262, 17, { fill: '#fdf3dc', stroke: '#c99a2b', sw: 1.6 }) + name(738, 264.8, 'R-101', 7.6);
    s += cir(800, 250, 13, { fill: '#eaf5f1', stroke: '#2c8fb8', sw: 1.5 }) + name(800, 252.6, 'T-201', 6.6);
    s += cir(843, 254, 15, { fill: '#eaf5f1', stroke: '#2c8fb8', sw: 1.5 }) + name(843, 256.8, 'T-202', 7);
    s += rect(752, 290, 36, 12, { rx: 4, fill: '#f0ecfb', stroke: '#7a68c9', sw: 1.4 }) + name(770, 298.6, 'E-102', 6.6);
    s += rect(866, 290, 36, 12, { rx: 6, fill: '#e8f5f1', stroke: '#12866b', sw: 1.4 }) + name(884, 298.6, 'V-101', 6.6);
    s += rect(958, 232, 98, 74, { rx: 4, fill: '#eaf2f9', stroke: '#7fa3c4', sw: 1.3 });
    [[984, 255], [1030, 255], [984, 285], [1030, 285]].forEach(c => { s += cir(c[0], c[1], 11, { fill: '#dceaf6', stroke: '#5b8fc7', sw: 1.2 }); });
    s += name(1007, 320, 'T-101 / T-102', 8.2, INK2, 'middle', 400) + name(1066, 350, '装置区 96 m × 34 m', 9.2, INK2, 'end', 400);
    s += rect(1102, 166, 206, 192, { rx: 3, fill: ZP.res[0], stroke: ZP.res[1], sw: 1.6, dash: '8 5' });
    s += name(1205, 258, '预留发展用地', 12.2, '#5b606c') + name(1205, 275, '（二期 / 扩能）', 9.8, '#5b606c', 'middle', 400);
    s += zone(694, 378, 92, 52, 'admin');
    s += name(740, 402, '中央控制室', 10.2) + name(740, 417, '（抗爆结构）', 8.8, INK2, 'middle', 400);
    s += zone(1162, 378, 146, 80, 'haz');
    s += name(1235, 410, '危废暂存库', 11) + name(1235, 426, 'HW11 / HW49 / HW50', 8.8, INK2, 'middle', 400) + name(1235, 441, '（按 GB 18597 建设）', 8.8, INK2, 'middle', 400);
    s += cir(1122, 410, 16, { fill: ZP.haz[0], stroke: ZP.haz[1], sw: 1.8 }) + name(1122, 414, '火炬', 9.2) + name(1122, 440, 'H = 60 m', 8.6, INK2, 'middle', 400);

    // ---------- 西南区：污水处理站 / 事故水池 / 消防水池 ----------
    s += zone(230, 490, 208, 180, 'ww', 1.6);
    s += T(242, 512, 'X-301 污水处理站', { size: 11.2, weight: 700 }) + T(242, 527, '调节 → Fenton → UASB → A/O → 深度氧化', { size: 8.2, fill: INK2 });
    for (let i = 0; i < 5; i++) {
      s += rect(242 + 37 * i, 537, 31, 28, { rx: 4, fill: '#fff', stroke: ZP.ww[1], sw: 1.2 }) + T(257.5 + 37 * i, 555, String(i + 1), { anchor: 'middle', size: 9.4, weight: 700, fill: '#1d6f93' });
    }
    s += T(242, 585, '处理量 ' + f(wwFlow, 1) + ' m³/h · 出水' + (ww.allPass ? '达标' : '超标'), { size: 8.6, fill: INK2 });
    s += T(242, 600, '中水回用 ' + f(u.reusePct, 0) + '%（' + f(u.reuseTt, 2) + ' t/t）', { size: 8.6, fill: INK2 });
    s += T(242, 615, '外排 ' + f(u.dischargeTt, 2) + ' t/t · 执行 GB 31571', { size: 8.6, fill: INK2 });
    s += T(242, 632, '（五段处理 · 在线监测 AI-301）', { size: 8.2, fill: MUT });
    s += ln(230, 610, 180, 610, { c: C.ww, w: 2.2 }) + ah(176, 610, 'l', C.ww, 7);
    s += T(116, 606, '达标排放口', { anchor: 'end', size: 10.2, weight: 700, fill: '#0b5e4c' }) + T(116, 620, 'DW001', { anchor: 'end', size: 9, fill: INK2 });
    s += zone(462, 542, 120, 124, 'ww');
    s += name(522, 572, '事故水池 · 初期雨水池', 9.6) + name(522, 589, 'V = 1 500 m³', 8.8, INK2, 'middle', 400) + name(522, 605, '（防渗 · 事故水不外排）', 8.2, INK2, 'middle', 400) + name(522, 621, '超标水回流 X-301', 8.2, MUT, 'middle', 400);
    s += zone(462, 486, 120, 48, 'util');
    s += name(522, 505, '消防水池 · 泵房', 9.6) + name(522, 521, 'V = 2 000 m³ · 泡沫站', 8.4, INK2, 'middle', 400);

    // ---------- 南中部：循环水 / 变配电 / 空压制氮 / 机修 / 绿化 ----------
    s += zone(614, 486, 152, 100, 'util');
    s += name(690, 510, '循环水站', 11) + name(690, 527, '循环量 ' + f(circM3h, 0) + ' m³/h', 9, INK2, 'middle', 400) + name(690, 542, '冷却塔 3 格 · 泵 3 台', 8.4, INK2, 'middle', 400);
    s += zone(778, 486, 104, 68, 'util');
    s += name(830, 510, '变配电所', 10.2) + name(830, 527, '10 kV 双回路', 8.6, INK2, 'middle', 400) + name(830, 542, '总变 + 车间变', 8.2, INK2, 'middle', 400);
    s += zone(894, 486, 104, 68, 'util');
    s += name(946, 510, '空压 / 制氮站', 10) + name(946, 527, '仪表空气 · 氮封 N₂', 8.4, INK2, 'middle', 400) + name(946, 542, '空压 2 台 · 制氮 1 套', 8.2, INK2, 'middle', 400);
    s += zone(778, 566, 220, 68, 'util');
    s += name(888, 592, '机修间 / 备件库', 10.4) + name(888, 609, '（检修 · 电仪 · 备件）', 8.6, INK2, 'middle', 400);
    s += zone(778, 646, 220, 52, 'green');
    s += name(888, 676, '绿化带', 9.8, '#3f7a3a');

    // ---------- 东南区：综合办公楼 / 停车场 ----------
    s += zone(1110, 486, 198, 88, 'admin', 1.8);
    s += name(1209, 514, '综合办公楼', 12) + name(1209, 531, '（化验室 · 食堂 · 更衣 · 办公）', 8.6, INK2, 'middle', 400) + name(1209, 546, '3F · 约 1 260 m²', 8.6, INK2, 'middle', 400) + name(1209, 561, '夏季主导风向上风侧', 8.2, MUT, 'middle', 400);
    s += zone(1110, 590, 198, 56, 'admin');
    s += name(1209, 614, '停车场（班车 / 小汽车）', 9.6) + name(1209, 631, '绿化隔离', 8.4, MUT, 'middle', 400);

    // ---------- 物料流向 ----------
    const fnb = 'M318,138 V128 H660 V204 H688', fan = 'M694,300 H676 V452 H502 V444';
    s += P(fnb, '#ffffff', 5.6) + P(fnb, '#0f6f9c', 2.1, '7 4') + ahA(692, 204, 0, '#0f6f9c', 9);
    s += T(500, 122, '硝基苯', { anchor: 'middle', size: 9.8, weight: 700, fill: '#0f6f9c', halo: true });
    s += P(fan, '#ffffff', 5.6) + P(fan, '#0b8a6e', 2.1, '7 4') + ahA(502, 442, 270, '#0b8a6e', 9);
    s += T(640, 445, '苯胺产品', { anchor: 'middle', size: 9.8, weight: 700, fill: '#0b8a6e', halo: true });

    // ---------- 指北针 / 风频玫瑰 / 比例尺 / 图例 ----------
    s += cir(1552, 128, 20, { fill: '#fff', stroke: INK, sw: 1.6 }) + '<polygon points="1552,112 1544,137 1552,131 1560,137" fill="' + INK + '"/>' + T(1552, 104, 'N', { anchor: 'middle', size: 13, weight: 800 });
    s += T(1552, 170, '1:2 000（A3 原幅）', { anchor: 'middle', size: 10.2, fill: MUT });
    s += T(1552, 198, '风频玫瑰（示意）', { anchor: 'middle', size: 10.4, weight: 700 });
    s += cir(1552, 258, 40, { stroke: '#8fa19e', sw: 1.2, dash: '4 4' });
    s += ln(1552, 222, 1552, 294, { c: '#c8d6d3', w: 1 }) + ln(1516, 258, 1588, 258, { c: '#c8d6d3', w: 1 }) + ln(1538, 244, 1566, 272, { c: '#d5dfdd', w: 1 }) + ln(1566, 244, 1538, 272, { c: '#d5dfdd', w: 1 });
    s += ln(1552, 258, 1574, 280, { c: '#0f6f9c', w: 4.4 }) + ahA(1581, 287, 45, '#0f6f9c', 11);
    s += ln(1552, 258, 1530, 236, { c: '#c05a17', w: 4.4 }) + ahA(1523, 229, 225, '#c05a17', 11);
    s += T(1600, 291, 'SE', { anchor: 'middle', size: 8.8, weight: 700, fill: '#0f6f9c' }) + T(1504, 239, 'NW', { anchor: 'middle', size: 8.8, weight: 700, fill: '#c05a17' });
    s += T(1552, 318, '夏季主导风向：SE', { anchor: 'middle', size: 9.2, fill: INK2 }) + T(1552, 332, '冬季主导风向：NW', { anchor: 'middle', size: 9.2, fill: INK2 });
    s += T(1552, 362, '比例尺 1:2 000', { anchor: 'middle', size: 10.2, weight: 700 });
    s += rect(1502, 372, 50, 9, { fill: INK }) + rect(1552, 372, 50, 9, { fill: '#fff', stroke: INK, sw: 1.2 });
    s += T(1502, 395, '0', { anchor: 'middle', size: 8.6, fill: INK2 }) + T(1552, 395, '25', { anchor: 'middle', size: 8.6, fill: INK2 }) + T(1602, 395, '50 m', { anchor: 'middle', size: 8.6, fill: INK2 });
    s += rect(1482, 414, 140, 480, { rx: 8, fill: '#fbfdfc', stroke: '#c8d6d3', sw: 1.2 }) + T(1494, 437, '图　例', { size: 11.5, weight: 800 });
    const LZ = [
      ['生产装置区', 'prod'], ['罐区', 'tank'], ['装卸区', 'load'], ['公用工程', 'util'], ['污水处理', 'ww'], ['办公 / 生活', 'admin'],
      ['危废 / 火炬', 'haz'], ['预留用地', 'res'], ['消防道路', 'road'], ['绿化', 'green'], ['物料流向', 'flow'], ['厂区围墙', 'wall']
    ];
    LZ.forEach((it, i) => {
      const y = 462 + 36 * i, key = it[1];
      if (key === 'road') s += rect(1494, y - 9, 20, 12, { rx: 2, fill: ROAD, stroke: '#b9c7c5', sw: 1.2 });
      else if (key === 'flow') s += ln(1494, y - 3, 1510, y - 3, { c: '#0b8a6e', w: 2, dash: '5 3' }) + ahA(1516, y - 3, 0, '#0b8a6e', 7);
      else if (key === 'wall') s += ln(1494, y - 3, 1516, y - 3, { c: INK, w: 3.2 });
      else s += rect(1494, y - 9, 20, 12, { rx: 2, fill: ZP[key][0], stroke: ZP[key][1], sw: 1.2, dash: key === 'res' ? '4 3' : '' });
      s += T(1524, y + 1, it[0], { size: 9.8, fill: INK2 });
    });
    s += T(1552, 922, '用地 20.4 ha（约 306 亩）', { anchor: 'middle', size: 9.2, fill: MUT });
    return s;
  }

  function bandSite(m) {
    let s = '';
    s += T(60, 993, '图　例', { size: 13, weight: 800 });
    const ys = [1022, 1042, 1062, 1082, 1102, 1122];
    const c1 = [['生产装置区', 'prod'], ['罐区', 'tank'], ['装卸区', 'load'], ['公用工程', 'util'], ['污水处理', 'ww'], ['办公 / 生活', 'admin']];
    const c2 = [['危废 / 火炬', 'haz'], ['预留用地', 'res'], ['消防道路', 'road'], ['绿化', 'green'], ['物料流向', 'flow'], ['厂区围墙', 'wall']];
    c1.forEach((it, i) => {
      const y = ys[i];
      s += rect(58, y - 7, 24, 13, { rx: 2, fill: ZP[it[1]][0], stroke: ZP[it[1]][1], sw: 1.2 }) + T(92, y + 4, it[0], { size: 10.6, fill: INK2 });
    });
    c2.forEach((it, i) => {
      const y = ys[i], key = it[1];
      if (key === 'road') s += rect(212, y - 7, 24, 13, { rx: 2, fill: ROAD, stroke: '#b9c7c5', sw: 1.2 });
      else if (key === 'flow') s += ln(212, y, 230, y, { c: '#0b8a6e', w: 2, dash: '5 3' }) + ahA(237, y, 0, '#0b8a6e', 7);
      else if (key === 'wall') s += ln(212, y, 238, y, { c: INK, w: 3.4 });
      else s += rect(212, y - 7, 24, 13, { rx: 2, fill: ZP[key][0], stroke: ZP[key][1], sw: 1.2, dash: key === 'res' ? '4 3' : '' });
      s += T(248, y + 4, it[0], { size: 10.6, fill: INK2 });
    });
    s += T(396, 993, '设计说明', { size: 13, weight: 800 });
    s += notesBlock(396, 1014, 694, 11.1, 18.2, [
      '厂区围墙内用地 600 m × 340 m（20.4 ha，约 306 亩）；总平面按功能分区布置，物流与人流分设出入口。',
      '全年主导风向为 SE（夏季）/ NW（冬季）；综合办公楼、化验室布置于夏季主导风向上风侧（东南侧）。',
      '环形消防道路宽 7 m，中部设十字消防通道；生产装置区、罐区、装卸区、污水处理站均满足消防车通行。',
      '硝基苯、苯胺罐区布置于厂区西北侧，设防火堤与氮封；装卸区紧邻罐区；危废暂存库与火炬布置于东南侧。',
      '污水处理站 X-301 位于西南侧，出水排口 DW001 设于西侧围墙；事故水池、初期雨水池防渗并回流至调节池。',
      '本图为概念设计阶段总平面示意图，防火间距、道路转弯半径与竖向标高须在详细设计阶段按规范核定。'
    ]);
    return s;
  }

  function tablesSite(m) {
    const u = m.utilities, ww = m.ww;
    const circM3h = u.circM3t * m.tph, wwFlow = ww.annualM3 / m.hours;
    const R = (no, name, size, note) => [no, name, size, note];
    return tblCard('建构筑物 / 功能区一览表', '尺寸为占地估算值，随当前方案参数刷新；编号 Z-01 ～ Z-18 对应总平面图功能分区', ['编号', '名称', '占地尺寸 / 规模', '结构 / 说明'], [
      R('Z-01', '硝基苯罐区', '84 m × 88 m，2×2 000 m³ 内浮顶罐', '防火堤 + 氮封'),
      R('Z-02', '苯胺罐区', '84 m × 88 m，2×1 500 m³ 内浮顶罐', '防火堤 + 氮封 + 保温'),
      R('Z-03', '装卸区', '176 m × 56 m，鹤管 4 套 + 地磅 60 t', '装车油气回收，防渗地面'),
      R('Z-04', '生产装置区', '190 m × 96 m（96 m × 34 m 装置区 + 管廊 / 道路）', '硝基苯催化加氢，详见图 AN-LAY-01'),
      R('Z-05', '中央控制室', '46 m × 26 m', '抗爆结构，DCS / SIS'),
      R('Z-06', '危废暂存库', '73 m × 40 m', 'HW11 / HW49 / HW50，按 GB 18597 建设'),
      R('Z-07', '预留发展用地', '103 m × 96 m', '二期 / 扩能'),
      R('Z-08', '火炬', 'H = 60 m，r = 8 m', '事故泄放气燃烧'),
      R('Z-09', '污水处理站 X-301', '104 m × 90 m，处理量 ' + f(wwFlow, 1) + ' m³/h', '五段处理，中水回用率 ' + f(u.reusePct, 0) + '%'),
      R('Z-10', '事故水池 / 初期雨水池', '60 m × 62 m，V = 1 500 m³', '防渗，事故水不外排'),
      R('Z-11', '消防水池 / 泵房', '60 m × 48 m，V = 2 000 m³', '泡沫站，消防泵 2 台'),
      R('Z-12', '循环水站', '76 m × 50 m，循环量 ' + f(circM3h, 0) + ' m³/h', '冷却塔 3 格，泵 3 台'),
      R('Z-13', '变配电所', '52 m × 34 m', '10 kV 双回路'),
      R('Z-14', '空压 / 制氮站', '52 m × 34 m', '仪表空气 + 氮封 N₂'),
      R('Z-15', '机修间 / 备件库', '110 m × 34 m', '检修 / 电仪 / 备件'),
      R('Z-16', '综合办公楼', '99 m × 44 m，3F', '化验室 / 食堂 / 更衣 / 办公'),
      R('Z-17', '停车场 / 门卫', '99 m × 28 m', '班车 / 小汽车，绿化隔离'),
      R('Z-18', '消防道路 / 绿化', '环形道路宽 7 m，绿化率约 12%', '人流 / 物流出入口分设'),
      ['—', '<b>合计</b>', '<b>围墙内用地 600 m × 340 m = 204 000 m²（20.4 ha ≈ 306 亩）</b>', '另设预留发展用地 103 m × 96 m']
    ], '注：占地尺寸按总图比例 1:2 000 估算；防火间距、道路转弯半径与竖向标高须在详细设计阶段按 GB 50160、GB 50016 等规范核定。');
  }

  // ======================= 图纸页面与导出 =======================
  function exportActs() {
    return '<div class="dwg-acts">' +
      '<button type="button" class="btn primary" data-act="dwg-print">打印 / 另存为 PDF</button>' +
      '<button type="button" class="btn" data-act="dwg-all">三图合一 PDF 版</button>' +
      '<button type="button" class="btn" data-act="dwg-svg">下载 SVG（CAD 可编辑）</button>' +
      '<button type="button" class="btn ghost" data-act="dwg-html">下载 HTML</button>' +
      '</div>';
  }
  function sheetCard(k, m) {
    const meta = SHEETS[k];
    const table = k === 'equip' ? tablesEquip(m) : (k === 'site' ? tablesSite(m) : tablesPfd(m));
    return '<div class="card dwg-card">' +
      '<div class="card-h"><div><h3>' + esc(meta.title) + ' <span class="badge soft">' + meta.no + '</span></h3>' +
      '<div class="sub">A3 横版（420 mm × 297 mm）· ' + esc(meta.scale) + ' · 随当前方案参数实时刷新 · 图例与设计说明见图框底部</div></div></div>' +
      '<div class="dwg-scroll" id="dwgStage"><div class="dwg-sheet">' + sheetSvg(k, m, false) + '</div></div>' +
      '<div class="dwg-hint no-print"><b>出图说明：</b>点击「打印 / 另存为 PDF」在新窗口打开 A3 横版出图页（被浏览器拦截时自动改为页内预览），在打印对话框中选择「另存为 PDF」、纸张 A3、横向、边距「无」、勾选「背景图形」即可得到矢量 PDF；「下载 SVG」为矢量源文件，可在 AutoCAD（插入 / 转 DXF）、Inkscape、Illustrator 中编辑；「三图合一 PDF 版」将 PFD、设备布置、厂区总平面三张 A3 图纸合并为一个打印文件。</div>' +
      '<div class="dwg-tables">' + table + '</div>' +
      '</div>';
  }
  function page(m) {
    const cur = (A.state && A.state.dwg) || 'pfd';
    const k = ORDER.indexOf(cur) >= 0 ? cur : 'pfd';
    const tabs = ORDER.map(id => '<button type="button" role="tab" aria-selected="' + (id === k ? 'true' : 'false') + '" class="dwg-tab' + (id === k ? ' on' : '') + '" data-act="dwg" data-dwg="' + id + '"><b>' + SHORT[id][0] + '</b><small>' + SHEETS[id].no + ' · ' + SHORT[id][1] + '</small></button>').join('');
    return '<div class="dwg-tools no-print"><div class="dwg-tabs" role="tablist" aria-label="工程图纸切换">' + tabs + '</div>' + exportActs() + '</div>' + sheetCard(k, m);
  }
  function sitePage(m) {
    const cur = (A.state && A.state.siteView) || '3d';
    const sub = '<div class="dwg-head"><div class="dwg-tabs" role="tablist" aria-label="厂区视图切换">' +
      '<button type="button" role="tab" aria-selected="' + (cur === '3d' ? 'true' : 'false') + '" class="dwg-tab' + (cur === '3d' ? ' on' : '') + '" data-act="site-view" data-view="3d"><b>3D 厂区模型</b><small>可旋转缩放 · 交互查看</small></button>' +
      '<button type="button" role="tab" aria-selected="' + (cur === '2d' ? 'true' : 'false') + '" class="dwg-tab' + (cur === '2d' ? ' on' : '') + '" data-act="site-view" data-view="2d"><b>总平面布置图（2D）</b><small>AN-SIT-01 · A3 / PDF / SVG</small></button>' +
      '</div></div>';
    if (cur === '2d') {
      return sub + '<div class="dwg-tools no-print"><span class="dwg-cur">当前图纸 <b>AN-SIT-01</b> · 厂区总平面布置示意图 · 1:2 000（A3 原幅）</span>' + exportActs() + '</div>' + sheetCard('site', m);
    }
    return sub + (window.AVIEW3D ? window.AVIEW3D.page(m) : '<div class="empty">3D 模型模块加载中，请刷新页面重试。</div>');
  }

  const PRINT_CSS = '*{box-sizing:border-box}html,body{margin:0;padding:0}body{background:#e7edeb;font-family:"Microsoft YaHei","PingFang SC","Segoe UI",sans-serif;color:#1f3331;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#0d3f38;color:#fff;padding:10px 22px;font-size:14px;font-weight:700}' +
    '.bar button{background:#16a785;border:0;color:#fff;padding:8px 18px;border-radius:8px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit}' +
    '.sheet{width:420mm;height:297mm;margin:14px auto;background:#fff;box-shadow:0 10px 34px -16px rgba(8,30,26,.5);overflow:hidden}' +
    '.sheet svg{display:block;width:100%;height:100%}' +
    '.tip{max-width:420mm;margin:0 auto 26px;padding:0 16px;font-size:12px;color:#5b6f6c;line-height:1.7;text-align:center}' +
    '@page{size:A3 landscape;margin:0}' +
    '@media print{body{background:#fff}.bar,.tip{display:none!important}.sheet{margin:0;box-shadow:none;page-break-after:always;break-after:page;break-inside:avoid}.sheet:last-of-type{page-break-after:auto;break-after:auto}}' +
    '@media (max-width:1100px){.sheet{width:100%;height:auto;margin:10px}.sheet svg{height:auto}}';

  function printDoc(title, sheetsHtml) {
    return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>' + esc(title) + '</title><style>' + PRINT_CSS + '</style></head><body>' +
      '<div class="bar"><span>' + esc(title) + ' · A3 横版打印预览</span><span><button onclick="window.print()">打印 / 另存为 PDF</button></span></div>' +
      sheetsHtml +
      '<div class="tip">打印设置建议：纸张 A3、方向横向、缩放 100%（或“实际大小”）、边距“无”、勾选「背景图形」。每张图纸占 1 页。</div></body></html>';
  }
  function printHtml(kind, m) {
    const k = SHEETS[kind] ? kind : 'pfd';
    return printDoc(SHEETS[k].no + ' ' + SHEETS[k].title, '<div class="sheet">' + sheetSvg(k, m, true) + '</div>');
  }
  function printAllHtml(m) {
    return printDoc('苯胺清洁生产装置 工程图纸（三图合一）', ALL.map(id => '<div class="sheet">' + sheetSvg(id, m, true) + '</div>').join(''));
  }
  function svgFile(kind, m) {
    const k = SHEETS[kind] ? kind : 'pfd';
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + sheetSvg(k, m, true) + '\n';
  }
  function fileName(kind) {
    const k = SHEETS[kind] ? kind : 'pfd';
    return SHEETS[k].file + '.svg';
  }

  return { page: page, sitePage: sitePage, siteTables: tablesSite, svg: sheetSvg, svgFile: svgFile, printHtml: printHtml, printAllHtml: printAllHtml, fileName: fileName, sheets: SHEETS, order: ALL };
})();
