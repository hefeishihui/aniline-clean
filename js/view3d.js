/* ============================================================
 * view3d.js — 厂区三维模型（零依赖 Canvas 2D 软件渲染）
 * 世界坐标：x 向东 0..600 m，z 向南 0..340 m，y 向上（m）
 * 正交投影 + 画家算法 + 背面剔除 + 方向光着色，离线 file:// 可用
 * 坐标与总平面 AN-SIT-01、设备布置 AN-LAY-01 一一对应
 * ============================================================ */
window.AVIEW3D = (function () {
  'use strict';
  const TAU = Math.PI * 2;
  const CX = 300, CZ = 170;
  const FONT = '"Microsoft YaHei","PingFang SC","Segoe UI","Noto Sans SC",sans-serif';
  const Z = { prod: '#8fd3bd', tank: '#f0cf8e', load: '#9dc0e8', util: '#b7abe8', ww: '#8ac9dc', admin: '#93b3e0', haz: '#e59a94', res: '#c9cbd4', green: '#a3d69f', road: '#cbd3d2' };
  const LIGHT = (function () { const v = [-0.36, 0.78, 0.52], l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();
  const Lx = LIGHT[0], Ly = LIGHT[1], Lz = LIGHT[2];
  // 自动取景参考点：地面四角 + 火炬顶 + T-202 顶
  const FIT_PTS = [[0, 0, 0], [600, 0, 0], [0, 0, 340], [600, 0, 340], [476, 64, 166], [367.5, 30.6, 73.7]];

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function shade(hex, b) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * b));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * b));
    const bl = Math.min(255, Math.round((n & 255) * b));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  // ---------- 长方体 5 个可见面（北 / 南 / 东 / 西 / 顶） ----------
  const FACES = [
    { n: [0, 0, -1], v: function (b) { return [[b.x2, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x2, b.y1, b.z1]]; } },
    { n: [0, 0, 1], v: function (b) { return [[b.x1, b.y0, b.z2], [b.x2, b.y0, b.z2], [b.x2, b.y1, b.z2], [b.x1, b.y1, b.z2]]; } },
    { n: [1, 0, 0], v: function (b) { return [[b.x2, b.y0, b.z2], [b.x2, b.y0, b.z1], [b.x2, b.y1, b.z1], [b.x2, b.y1, b.z2]]; } },
    { n: [-1, 0, 0], v: function (b) { return [[b.x1, b.y0, b.z1], [b.x1, b.y0, b.z2], [b.x1, b.y1, b.z2], [b.x1, b.y1, b.z1]]; } },
    { n: [0, 1, 0], top: true, v: function (b) { return [[b.x1, b.y1, b.z1], [b.x2, b.y1, b.z1], [b.x2, b.y1, b.z2], [b.x1, b.y1, b.z2]]; } }
  ];

  // ---------- 场景数据（全部为方案阶段估算尺寸，单位 m） ----------
  let SCENE = null;
  function buildScene() {
    const g = [], s = [], labels = [];
    function poly(x1, z1, x2, z2, fill, y, o) {
      g.push({ pts: [[x1, z1], [x2, z1], [x2, z2], [x1, z2]], fill: fill, y: y, stroke: o && o.stroke, dash: o && o.dash, lw: o && o.lw });
    }
    function lab(x, y, z, t, o) {
      labels.push({ x: x, y: y, z: z, t: t, p: (o && o.p) || 1, zmin: (o && o.zmin) || 0, ox: (o && o.ox) || 0, oy: (o && o.oy) || 0 });
    }
    function box(x1, z1, x2, z2, y0, y1, color, label, o) {
      if (x1 > x2) { const t = x1; x1 = x2; x2 = t; }
      if (z1 > z2) { const t = z1; z1 = z2; z2 = t; }
      s.push({ type: 'box', x1: x1, z1: z1, x2: x2, z2: z2, y0: y0, y1: y1, color: color });
      if (label) lab((x1 + x2) / 2, y1 + (o && o.lh != null ? o.lh : 2.4), (z1 + z2) / 2, label, o);
    }
    function cyl(cx, cz, r, y0, y1, color, label, o) {
      s.push({ type: 'cyl', cx: cx, cz: cz, r: r, y0: y0, y1: y1, color: color, seg: (o && o.seg) || (r > 5 ? 20 : 14) });
      if (label) lab(cx, y1 + (o && o.lh != null ? o.lh : 2.2), cz, label, o);
    }

    // ===== 场地底色、功能分区（y = 0.06）、环形消防道路（y = 0.08） =====
    poly(-10, -10, 610, 350, '#e4ecea', 0);
    poly(0, 0, 600, 340, '#f2f6f5', 0.03);
    poly(30, 28, 118, 120, Z.tank, 0.06);        // 硝基苯罐区（防火堤内）
    poly(122, 28, 210, 120, Z.tank, 0.06);       // 苯胺罐区（防火堤内）
    poly(32, 124, 208, 180, Z.load, 0.06);       // 装卸区
    poly(262, 44, 452, 140, Z.prod, 0.06);       // 生产装置区
    poly(466, 44, 569, 140, Z.res, 0.06, { stroke: '#9aa0ad', dash: [7, 5], lw: 1.4 }); // 预留发展用地
    poly(262, 150, 308, 176, Z.admin, 0.06);     // 中央控制室地块
    poly(496, 150, 569, 190, Z.haz, 0.06);       // 危废暂存库地块
    poly(466, 157, 487, 176, Z.haz, 0.06);       // 火炬区地块
    poly(30, 206, 134, 296, Z.ww, 0.06);         // X-301 污水处理站
    poly(146, 232, 206, 294, '#b5d9e3', 0.06);   // 事故水池 / 初期雨水池
    poly(146, 204, 206, 228, Z.util, 0.06);      // 消防水池 · 泵房
    poly(222, 204, 298, 254, Z.util, 0.06);      // 循环水站
    poly(304, 204, 356, 238, Z.util, 0.06);      // 变配电所
    poly(362, 204, 414, 238, Z.util, 0.06);      // 空压 / 制氮站
    poly(304, 244, 414, 278, Z.util, 0.06);      // 机修间 / 备件库
    poly(304, 284, 414, 310, Z.green, 0.06);     // 绿化带
    poly(470, 204, 569, 248, Z.admin, 0.06);     // 综合办公楼
    poly(470, 256, 569, 284, '#c3cfe2', 0.06);   // 停车场
    [[12, 13, 588, 20], [12, 320, 588, 327], [12, 13, 19, 327], [581, 13, 588, 327], [12, 194, 588, 201], [238, 20, 245, 194], [-2, 153, 12, 165], [530, 327, 542, 340]].forEach(function (r) { poly(r[0], r[1], r[2], r[3], Z.road, 0.08); });

    // ===== 厂区围墙（高 2.2 m）与出入口 =====
    const WC = '#a3b1ae', WH = 2.2;
    box(-0.6, -0.6, 600.6, 0.4, 0, WH, WC);
    box(-0.6, 339.6, 530, 340.6, 0, WH, WC);
    box(542, 339.6, 600.6, 340.6, 0, WH, WC);
    box(-0.6, 0, 0.4, 153, 0, WH, WC);
    box(-0.6, 165, 0.4, 340, 0, WH, WC);
    box(599.6, 0, 600.6, 340, 0, WH, WC);
    lab(36, 4.6, 159, '物流出入口（西）', { p: 2 });

    // ===== 西北区：罐区（防火堤 + 储罐） =====
    const DY = 1.5, DC = '#d8b878';
    [[30, 118, 28, 120], [122, 210, 28, 120]].forEach(function (d) {
      const x1 = d[0], x2 = d[1], z1 = d[2], z2 = d[3];
      box(x1 - 0.7, z1 - 0.7, x2 + 0.7, z1 + 0.7, 0, DY, DC);
      box(x1 - 0.7, z2 - 0.7, x2 + 0.7, z2 + 0.7, 0, DY, DC);
      box(x1 - 0.7, z1 + 0.7, x1 + 0.7, z2 - 0.7, 0, DY, DC);
      box(x2 - 0.7, z1 + 0.7, x2 + 0.7, z2 - 0.7, 0, DY, DC);
    });
    cyl(52, 84, 8, 0, 12, Z.tank);
    cyl(88, 84, 8, 0, 12, Z.tank);
    cyl(144, 84, 7.6, 0, 11, '#e9d7ae');
    cyl(180, 84, 7.6, 0, 11, '#e9d7ae');
    lab(56, 1.2, 32, '硝基苯罐区 T-101A/B', { p: 4 });
    lab(186, 1.2, 46, '苯胺罐区 T-102A/B', { p: 4 });

    // ===== 装卸区：雨棚 + 鹤管岛 + 槽车 =====
    [40, 72, 104, 136, 168, 200].forEach(function (x) {
      box(x - 0.35, 133.6, x + 0.35, 134.4, 0, 5.6, '#8ea6c4');
      box(x - 0.35, 157.6, x + 0.35, 158.4, 0, 5.6, '#8ea6c4');
    });
    box(34, 130, 206, 162, 5.6, 6.6, '#86a9d6');
    lab(120, 10.2, 134, '装卸区（鹤管 4 套）', { p: 2 });
    [57, 99, 141, 183].forEach(function (cx) { box(cx - 15, 155, cx + 15, 159.5, 0, 0.8, '#c2d2e6'); });
    box(40, 161, 58, 165.5, 0, 3, '#dfe4e8');
    box(124, 161, 142, 165.5, 0, 3, '#dfe4e8');

    // ===== 北中部：生产装置区（设备位号与 AN-LAY-01 对应） =====
    const PR = '#bfb2e8', VESSEL = '#a8dccf', PUMP = '#c5ced2', TOWER = '#9fd0c4';
    cyl(318, 74.8, 1.9, 0, 14, '#e8b25f', 'R-101', { seg: 16, lh: 2.4, zmin: 1.8 });
    box(322.1, 69.2, 326.9, 72.4, 0, 6.5, PR);
    box(329.1, 73.6, 332.9, 76, 0, 4.5, PR);
    box(328.2, 79.6, 332.8, 82, 0, 3.2, VESSEL, 'V-101', { lh: 1.8, zmin: 1.8, ox: 24, oy: 3 });
    box(322.6, 84, 327.4, 86.6, 0, 5, '#d6cfe9');
    box(309.9, 77.9, 313.1, 80.1, 0, 4.5, PR);
    cyl(335.5, 70.4, 1.2, 0, 6.5, VESSEL, null, { seg: 12 });
    lab(338.8, 9.8, 69.4, 'V-102', { zmin: 1.8, ox: 24, oy: -2 });
    box(309.1, 70.8, 310.1, 71.6, 0, 1.2, PUMP);
    box(312.9, 70.8, 313.9, 71.6, 0, 1.2, PUMP);
    cyl(351.5, 73.7, 1.6, 0, 22, TOWER, 'T-201', { seg: 16, lh: 2.4, zmin: 1.8 });
    cyl(367.5, 73.7, 1.9, 0, 28, TOWER, 'T-202', { seg: 16, lh: 2.6, zmin: 1.8 });
    box(355.7, 68.3, 358.7, 70.5, 0, 4.5, PR);
    cyl(362, 69.4, 1.1, 0, 6, VESSEL, null, { seg: 12 });
    box(371.4, 68.3, 374.6, 70.5, 0, 4.5, PR);
    cyl(376.3, 69.4, 1.1, 0, 6, VESSEL, null, { seg: 12 });
    box(354.8, 77.3, 357.6, 79.3, 0, 4, PR);
    box(371.9, 77.2, 375.1, 79.4, 0, 4.5, PR);
    box(373, 82, 376, 84, 0, 4, PR);
    [[353.5, 85.8], [357.5, 85.8], [362, 85.8], [372, 85.8], [375, 85.8]].forEach(function (p) { box(p[0] - 0.5, p[1] - 0.35, p[0] + 0.5, p[1] + 0.35, 0, 1.1, PUMP); });
    [[407, 88.5], [430, 88.5], [407, 103.5], [430, 103.5]].forEach(function (p) { cyl(p[0], p[1], 5.5, 0, 9, Z.tank); });
    lab(418.5, 12.4, 96, 'T-101 / T-102', { p: 3 });
    box(292, 96.5, 384, 99, 5.4, 6.1, '#c9bfa0');
    box(292, 96.5, 384, 99, 8.3, 8.9, '#c9bfa0');
    for (let x = 294; x <= 382; x += 11) box(x - 0.4, 96.8, x + 0.4, 98.7, 0, 9, '#b8ab8a');
    lab(312, 1.4, 117, '加氢制苯胺装置区', { p: 4 });

    // ===== 中央控制室 / 危废暂存库 / 火炬 / 预留发展用地 =====
    box(262, 150, 308, 176, 0, 8.4, '#8fb0dd', '中央控制室', { lh: 4, p: 2 });
    box(260.5, 148.5, 309.5, 177.5, 8.4, 9.1, '#6f8fc0');
    box(496, 150, 569, 190, 0, 6.2, '#dd9089', '危废暂存库', { lh: 4, p: 2 });
    cyl(476, 166, 1.3, 0, 60, '#c3c9cd', null, { seg: 12 });
    cyl(476, 166, 2, 60, 63.5, '#f3903a', null, { seg: 10 });
    lab(476, 66.5, 166, '火炬 H = 60 m', { p: 3 });
    lab(545, 2, 58, '预留发展用地', { p: 3 });

    // ===== 西南区：X-301 污水处理站（五段处理）/ 事故水池 / 消防水池 =====
    const WW1 = '#7fbfd6', WW2 = '#8ac9dc', WW3 = '#6fb5cf';
    box(36, 229.5, 51.5, 243.5, 0, 3.2, WW1);
    box(54.5, 229.5, 70, 243.5, 0, 3.6, WW2);
    box(73, 229.5, 88.5, 243.5, 0, 6.2, WW3);
    box(91.5, 229.5, 107, 243.5, 0, 3.8, WW1);
    box(110, 229.5, 125.5, 243.5, 0, 3.4, WW2);
    box(36, 250, 64, 272, 0, 4.2, '#8bb6d8');
    cyl(79, 261, 6.5, 0, 3.8, '#98d0e2', null, { seg: 18 });
    box(94, 250, 124, 272, 0, 5.2, '#8bb6d8');
    box(36, 278, 124, 290, 0, 2.4, '#a9d4de');
    lab(82, 1.4, 220, 'X-301 污水处理站', { p: 4 });
    box(146, 232, 206, 294, 0, 2.2, '#a9d4de');
    lab(176, 9.4, 263, '事故水池 / 初期雨水池', { p: 2 });
    cyl(166, 214, 8.5, 0, 7.5, Z.util);
    box(178, 206, 204, 226, 0, 4.8, '#a99de0', '消防水池 · 泵房', { lh: 3.4, p: 2 });

    // ===== 南中部：循环水站 / 变配电所 / 空压制氮站 / 机修间 / 绿化 =====
    [231, 243, 255].forEach(function (x) { cyl(x, 216, 5.2, 0, 11, Z.util); });
    lab(243, 14, 216, '循环水站 · 冷却塔', { p: 3 });
    box(228, 238, 294, 252, 0, 2.6, '#c3b8ef');
    box(304, 204, 356, 238, 0, 9.2, '#a99de0', '变配电所', { lh: 6.5, p: 2 });
    box(362, 204, 414, 238, 0, 8.2, '#b1a5e2');
    lab(404, 12.2, 221, '空压 / 制氮站', { p: 2 });
    box(304, 244, 414, 278, 0, 8.2, '#bcb1e8', '机修间 / 备件库', { lh: 4, p: 2 });
    [[316, 292], [338, 292], [360, 292], [382, 292], [400, 292], [326, 302], [356, 302], [386, 302]].forEach(function (p, i) { cyl(p[0], p[1], 2.2, 0, 3.4, i % 2 ? '#8cc787' : '#74b56f', null, { seg: 12 }); });

    // ===== 东南区：综合办公楼 / 停车场 / 门卫 =====
    box(470, 204, 569, 248, 0, 13.2, '#7fa3d8', '综合办公楼（3F）', { lh: 4.4, p: 2 });
    box(468.5, 202.5, 570.5, 249.5, 13.2, 13.9, '#6384bb');
    [[478, '#d9dee3'], [490, '#8fb0dd'], [502, '#e2c98d'], [524, '#c9d2d8'], [548, '#8fb0dd'], [560, '#e2c98d']].forEach(function (c) { box(c[0], 263, c[0] + 4.4, 271, 0, 1.6, c[1]); });
    lab(519.5, 4.2, 267, '停车场', { p: 2 });
    box(512, 329.5, 526, 338, 0, 3.8, '#9db8de');
    lab(536, 6.8, 332, '人流出入口 · 门卫', { p: 2 });

    return { g: g, s: s, labels: labels };
  }
  function scene() { if (!SCENE) SCENE = buildScene(); return SCENE; }

  // ---------- 单帧渲染 ----------
  function draw(S) {
    const cv = S.cv, ctx = S.ctx;
    const rc = cv.getBoundingClientRect();
    const W = Math.round(rc.width), H = Math.round(rc.height);
    if (W < 40 || H < 40) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f4faf8'); bg.addColorStop(1, '#d6e8e3');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const T = S.yaw, P = S.pitch, cT = Math.cos(T), sT = Math.sin(T), cP = Math.cos(P), sP = Math.sin(P);
    function raw(x, y, z) {
      const dx = x - CX, dz = z - CZ;
      const sx = dx * cT + dz * sT, zz = -dx * sT + dz * cT;
      return [sx, zz * sP - y * cP, y * sP + zz * cP];
    }
    // 自动取景：投影包围盒 → 缩放 + 居中（平滑过渡）
    let mnX = 1e9, mxX = -1e9, mnY = 1e9, mxY = -1e9;
    for (let i = 0; i < FIT_PTS.length; i++) {
      const r = raw(FIT_PTS[i][0], FIT_PTS[i][1], FIT_PTS[i][2]);
      if (r[0] < mnX) mnX = r[0]; if (r[0] > mxX) mxX = r[0];
      if (r[1] < mnY) mnY = r[1]; if (r[1] > mxY) mxY = r[1];
    }
    const tg = { sc: Math.min((W - 44) / Math.max(1, mxX - mnX), (H - 40) / Math.max(1, mxY - mnY)), cx: (mnX + mxX) / 2, cy: (mnY + mxY) / 2 };
    if (!S.fit) S.fit = tg;
    else {
      const f = S.fit;
      f.sc += (tg.sc - f.sc) * 0.12; f.cx += (tg.cx - f.cx) * 0.12; f.cy += (tg.cy - f.cy) * 0.12;
      if (Math.abs(tg.sc - f.sc) < tg.sc * 0.0008 && Math.abs(tg.cx - f.cx) < 0.04 && Math.abs(tg.cy - f.cy) < 0.04) S.fit = tg;
    }
    const sc = S.fit.sc * S.zoom, ox = W / 2 - S.fit.cx * sc, oy = H / 2 - S.fit.cy * sc;
    function X(x, y, z) {
      const dx = x - CX, dz = z - CZ;
      const sx = dx * cT + dz * sT, zz = -dx * sT + dz * cT;
      return [ox + sx * sc, oy + (zz * sP - y * cP) * sc, y * sP + zz * cP];
    }

    const SC = scene();
    // 1) 地面多边形（底色 → 分区 → 道路）
    for (let i = 0; i < SC.g.length; i++) {
      const q = SC.g[i], pts = q.pts;
      let p = X(pts[0][0], q.y, pts[0][1]);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let k = 1; k < pts.length; k++) { p = X(pts[k][0], q.y, pts[k][1]); ctx.lineTo(p[0], p[1]); }
      ctx.closePath(); ctx.fillStyle = q.fill; ctx.fill();
      if (q.stroke) { ctx.strokeStyle = q.stroke; ctx.lineWidth = q.lw || 1; ctx.setLineDash(q.dash || []); ctx.stroke(); ctx.setLineDash([]); }
    }
    // 2) 实体（画家算法：由远及近）
    const solids = SC.s;
    for (let i = 0; i < solids.length; i++) {
      const o = solids[i];
      const cx = o.type === 'box' ? (o.x1 + o.x2) / 2 : o.cx;
      const cz = o.type === 'box' ? (o.z1 + o.z2) / 2 : o.cz;
      o._d = ((o.y0 + o.y1) / 2) * sP + ((cx - CX) * -sT + (cz - CZ) * cT) * cP;
    }
    solids.sort(function (a, b) { return a._d - b._d; });
    ctx.lineJoin = 'round';
    for (let i = 0; i < solids.length; i++) {
      const o = solids[i];
      if (o.type === 'box') {
        for (let f = 0; f < 5; f++) {
          const fc = FACES[f], n = fc.n;
          const nzz = -n[0] * sT + n[2] * cT;
          if (n[1] * sP + nzz * cP <= 0.001) continue;
          const v = fc.v(o);
          let p = X(v[0][0], v[0][1], v[0][2]);
          ctx.beginPath(); ctx.moveTo(p[0], p[1]);
          for (let k = 1; k < 4; k++) { p = X(v[k][0], v[k][1], v[k][2]); ctx.lineTo(p[0], p[1]); }
          ctx.closePath();
          const dot = n[0] * Lx + n[1] * Ly + n[2] * Lz;
          ctx.fillStyle = shade(o.color, fc.top ? 0.96 : 0.6 + 0.4 * Math.max(0, dot));
          ctx.fill();
          ctx.strokeStyle = 'rgba(22,42,38,.28)'; ctx.lineWidth = 0.7; ctx.stroke();
        }
      } else {
        const seg = o.seg, r = o.r, y0 = o.y0, y1 = o.y1;
        for (let k = 0; k < seg; k++) {
          const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, am = (a0 + a1) / 2;
          const nx = Math.cos(am), nz = Math.sin(am);
          if ((-nx * sT + nz * cT) * cP <= 0.001) continue;
          const p0 = X(o.cx + r * Math.cos(a0), y0, o.cz + r * Math.sin(a0));
          const p1 = X(o.cx + r * Math.cos(a1), y0, o.cz + r * Math.sin(a1));
          const p2 = X(o.cx + r * Math.cos(a1), y1, o.cz + r * Math.sin(a1));
          const p3 = X(o.cx + r * Math.cos(a0), y1, o.cz + r * Math.sin(a0));
          ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath();
          const c = shade(o.color, 0.58 + 0.42 * Math.max(0, nx * Lx + nz * Lz));
          ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.stroke(); ctx.fill();
        }
        if (sP > 0.001) {
          ctx.beginPath();
          for (let k = 0; k < seg; k++) {
            const a = k / seg * TAU;
            const p = X(o.cx + r * Math.cos(a), y1, o.cz + r * Math.sin(a));
            if (k === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
          }
          ctx.closePath(); ctx.fillStyle = shade(o.color, 0.96); ctx.fill();
          ctx.strokeStyle = 'rgba(22,42,38,.3)'; ctx.lineWidth = 0.8; ctx.stroke();
        }
      }
    }
    // 3) 位号 / 名称标注：按优先级贪心避让（重叠的标注先隐藏，放大后自动出现），白描边光晕
    if (S.labels) {
      const L = SC.labels, seq = [];
      for (let i = 0; i < L.length; i++) {
        const l = L[i];
        if (l.zmin && S.zoom < l.zmin) continue;
        const p = X(l.x, l.y, l.z), x = p[0] + l.ox, y = p[1] + l.oy;
        if (x < -60 || x > W + 60 || y < 6 || y > H - 4) continue;
        seq.push({ l: l, x: x, y: y, d: p[2], w: 0 });
      }
      seq.sort(function (a, b) { return (b.l.p - a.l.p) || (b.d - a.d); });
      ctx.font = '600 11px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const placed = [];
      for (let i = 0; i < seq.length; i++) {
        const a = seq[i];
        a.w = (ctx.measureText ? ctx.measureText(a.l.t).width : a.l.t.length * 11) + 10;
        let hit = false;
        for (let j = 0; j < placed.length; j++) {
          const b = placed[j];
          if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < 13) { hit = true; break; }
        }
        if (!hit) placed.push(a);
      }
      ctx.strokeStyle = 'rgba(255,255,255,.94)'; ctx.lineWidth = 3.6;
      for (let i = 0; i < placed.length; i++) ctx.strokeText(placed[i].l.t, placed[i].x, placed[i].y);
      ctx.fillStyle = '#1d322e';
      for (let i = 0; i < placed.length; i++) ctx.fillText(placed[i].l.t, placed[i].x, placed[i].y);
    }
  }

  // ---------- 生命周期 ----------
  let st = null;
  function stop() {
    if (!st) return;
    st.alive = false;
    if (st.raf) cancelAnimationFrame(st.raf);
    if (st.onResize) window.removeEventListener('resize', st.onResize);
    st = null;
  }

  function mount() {
    stop();
    const cv = document.getElementById('d3Canvas');
    if (!cv || !cv.getContext) return;
    const S = {
      cv: cv, ctx: cv.getContext('2d'),
      yaw: 0.62, pitch: 0.72, zoom: 1, fit: null,
      auto: true, labels: true, alive: true, last: 0, raf: 0, drag: null, pts: {}, pinch: 0, onResize: null
    };
    try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) S.auto = false; } catch (e) { }
    const card = cv.closest ? cv.closest('.d3-card') : null;
    function btnBy(key) { return card ? card.querySelector('[data-d3="' + key + '"]') : null; }
    function setAuto(v) { S.auto = v; const b = btnBy('auto'); if (b) b.classList.toggle('on', v); }
    if (!S.auto) { const b = btnBy('auto'); if (b) b.classList.remove('on'); }
    function list() { const a = []; for (const k in S.pts) a.push(S.pts[k]); return a; }

    function down(e) {
      try { cv.setPointerCapture(e.pointerId); } catch (er) { }
      S.pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      const a = list();
      if (a.length === 1) { S.drag = { x: e.clientX, y: e.clientY }; setAuto(false); cv.style.cursor = 'grabbing'; }
      else if (a.length === 2) { S.pinch = Math.max(1, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)); S.drag = null; }
      e.preventDefault();
    }
    function move(e) {
      const p = S.pts[e.pointerId]; if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      const a = list();
      if (a.length >= 2) {
        const d = Math.max(1, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y));
        if (S.pinch) S.zoom = clamp(S.zoom * d / S.pinch, 0.55, 3.2);
        S.pinch = d;
        e.preventDefault();
        return;
      }
      if (!S.drag) return;
      const dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y;
      S.drag.x = e.clientX; S.drag.y = e.clientY;
      S.yaw += dx * 0.008;
      S.pitch = clamp(S.pitch + dy * 0.006, 0.22, 1.42);
      e.preventDefault();
    }
    function up(e) {
      if (!(e.pointerId in S.pts)) return;
      delete S.pts[e.pointerId];
      S.pinch = 0;
      const a = list();
      if (!a.length) { S.drag = null; cv.style.cursor = 'grab'; }
      else { S.drag = { x: a[0].x, y: a[0].y }; }
      try { cv.releasePointerCapture(e.pointerId); } catch (er) { }
    }
    function wheel(e) {
      e.preventDefault();
      S.zoom = clamp(S.zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.55, 3.2);
    }
    function btn(e) {
      const b = e.target && e.target.closest ? e.target.closest('[data-d3]') : null;
      if (!b) return;
      const k = b.dataset.d3;
      if (k === 'auto') setAuto(!S.auto);
      else if (k === 'reset') { S.yaw = 0.62; S.pitch = 0.72; S.zoom = 1; S.fit = null; setAuto(true); }
      else if (k === 'top') { S.yaw = 0; S.pitch = 1.42; S.fit = null; setAuto(false); }
      else if (k === 'labels') { S.labels = !S.labels; b.classList.toggle('on', S.labels); }
    }
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('lostpointercapture', up);
    cv.addEventListener('wheel', wheel, { passive: false });
    if (card) card.addEventListener('click', btn);
    S.onResize = function () { S.fit = null; };
    window.addEventListener('resize', S.onResize);

    function tick(now) {
      if (!S.alive) return;
      const dt = Math.min(0.05, (now - (S.last || now)) / 1000);
      S.last = now;
      if (S.auto && !S.drag && S.pinch === 0) S.yaw += dt * 0.1;
      try { draw(S); } catch (er) { /* 单帧异常不中断动画 */ }
      S.raf = requestAnimationFrame(tick);
    }
    st = S;
    S.raf = requestAnimationFrame(tick);
  }

  // ---------- 页面 HTML ----------
  function page(m) {
    const cap = m && m.p && isFinite(m.p.capacity) ? Math.round(m.p.capacity) : 10;
    const L = [['生产装置区', Z.prod], ['罐区', Z.tank], ['装卸区', Z.load], ['公用工程', Z.util], ['污水处理', Z.ww], ['办公 / 控室', Z.admin], ['危废 / 火炬', Z.haz], ['预留用地', Z.res], ['绿化', Z.green], ['道路', Z.road]];
    const legend = L.map(function (x) { return '<span><i style="background:' + x[1] + '"></i>' + x[0] + '</span>'; }).join('');
    return '<div class="card dwg-card d3-card">' +
      '<div class="card-h"><div><h3>厂区三维模型 <span class="badge soft">AN-3D-01</span></h3>' +
      '<div class="sub">600 m × 340 m 厂区 · 装置规模 ' + cap + ' 万 t/a · 罐区 / 加氢装置 / 装卸 / 公用工程 / 三废 / 办公生活区 · 按总平面 AN-SIT-01 与设备布置 AN-LAY-01 的坐标 1:1 建模（单位：m）</div></div></div>' +
      '<div class="d3-wrap"><canvas id="d3Canvas" class="d3-canvas" aria-label="厂区三维模型，可拖动旋转、滚轮缩放"></canvas>' +
      '<div class="d3-ctl no-print">' +
      '<button type="button" class="d3-btn on" data-d3="auto" title="开启 / 暂停自动旋转">自动旋转</button>' +
      '<button type="button" class="d3-btn" data-d3="reset" title="恢复默认斜俯视视角">重置视角</button>' +
      '<button type="button" class="d3-btn" data-d3="top" title="切换为正上方俯视">俯视</button>' +
      '<button type="button" class="d3-btn on" data-d3="labels" title="显示 / 隐藏位号标注">标注</button>' +
      '</div>' +
      '</div>' +
      '<div class="d3-tip no-print">拖动旋转 · 滚轮 / 双指缩放 · 放大后显示更多设备位号（R-101 / T-201 / T-202 等）</div>' +
      '<div class="d3-legend">' + legend + '</div>' +
      '<div class="dwg-hint"><b>模型说明：</b>三维模型由总平面布置图 AN-SIT-01 的区块坐标与设备布置图 AN-LAY-01 的设备位号直接生成，零依赖 Canvas 渲染，离线可用；按住鼠标 / 手指拖动旋转视角，滚轮或双指捏合缩放。高度为方案阶段估算值（塔器 T-201 / T-202 高 22 m / 28 m，火炬高 60 m，综合办公楼 3 层 13.2 m），仅用于方案展示，不作施工依据。需要出图时请切换到「总平面布置图（2D）」页签，打印 A3 / 导出 PDF、SVG。</div>' +
      '<div class="dwg-tables">' + (window.ADRAW && window.ADRAW.siteTables ? window.ADRAW.siteTables(m) : '') + '</div>' +
      '</div>';
  }

  return { page: page, mount: mount, stop: stop, scene: scene, state: function () { return st; } };
})();
