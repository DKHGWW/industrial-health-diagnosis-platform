/* ============================================================
   工业互联网远程设备状态检测与健康诊断系统 — 前端演示逻辑
   纯原生 JS，无外部依赖，所有数据为模拟数据
   ============================================================ */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const pad = n => String(n).padStart(2, '0');
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  const fmt = (n, d = 1) => Number(n).toFixed(d);

  const C = { cyan: '#0891b2', blue: '#2563eb', green: '#059669', amber: '#d97706', red: '#dc2626', purple: '#7c3aed', text: '#1e293b', text2: '#52627a', text3: '#94a3b8', line: 'rgba(148,163,184,.32)' };

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ============================================================
     数据模型
     ============================================================ */
  // 四级状态：正常 / 注意 / 异常 / 严重
  const statusColor = { ok: C.green, warn: C.amber, bad: C.red, critical: C.red };
  const statusText = { ok: '正常', warn: '注意', bad: '异常', critical: '严重' };
  const statusOrder = { ok: 0, warn: 1, bad: 2, critical: 3 };

  // 健康指数 -> 状态
  function hiStatus(hi) {
    if (hi >= 80) return 'ok';
    if (hi >= 60) return 'warn';
    if (hi >= 40) return 'bad';
    return 'critical';
  }

  const devices = [
    { id: 'CNC-01', name: '数控机床 A-01', line: '产线一', type: '机床', gx: 0, gy: 0, h: 1.6, hi: 92, rul: 720, temp: 52, vib: 1.2, current: 18.4, speed: 2400, pressure: 4.2, power: 24.5, load: 68, proto: 'OPC UA' },
    { id: 'CNC-02', name: '数控机床 A-02', line: '产线一', type: '机床', gx: 1, gy: 0, h: 1.5, hi: 88, rul: 640, temp: 48, vib: 1.0, current: 16.2, speed: 2300, pressure: 4.0, power: 21.0, load: 55, proto: 'OPC UA' },
    { id: 'ROB-01', name: '机械臂 R-01', line: '产线一', type: '机械臂', gx: 2, gy: 0, h: 2.1, hi: 63, rul: 180, temp: 71, vib: 3.4, current: 26.8, speed: 1800, pressure: 5.6, power: 33.2, load: 88, proto: 'Profinet' },
    { id: 'CNC-03', name: '数控机床 B-01', line: '产线二', type: '机床', gx: 0, gy: 1, h: 1.6, hi: 90, rul: 690, temp: 50, vib: 1.3, current: 17.6, speed: 2380, pressure: 4.1, power: 23.1, load: 62, proto: 'OPC UA' },
    { id: 'PRS-01', name: '液压压机 P-01', line: '产线二', type: '压机', gx: 1, gy: 1, h: 2.4, hi: 34, rul: 45, temp: 89, vib: 5.8, current: 38.5, speed: 900, pressure: 8.9, power: 48.7, load: 96, proto: 'Modbus TCP' },
    { id: 'ROB-02', name: '机械臂 R-02', line: '产线二', type: '机械臂', gx: 2, gy: 1, h: 2.0, hi: 85, rul: 560, temp: 55, vib: 1.6, current: 22.1, speed: 1850, pressure: 5.2, power: 30.4, load: 70, proto: 'Profinet' },
    { id: 'CNV-01', name: '输送带 C-01', line: '产线三', type: '输送', gx: 0, gy: 2, h: 0.7, hi: 95, rul: 880, temp: 38, vib: 0.8, current: 9.6, speed: 1200, pressure: 2.1, power: 12.3, load: 45, proto: 'Modbus TCP' },
    { id: 'INP-01', name: '检测台 I-01', line: '产线三', type: '检测', gx: 1, gy: 2, h: 1.1, hi: 93, rul: 760, temp: 42, vib: 0.6, current: 11.2, speed: 1500, pressure: 3.0, power: 15.6, load: 52, proto: 'MQTT' },
    { id: 'PACK-01', name: '包装机 K-01', line: '产线三', type: '包装', gx: 2, gy: 2, h: 1.4, hi: 71, rul: 240, temp: 66, vib: 2.7, current: 21.4, speed: 1600, pressure: 4.8, power: 26.8, load: 79, proto: 'Modbus RTU' }
  ];
  devices.forEach(d => { d.status = hiStatus(d.hi); });

  const alarms = [
    { id: 'ALM-2401', lv: 'err', title: '液压压机 P-01 温度超限 (89℃)', src: 'PRS-01', time: '14:32:08', state: '未确认', cause: '冷却系统流量不足，油温持续攀升，建议检查冷却水阀门与油泵运行状态。', fault: '液压系统过热', conf: 94 },
    { id: 'ALM-2400', lv: 'warn', title: '机械臂 R-01 振动异常偏大', src: 'ROB-01', time: '14:28:41', state: '未确认', cause: '关节轴承磨损趋势上升，频谱在 2 倍频处能量集中，建议安排预测性维护检修。', fault: '关节轴承磨损', conf: 87 },
    { id: 'ALM-2399', lv: 'warn', title: '包装机 K-01 负载持续偏高', src: 'PACK-01', time: '14:21:15', state: '未确认', cause: '上游来料节奏加快，电机电流偏高，建议协同调度降低产线三节拍。', fault: '电机过载', conf: 78 },
    { id: 'ALM-2398', lv: 'info', title: '边缘节点 EDGE-03 心跳延迟抖动', src: 'EDGE-03', time: '14:15:02', state: '已确认', cause: '网络短时拥塞，已自动切换备用链路，业务未受影响。', fault: '网络抖动', conf: 96 },
    { id: 'ALM-2397', lv: 'info', title: '诊断任务 T-1042 云端推理完成', src: 'DIAG', time: '14:09:37', state: '已确认', cause: '重型深度学习诊断任务按最低能耗策略卸载，执行成功。', fault: '—', conf: 99 }
  ];

  const edgeNodes = [
    { id: 'EDGE-01', ip: '192.168.10.11', health: 98, load: 62, role: '主节点', status: 'ok' },
    { id: 'EDGE-02', ip: '192.168.10.12', health: 95, load: 55, role: '工作节点', status: 'ok' },
    { id: 'EDGE-03', ip: '192.168.10.13', health: 87, load: 78, role: '工作节点', status: 'warn' },
    { id: 'EDGE-04', ip: '192.168.10.14', health: 99, load: 41, role: '备节点', status: 'ok' },
    { id: 'EDGE-05', ip: '192.168.10.15', health: 92, load: 66, role: '工作节点', status: 'ok' },
    { id: 'EDGE-06', ip: '192.168.10.16', health: 96, load: 58, role: '工作节点', status: 'ok' }
  ];

  const tasks = [
    { id: 'T-1051', name: '轴承故障深度学习诊断', type: '计算密集', place: 'cloud', latency: 128, status: '运行中' },
    { id: 'T-1050', name: '振动特征实时分析', type: '时延敏感', place: 'local', latency: 18, status: '运行中' },
    { id: 'T-1049', name: 'RUL 剩余寿命预测训练', type: '计算密集', place: 'cloud', latency: 210, status: '运行中' },
    { id: 'T-1048', name: '多源测点数据聚合', type: '数据密集', place: 'edge', latency: 55, status: '已完成' },
    { id: 'T-1047', name: '告警根因关联分析', type: '计算密集', place: 'cloud', latency: 96, status: '运行中' },
    { id: 'T-1046', name: '阈值规则诊断', type: '时延敏感', place: 'local', latency: 9, status: '运行中' },
    { id: 'T-1045', name: '历史健康数据归档', type: '数据密集', place: 'cloud', latency: 180, status: '已完成' }
  ];

  const diagModels = [
    { name: '阈值/规则诊断引擎', desc: '基于多级阈值与专家规则', acc: 96.2, color: C.green, kind: 'rule' },
    { name: '统计过程诊断 (SPC)', desc: '均值/方差/趋势统计', acc: 91.5, color: C.cyan, kind: 'rule' },
    { name: '随机森林故障诊断', desc: '轴承/齿轮/电机分类', acc: 94.8, color: C.blue, kind: 'ml' },
    { name: 'SVM 故障分类', desc: '小样本故障模式识别', acc: 92.3, color: C.blue, kind: 'ml' },
    { name: '一维CNN 振动诊断', desc: '端到端波形特征提取', acc: 97.6, color: C.purple, kind: 'dl' },
    { name: 'LSTM 劣化趋势预测', desc: 'RUL 剩余寿命预测', acc: 95.4, color: C.purple, kind: 'dl' },
    { name: '自编码器异常检测', desc: '无监督异常识别', acc: 93.7, color: C.amber, kind: 'dl' }
  ];

  const reports = [
    { id: 'RPT-0892', dev: '液压压机 P-01', fault: '液压系统过热', level: '严重', hi: 34, conf: 94, time: '14:32', state: '待复核' },
    { id: 'RPT-0891', dev: '机械臂 R-01', fault: '关节轴承磨损', level: '异常', hi: 63, conf: 87, time: '14:28', state: '已复核' },
    { id: 'RPT-0890', dev: '包装机 K-01', fault: '电机过载', level: '注意', hi: 71, conf: 78, time: '14:21', state: '待复核' },
    { id: 'RPT-0889', dev: '数控机床 A-02', fault: '主轴温升正常波动', level: '正常', hi: 88, conf: 99, time: '13:56', state: '已复核' }
  ];

  const maintPlans = [
    { dev: '液压压机 P-01', task: '更换冷却水滤芯、检修油泵', window: '今日 18:00-20:00', spare: '滤芯 ×2 / 密封圈 ×1', urgency: '紧急' },
    { dev: '机械臂 R-01', task: '关节轴承润滑与更换', window: '明日 08:00-10:00', spare: '轴承 ×1', urgency: '计划' },
    { dev: '包装机 K-01', task: '电机电流校验与节拍优化', window: '本周内', spare: '—', urgency: '计划' },
    { dev: '数控机床 B-01', task: '常规精度校准', window: '下周', spare: '—', urgency: '常规' }
  ];

  // 时序数据缓冲
  const series = {
    hi: Array.from({ length: 40 }, () => rand(86, 94)),
    energy: Array.from({ length: 40 }, () => rand(240, 340)),
    throughput: Array.from({ length: 40 }, () => rand(1200, 2400)),
    alarmTrend: Array.from({ length: 24 }, () => randInt(0, 9)),
    forecast: Array.from({ length: 24 }, (_, i) => rand(260, 360) + Math.sin(i / 3) * 30),
    wave: Array.from({ length: 120 }, (_, i) => Math.sin(i / 6) * 1.2 + Math.sin(i / 2.3) * 0.4 + rand(-.25, .25)),
    spectrum: Array.from({ length: 32 }, (_, i) => Math.max(0, 42 * Math.exp(-Math.pow((i - 4) / 1.6, 2)) + 26 * Math.exp(-Math.pow((i - 9) / 1.3, 2)) + 14 * Math.exp(-Math.pow((i - 16) / 2, 2)) + rand(0, 3)))
  };

  let strategy = 'balance';
  const strategyNames = { balance: '负载均衡', latency: '最小时延', energy: '最低能耗', qos: 'QoS 保障' };
  let selectedDevice = devices[0];
  let monitorMetric = 'vib';
  let diagModel = 'all';
  let ackAlarmCount = 0;

  const metricMeta = {
    vib: { label: '振动', unit: 'mm/s', key: 'vib', max: 6, color: C.cyan },
    temp: { label: '温度', unit: '℃', key: 'temp', max: 100, color: C.amber },
    current: { label: '电流', unit: 'A', key: 'current', max: 45, color: C.purple },
    speed: { label: '转速', unit: 'rpm', key: 'speed', max: 3000, color: C.green }
  };

  /* ============================================================
     通用 Canvas 工具
     ============================================================ */
  function fitCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 400, h = rect.height || 160;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- 折线 / 面积图 ---------- */
  function lineChart(canvas, data, opt = {}) {
    const { ctx, w, h } = fitCanvas(canvas);
    const padL = 34, padR = 8, padT = 12, padB = 20;
    const cw = w - padL - padR, ch = h - padT - padB;
    const min = opt.min ?? Math.min(...data) * 0.85, max = opt.max ?? Math.max(...data) * 1.1;
    const color = opt.color || C.cyan;
    const grad = ctx.createLinearGradient(0, padT, 0, h - padB);
    grad.addColorStop(0, color + '55'); grad.addColorStop(1, color + '00');

    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.fillStyle = C.text3; ctx.font = '10px sans-serif';
    for (let i = 0; i <= 3; i++) {
      const y = padT + ch / 3 * i;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      const val = max - (max - min) / 3 * i;
      ctx.textAlign = 'right'; ctx.fillText(fmt(val, opt.dec ?? 0), padL - 6, y + 3);
    }
    const pts = data.map((v, i) => ({ x: padL + cw * i / (data.length - 1), y: padT + ch * (1 - (v - min) / (max - min)) }));
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.lineTo(pts[pts.length - 1].x, h - padB); ctx.lineTo(pts[0].x, h - padB); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    const last = pts[pts.length - 1];
    ctx.beginPath(); ctx.arc(last.x, last.y, 3.5, 0, 7); ctx.fillStyle = color; ctx.fill();
    ctx.beginPath(); ctx.arc(last.x, last.y, 6.5, 0, 7); ctx.fillStyle = color + '40'; ctx.fill();
    if (opt.threshold != null) {
      const ty = padT + ch * (1 - (opt.threshold - min) / (max - min));
      ctx.setLineDash([4, 4]); ctx.strokeStyle = C.amber + '99'; ctx.beginPath();
      ctx.moveTo(padL, ty); ctx.lineTo(w - padR, ty); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.amber; ctx.font = '9px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('阈值', padL + 4, ty - 3);
    }
  }

  /* ---------- 柱状图 ---------- */
  function barChart(canvas, items, opt = {}) {
    const { ctx, w, h } = fitCanvas(canvas);
    const padL = 30, padR = 8, padT = 12, padB = 24;
    const cw = w - padL - padR, ch = h - padT - padB;
    const max = Math.max(...items.map(i => i.value)) * 1.15 || 1;
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.fillStyle = C.text3; ctx.font = '10px sans-serif';
    for (let i = 0; i <= 3; i++) {
      const y = padT + ch / 3 * i;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillText(Math.round(max - max / 3 * i), padL - 5, y + 3);
    }
    const bw = cw / items.length, barW = Math.min(bw * 0.55, 34);
    items.forEach((it, i) => {
      const x = padL + bw * i + (bw - barW) / 2;
      const bh = ch * it.value / max, y = h - padB - bh;
      const g = ctx.createLinearGradient(0, y, 0, h - padB);
      const col = it.color || C.cyan;
      g.addColorStop(0, col); g.addColorStop(1, col + '55');
      ctx.fillStyle = g; roundRect(ctx, x, y, barW, bh, 3); ctx.fill();
      ctx.fillStyle = C.text2; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(it.label, x + barW / 2, h - 7);
    });
  }

  /* ---------- 环形图 ---------- */
  function donutChart(canvas, items, centerText) {
    const { ctx, w, h } = fitCanvas(canvas);
    const cx = w / 2, cy = h / 2 - 6, r = Math.min(w, h) / 2 - 20, ir = r * 0.62;
    const total = items.reduce((s, i) => s + i.value, 0) || 1;
    let a0 = -Math.PI / 2;
    items.forEach(it => {
      const a1 = a0 + it.value / total * Math.PI * 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.arc(cx, cy, ir, a1, a0, true); ctx.closePath();
      ctx.fillStyle = it.color; ctx.fill();
      a0 = a1;
    });
    ctx.fillStyle = C.text; ctx.font = '600 20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(centerText || total, cx, cy + 4);
    ctx.fillStyle = C.text3; ctx.font = '10px sans-serif';
    ctx.fillText('总计', cx, cy + 20);
    let ly = h - 4;
    ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
    const legend = items.map(i => ({ l: i.label, v: i.value, c: i.color }));
    const perRow = Math.min(legend.length, 3);
    const rowW = w / perRow;
    legend.forEach((it, i) => {
      const col = i % perRow, row = Math.floor(i / perRow);
      const x = col * rowW + 6, y = 16 + row * 16;
      ctx.fillStyle = it.c; ctx.fillRect(x, y - 8, 8, 8);
      ctx.fillStyle = C.text2; ctx.fillText(`${it.l} ${it.v}`, x + 12, y);
    });
  }

  /* ---------- 双折线（预测图） ---------- */
  function forecastChart(canvas, actual, predict, opt = {}) {
    const { ctx, w, h } = fitCanvas(canvas);
    const padL = 36, padR = 8, padT = 14, padB = 22;
    const cw = w - padL - padR, ch = h - padT - padB;
    const all = actual.concat(predict);
    const min = Math.min(...all) * (opt.minScale ?? 0.85), max = Math.max(...all) * 1.1;
    ctx.strokeStyle = C.line; ctx.fillStyle = C.text3; ctx.font = '10px sans-serif';
    for (let i = 0; i <= 3; i++) {
      const y = padT + ch / 3 * i;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillText(Math.round(max - (max - min) / 3 * i), padL - 5, y + 3);
    }
    const n = actual.length + predict.length;
    const X = i => padL + cw * i / (n - 1);
    const Y = v => padT + ch * (1 - (v - min) / (max - min));
    const drawLine = (data, offset, color, dash) => {
      ctx.beginPath();
      data.forEach((v, i) => i ? ctx.lineTo(X(i + offset), Y(v)) : ctx.moveTo(X(i + offset), Y(v)));
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    drawLine(actual, 0, C.cyan);
    drawLine([actual[actual.length - 1]].concat(predict), actual.length - 1, C.amber, [5, 4]);
    // 预测区间阴影
    ctx.fillStyle = C.amber + '12';
    ctx.fillRect(X(actual.length - 1), padT, X(n - 1) - X(actual.length - 1), ch);
    ctx.fillStyle = C.cyan; ctx.font = '10px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('— 实际', padL + 4, 12);
    ctx.fillStyle = C.amber; ctx.fillText('- - 预测', padL + 54, 12);
  }

  /* ---------- 轴向波形图 ---------- */
  function waveChart(canvas, data, opt = {}) {
    const { ctx, w, h } = fitCanvas(canvas);
    const padL = 34, padR = 8, padT = 12, padB = 18;
    const cw = w - padL - padR, ch = h - padT - padB;
    const amp = opt.amp || 6;
    const color = opt.color || C.cyan;
    ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padT + ch / 4 * i;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillStyle = C.text3; ctx.font = '9px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(fmt(amp - amp / 2 * i, 0), padL - 5, y + 3);
    }
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = padL + cw * i / (data.length - 1);
      const y = padT + ch * (0.5 - v / (amp * 2));
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke();
  }

  /* ---------- 频谱柱状图 ---------- */
  function spectrumChart(canvas, data) {
    const { ctx, w, h } = fitCanvas(canvas);
    const padL = 30, padR = 8, padT = 10, padB = 18;
    const cw = w - padL - padR, ch = h - padT - padB;
    const max = Math.max(...data) * 1.15 || 1;
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.fillStyle = C.text3; ctx.font = '9px sans-serif';
    for (let i = 0; i <= 3; i++) {
      const y = padT + ch / 3 * i;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillText(Math.round(max - max / 3 * i), padL - 5, y + 3);
    }
    const bw = cw / data.length;
    data.forEach((v, i) => {
      const x = padL + bw * i;
      const bh = ch * v / max, y = h - padB - bh;
      const col = v > max * 0.6 ? C.red : v > max * 0.35 ? C.amber : C.cyan;
      ctx.fillStyle = col; ctx.globalAlpha = .85;
      ctx.fillRect(x + .5, y, Math.max(1, bw - 1.5), bh); ctx.globalAlpha = 1;
    });
    ctx.fillStyle = C.text3; ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('0', padL + 4, h - 5); ctx.fillText('频率 Hz →', w - padR - 26, h - 5);
  }

  /* ---------- 健康指数仪表盘 ---------- */
  function gaugeChart(canvas, value) {
    const { ctx, w, h } = fitCanvas(canvas);
    const cx = w / 2, cy = h * 0.62, r = Math.min(w / 2 - 14, h * 0.62);
    const start = Math.PI * 0.85, end = Math.PI * 2.15;
    const col = value >= 80 ? C.green : value >= 60 ? C.amber : value >= 40 ? C.amber : C.red;
    // 背景弧
    ctx.beginPath(); ctx.arc(cx, cy, r, start, end);
    ctx.strokeStyle = '#e8edf5'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
    // 渐变弧
    const grad = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
    grad.addColorStop(0, C.red); grad.addColorStop(.45, C.amber); grad.addColorStop(1, C.green);
    ctx.beginPath(); ctx.arc(cx, cy, r, start, start + (end - start) * value / 100);
    ctx.strokeStyle = grad; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
    // 刻度
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const a = start + (end - start) * i / 10;
      const x1 = cx + Math.cos(a) * (r + 9), y1 = cy + Math.sin(a) * (r + 9);
      const x2 = cx + Math.cos(a) * (r + 14), y2 = cy + Math.sin(a) * (r + 14);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    // 数值
    ctx.fillStyle = col; ctx.font = '700 40px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(value, cx, cy + 8);
    ctx.fillStyle = C.text3; ctx.font = '11px sans-serif';
    ctx.fillText('健康指数 HI', cx, cy + 28);
  }

  /* ============================================================
     等轴测三维场景渲染
     ============================================================ */
  const sceneStates = {};
  function getSceneState(canvas) {
    if (!sceneStates[canvas.id]) sceneStates[canvas.id] = { angle: -0.35, zoom: 1, dragging: false, lastX: 0, lastY: 0, moved: 0, hits: [] };
    return sceneStates[canvas.id];
  }
  function getTile(w, h, st) { return Math.min(w / 7.5, h / 3) * st.zoom; }
  function project(gx, gy, gz, st, w, h) {
    const a = st.angle;
    const rx = gx * Math.cos(a) - gy * Math.sin(a);
    const ry = gx * Math.sin(a) + gy * Math.cos(a);
    const tile = getTile(w, h, st);
    const ox = w / 2, oy = h * 0.56;
    return { x: ox + (rx - ry) * tile * 0.5, y: oy + (rx + ry) * tile * 0.25 - gz * tile * 0.42 };
  }
  function face(ctx, pts, color, alpha = 1) {
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath();
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(100,116,139,.35)'; ctx.lineWidth = .6; ctx.stroke();
  }
  function heatColor(dev, heatOn) {
    if (!heatOn) return statusColor[dev.status];
    if (dev.hi >= 80) return C.green;
    if (dev.hi >= 60) return C.amber;
    return C.red;
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = clamp(Math.round((n >> 16 & 255) * f), 0, 255);
    const g = clamp(Math.round((n >> 8 & 255) * f), 0, 255);
    const b = clamp(Math.round((n & 255) * f), 0, 255);
    return `rgb(${r},${g},${b})`;
  }
  function drawMachine(ctx, dev, st, w, h, heatOn) {
    const s = 0.78;
    const tile = getTile(w, h, st);
    const x = dev.gx, y = dev.gy, hgt = dev.h;
    const base = [
      project(x - s, y - s, 0, st, w, h), project(x + s, y - s, 0, st, w, h),
      project(x + s, y + s, 0, st, w, h), project(x - s, y + s, 0, st, w, h)
    ];
    const top = base.map(p => ({ x: p.x, y: p.y - hgt * tile * .42 }));
    const col = heatColor(dev, heatOn);
    const c0 = project(x, y, 0, st, w, h);
    const gr = tile * 0.35;
    const g = ctx.createRadialGradient(c0.x, c0.y, 0, c0.x, c0.y, gr);
    g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c0.x, c0.y, gr, gr * 0.42, 0, 0, 7); ctx.fill();
    face(ctx, [base[1], base[2], top[2], top[1]], shade(col, .82));
    face(ctx, [base[2], base[3], top[3], top[2]], shade(col, .66));
    face(ctx, top, shade(col, 1));
    if (selectedDevice && selectedDevice.id === dev.id) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath();
      top.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    }
    ctx.fillStyle = C.text; ctx.font = `${clamp(Math.round(tile * 0.1), 9, 13)}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(dev.id, c0.x, top[0].y - 6);
    ctx.fillStyle = col; ctx.font = '9px sans-serif';
    ctx.fillText('HI ' + dev.hi, c0.x, top[0].y - 17);
    return { cx: c0.x, cy: (top[0].y + c0.y) / 2, id: dev.id, r: tile * 0.55 };
  }
  function drawFloor(ctx, st, w, h) {
    ctx.lineWidth = .8; ctx.strokeStyle = 'rgba(100,116,139,.20)';
    for (let i = -1; i <= 4; i++) {
      let a = project(i - 0.5, -1.5, 0, st, w, h), b = project(i - 0.5, 3.5, 0, st, w, h);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      a = project(-1.5, i - 0.5, 0, st, w, h); b = project(3.5, i - 0.5, 0, st, w, h);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  let particleT = 0;
  function drawParticles(ctx, st, w, h) {
    particleT += 0.004;
    for (let k = 0; k < 3; k++) {
      const t = (particleT * (1 + k * .2) + k * .33) % 1;
      const gy = k;
      const a = project(-0.6, gy, 0.25, st, w, h);
      const b = project(2.6, gy, 0.25, st, w, h);
      const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
      ctx.fillStyle = C.cyan; ctx.globalAlpha = .8;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  function renderScene(canvas, mode) {
    if (!canvas) return;
    const { ctx, w, h } = fitCanvas(canvas);
    const st = getSceneState(canvas);
    st.hits = [];
    ctx.strokeStyle = 'rgba(100,116,139,.10)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    if (mode === 'cluster') { renderClusterScene(ctx, st, w, h); return; }
    drawFloor(ctx, st, w, h);
    const heatOn = mode === 'energy' || mode === 'monitor' ? true : true;
    const sorted = [...devices].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
    sorted.forEach(d => st.hits.push(drawMachine(ctx, d, st, w, h, heatOn)));
    drawParticles(ctx, st, w, h);
    ctx.fillStyle = C.text3; ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
    const titles = {
      factory: '工厂全景 · 健康态势热力联动',
      energy: '能耗热力视图 · 按负载着色',
      monitor: '测点态势 · 按健康指数着色'
    };
    ctx.fillText(titles[mode] || '', 12, 18);
  }
  function renderClusterScene(ctx, st, w, h) {
    const nodes = edgeNodes.map((n, i) => {
      const ang = i / edgeNodes.length * Math.PI * 2 + st.angle;
      const rx = w / 2 + Math.cos(ang) * Math.min(w, h) * 0.32;
      const ry = h / 2 + Math.sin(ang) * Math.min(w, h) * 0.30;
      return { ...n, x: rx, y: ry };
    });
    const cloud = { x: w / 2, y: h / 2 };
    nodes.forEach((n, i) => {
      ctx.beginPath(); ctx.moveTo(cloud.x, cloud.y); ctx.lineTo(n.x, n.y);
      ctx.strokeStyle = n.status === 'warn' ? C.amber + '88' : C.cyan + '55'; ctx.lineWidth = 1.3; ctx.stroke();
      nodes.forEach((m, j) => {
        if (j > i && (j - i) % 2 === 0) {
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y);
          ctx.strokeStyle = 'rgba(148,163,184,.35)'; ctx.lineWidth = 1; ctx.stroke();
        }
      });
    });
    ctx.beginPath(); ctx.arc(cloud.x, cloud.y, 24, 0, 7); ctx.fillStyle = 'rgba(8,145,178,.12)'; ctx.fill();
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = C.cyan; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('云端', cloud.x, cloud.y + 4);
    nodes.forEach(n => {
      const col = statusColor[n.status];
      ctx.beginPath(); ctx.arc(n.x, n.y, 20, 0, 7);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(n.x, n.y, 25 + Math.sin(Date.now() / 400 + n.x) * 2, 0, 7);
      ctx.strokeStyle = col + '30'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C.text; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(n.id.replace('EDGE-', 'E'), n.x, n.y + 3);
      ctx.fillStyle = col; ctx.font = '8px sans-serif'; ctx.fillText(n.load + '%', n.x, n.y + 16);
    });
    ctx.fillStyle = C.text3; ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('边缘集群拓扑 · 一致性协同 · PTP 时序同步', 12, 18);
  }
  function bindSceneInteractions(canvas, onClick) {
    const st = getSceneState(canvas);
    canvas.addEventListener('mousedown', e => { st.dragging = true; st.lastX = e.offsetX; st.moved = 0; });
    window.addEventListener('mouseup', () => { st.dragging = false; });
    canvas.addEventListener('mousemove', e => {
      if (st.dragging) {
        const dx = e.offsetX - st.lastX; st.angle += dx * 0.006; st.lastX = e.offsetX; st.moved += Math.abs(dx);
      }
    });
    canvas.addEventListener('click', e => {
      if (st.moved > 4) return;
      if (st.hits) {
        const hit = st.hits.find(h => Math.hypot(h.cx - e.offsetX, h.cy - e.offsetY) < (h.r || 40));
        if (hit && onClick) onClick(hit.id);
      }
    });
    canvas.addEventListener('wheel', e => {
      e.preventDefault(); st.zoom = clamp(st.zoom * (e.deltaY < 0 ? 1.08 : .92), .55, 2.2);
    }, { passive: false });
  }

  /* ============================================================
     渲染：概览
     ============================================================ */
  function kpiCards(container, items, defaultColor = C.cyan) {
    container.innerHTML = items.map(it => `
      <div class="kpi-card" style="--accent:${it.color || defaultColor}">
        <div class="k-label"><span class="k-ico">${it.ico || '◆'}</span>${it.label}</div>
        <div class="k-val">${it.value}<small>${it.unit || ''}</small></div>
        <div class="k-foot">${it.foot || ''}</div>
      </div>`).join('');
  }

  function avgHI() { return Math.round(devices.reduce((s, d) => s + d.hi, 0) / devices.length); }
  function unconfirmedCount() { return alarms.filter(a => a.state === '未确认').length; }

  function renderOverview() {
    kpiCards($('#overviewKpis'), [
      { label: '接入设备总数', ico: '⌁', value: '1,248', unit: '点', foot: '在线率 <b>99.4%</b>' },
      { label: '平均健康指数', ico: '✚', value: avgHI(), unit: '/100', foot: '4 级状态实时判定' },
      { label: '诊断准确率', ico: '◎', value: '96.3', unit: '%', foot: '目标 ≥ <b>95%</b>' },
      { label: '当前告警', ico: '⚠', value: String(unconfirmedCount() + ackAlarmCount), unit: '条', foot: '<b class="down">' + unconfirmedCount() + '</b> 待确认' },
      { label: '实时能耗', ico: 'ϟ', value: fmt(series.energy.at(-1), 1), unit: 'kW', foot: '<b>↓3.2%</b> 较昨日' }
    ]);
    renderScene($('#sceneOverview'), 'factory');
    lineChart($('#chartHI'), series.hi, { color: C.green, min: 60, max: 100 });
    donutChart($('#chartDiagDist'), [
      { label: '规则诊断', value: 42, color: C.cyan },
      { label: '统计诊断', value: 23, color: C.blue },
      { label: '机器学习', value: 20, color: C.purple },
      { label: '深度学习', value: 15, color: C.green }
    ], '100');
    lineChart($('#chartEnergy'), series.energy, { color: C.amber });
    renderOverviewAlarms();
    renderHealthRank();
  }

  function renderLegend(el) {
    if (!el) return;
    el.innerHTML = [
      ['正常 HI≥80', C.green], ['注意 60-80', C.amber], ['异常/严重 <60', C.red]
    ].map(([l, c]) => `<div class="lg"><i style="background:${c}"></i>${l}</div>`).join('');
  }

  function renderOverviewAlarms() {
    $('#overviewAlarms').innerHTML = alarms.slice(0, 4).map(a => `
      <div class="alarm-row ${a.lv}">
        <span class="a-lv" style="background:${a.lv === 'err' ? C.red : a.lv === 'warn' ? C.amber : C.blue}22;color:${a.lv === 'err' ? C.red : a.lv === 'warn' ? C.amber : C.blue}">${a.lv === 'err' ? '严重' : a.lv === 'warn' ? '警告' : '提示'}</span>
        <span class="a-txt">${a.title}</span>
        <span class="a-time">${a.time}</span>
      </div>`).join('');
  }

  function renderHealthRank() {
    const sorted = [...devices].sort((a, b) => a.hi - b.hi).slice(0, 6);
    $('#healthRank').innerHTML = sorted.map(d => {
      const col = statusColor[d.status];
      return `<div class="hr-row"><span class="hr-name">${d.id} ${d.name.split(' ')[0]}</span>
        <div class="hr-bar"><i style="width:${d.hi}%;background:${col}"></i></div>
        <span class="hr-val" style="color:${col}">${d.hi}</span></div>`;
    }).join('');
  }

  /* ============================================================
     渲染：远程状态检测
     ============================================================ */
  function renderMonitor() {
    const abnormal = devices.filter(d => d.status !== 'ok').length;
    kpiCards($('#monitorKpis'), [
      { label: '在线测点', ico: '◉', value: '3,842', unit: '个', foot: '采集周期 <b>≤ 1 s</b>' },
      { label: '状态分级设备', ico: '◈', value: String(abnormal), unit: '台', foot: '正常/注意/异常/严重' },
      { label: '实时数据点', ico: '∿', value: '12.6', unit: 'k/s', foot: '边缘预处理后 <b>-68%</b>' },
      { label: '波形回放', ico: '▤', value: '毫秒级', unit: '', foot: '断点续传 + 高压缩' },
      { label: '数据完整率', ico: '✓', value: '99.98', unit: '%', foot: '清洗 · 去噪 · 重采样' }
    ]);
    renderScene($('#sceneMonitor'), 'monitor');
    renderLegend($('#monitorLegend'));
    renderWave();
    renderMonitorTable();
  }

  function renderWave() {
    const meta = metricMeta[monitorMetric];
    $('#waveTag').textContent = meta.label + ' · ' + meta.unit;
    // 依据指标缩放波形
    const scale = monitorMetric === 'temp' ? 6 : monitorMetric === 'current' ? 3 : monitorMetric === 'speed' ? 100 : 1;
    waveChart($('#chartWave'), series.wave.map(v => v * scale), { amp: scale * 6, color: meta.color });
    spectrumChart($('#chartSpectrum'), series.spectrum);
  }

  function renderMonitorTable() {
    $('#monitorTable').innerHTML = `<thead><tr><th>设备编号</th><th>名称</th><th>振动(mm/s)</th><th>温度(℃)</th><th>电流(A)</th><th>转速(rpm)</th><th>健康指数</th><th>状态分级</th><th>远程交互</th></tr></thead><tbody>` +
      devices.map(d => `<tr><td class="mono">${d.id}</td><td>${d.name}</td>
        <td class="mono">${fmt(d.vib)}</td><td class="mono">${d.temp}</td><td class="mono">${fmt(d.current)}</td><td class="mono">${d.speed}</td>
        <td class="mono">${d.hi}</td>
        <td><span class="tag st-${d.status}">${statusText[d.status]}</span></td>
        <td><button class="act" onclick="window.__app.remoteControl('${d.id}')">远程操作</button></td></tr>`).join('') + `</tbody>`;
  }

  /* ============================================================
     渲染：健康诊断中心
     ============================================================ */
  function renderDiagnosis() {
    const models = diagModels.filter(m => diagModel === 'all' || m.kind === diagModel);
    const avgAcc = (models.reduce((s, m) => s + m.acc, 0) / models.length).toFixed(1);
    kpiCards($('#diagnosisKpis'), [
      { label: '诊断准确率', ico: '◎', value: avgAcc, unit: '%', foot: '目标 ≥ <b>95%</b>' },
      { label: '诊断模型', ico: '⊞', value: String(models.length), unit: '个', foot: '规则/统计/ML/DL' },
      { label: '今日诊断次数', ico: '✚', value: '1,284', unit: '次', foot: '端/边/云协同' },
      { label: '平均诊断时延', ico: '⏱', value: '1.6', unit: 's', foot: '告警到结论 ≤ 2 s' },
      { label: '人工复核反馈', ico: '↺', value: '38', unit: '条', foot: '模型持续优化闭环' }
    ]);
    renderGauge();
    renderRUL();
    renderModelList();
    renderRCA();
    renderReportTable();
  }

  function renderGauge() {
    $('#hiDeviceTag').textContent = selectedDevice.name + ' · ' + statusText[selectedDevice.status];
    gaugeChart($('#gaugeHI'), selectedDevice.hi);
    const trend = selectedDevice.hi > 80 ? '平稳' : selectedDevice.hi > 60 ? '缓慢下降' : '快速劣化';
    $('#gaugeInfo').innerHTML = `
      <div class="gi-row"><span>设备编号</span><b class="mono">${selectedDevice.id}</b></div>
      <div class="gi-row"><span>劣化趋势</span><b style="color:${selectedDevice.hi > 60 ? C.amber : C.red}">${trend}</b></div>
      <div class="gi-row"><span>剩余寿命 RUL</span><b>${selectedDevice.rul} <small style="font-size:10px;color:var(--text-3)">天</small></b></div>
      <div class="gi-row"><span>当前状态</span><span class="gi-level st-${selectedDevice.status}">${statusText[selectedDevice.status]}</span></div>`;
  }

  function renderRUL() {
    const d = selectedDevice;
    const actual = Array.from({ length: 12 }, (_, i) => Math.round(d.hi + (11 - i) * (100 - d.hi) / 14 + rand(-1.5, 1.5)));
    const predict = Array.from({ length: 10 }, (_, i) => Math.max(5, Math.round(actual[11] - i * (actual[11] / 18))));
    forecastChart($('#chartRUL'), actual, predict, { minScale: 0.02 });
  }

  function renderModelList() {
    const models = diagModels.filter(m => diagModel === 'all' || m.kind === diagModel);
    $('#modelList').innerHTML = models.map(m => `<div class="model-row">
      <div class="m-ico" style="background:${m.color}22;color:${m.color}">${m.kind === 'rule' ? '规' : m.kind === 'ml' ? 'ML' : 'DL'}</div>
      <div class="m-main"><div class="m-name">${m.name}</div><div class="m-desc">${m.desc}</div></div>
      <div class="m-acc">${m.acc}%</div>
      <div class="m-bar"><div class="bar"><i style="width:${m.acc}%;background:${m.color}"></i></div></div>
    </div>`).join('');
  }

  function renderRCA() {
    const target = devices.find(d => d.status === 'critical' || d.status === 'bad') || devices[0];
    const factors = [
      { name: '温度异常', v: Math.min(96, Math.round(target.temp)) },
      { name: '振动能量', v: Math.min(96, Math.round(target.vib / 6 * 100)) },
      { name: '电流突增', v: Math.min(96, Math.round(target.current / 45 * 100)) },
      { name: '负载偏高', v: Math.min(96, Math.round(target.load)) }
    ];
    $('#rcaWrap').innerHTML = `
      <div class="rca-root"><div class="r-label">▶ 推断根因（置信度 ${Math.max(...alarms.map(a => a.conf))}%）</div>
        <div class="r-title">${target.name}：${alarms[0].fault} —— 关联测点 ${target.id} + 历史相似故障 12 例</div></div>
      <div class="rca-factors">${factors.map(f => `<div class="rca-factor">
        <span class="f-name">${f.name}</span><div class="f-bar"><i style="width:${f.v}%"></i></div><span class="f-val">${f.v}%</span></div>`).join('')}</div>
      <div class="rca-conclusion">结论：综合频谱 2 倍频能量集中与温升趋势，判定为机械磨损叠加冷却不足，建议按预测性维护计划安排检修，并联动工单系统派发任务。</div>`;
  }

  function renderReportTable() {
    $('#reportCountTag').textContent = '共 ' + reports.length + ' 份报告';
    $('#reportTable').innerHTML = `<thead><tr><th>报告编号</th><th>设备</th><th>诊断结论</th><th>严重度</th><th>健康指数</th><th>置信度</th><th>时间</th><th>复核状态</th><th>操作</th></tr></thead><tbody>` +
      reports.map(r => `<tr><td class="mono">${r.id}</td><td>${r.dev}</td><td>${r.fault}</td>
        <td><span class="tag st-${r.level === '严重' ? 'err' : r.level === '异常' ? 'warn' : r.level === '注意' ? 'info' : 'ok'}">${r.level}</span></td>
        <td class="mono">${r.hi}</td><td class="mono">${r.conf}%</td><td class="mono">${r.time}</td>
        <td><span class="tag ${r.state === '已复核' ? 'st-ok' : 'st-warn'}">${r.state}</span></td>
        <td><button class="act" onclick="window.__app.viewReport('${r.id}')">查看报告</button></td></tr>`).join('') + `</tbody>`;
  }

  /* ============================================================
     渲染：告警与预测维护
     ============================================================ */
  function renderAlarm() {
    kpiCards($('#alarmKpis'), [
      { label: '当前告警', ico: '⚠', value: String(unconfirmedCount()), unit: '条', foot: '未确认 <b>' + unconfirmedCount() + '</b> 条' },
      { label: '严重告警', ico: '⛔', value: '1', unit: '条', foot: '需立即处置' },
      { label: '告警到诊断', ico: '⏱', value: '1.6', unit: 's', foot: '≤ 2 s 目标' },
      { label: '告警收敛率', ico: '⤵', value: '42', unit: '%', foot: '抑制重复告警' },
      { label: '预测维护工单', ico: '✓', value: '4', unit: '个', foot: '运维闭环跟踪' }
    ], C.red);
    $('#navAlarmCount').textContent = unconfirmedCount();
    renderMaintList();
    $('#reliabilityKpis').innerHTML = [
      { label: 'MTBF 平均无故障', val: '1,860', unit: 'h' },
      { label: 'MTTR 平均修复', val: '2.4', unit: 'h' },
      { label: '设备可用率', val: '98.7', unit: '%' },
      { label: '月度故障率', val: '1.3', unit: '%' }
    ].map(k => `<div class="kpi-stat"><label>${k.label}</label><b>${k.val}</b><small>单位：${k.unit}</small></div>`).join('');
    $('#alarmTable').innerHTML = `<thead><tr><th>编号</th><th>等级</th><th>告警内容</th><th>来源</th><th>时间</th><th>诊断结论</th><th>置信度</th><th>状态</th><th>操作</th></tr></thead><tbody>` +
      alarms.map(a => `<tr><td class="mono">${a.id}</td>
        <td><span class="tag" style="background:${a.lv === 'err' ? C.red : a.lv === 'warn' ? C.amber : C.blue}22;color:${a.lv === 'err' ? C.red : a.lv === 'warn' ? C.amber : C.blue}">${a.lv === 'err' ? '严重' : a.lv === 'warn' ? '警告' : '提示'}</span></td>
        <td>${a.title}</td><td class="mono">${a.src}</td><td class="mono">${a.time}</td>
        <td>${a.fault}</td><td class="mono">${a.conf}%</td>
        <td><span class="tag st-${a.state === '未确认' ? 'err' : 'ok'}">${a.state}</span></td>
        <td><button class="act" onclick="window.__app.viewAlarm('${a.id}')">处置预案</button></td></tr>`).join('') + `</tbody>`;
  }

  function renderMaintList() {
    $('#maintList').innerHTML = maintPlans.map(m => {
      const color = m.urgency === '紧急' ? C.red : m.urgency === '计划' ? C.amber : C.green;
      return `<div class="maint-row"><span class="mt-dev">${m.dev}</span>
        <div class="mt-info"><b>${m.task}</b><br>窗口：${m.window} · 备件：${m.spare}</div>
        <span class="mt-tag" style="background:${color}22;color:${color}">${m.urgency}</span></div>`;
    }).join('');
  }

  /* ============================================================
     渲染：工业互联网接入
     ============================================================ */
  function renderIoT() {
    kpiCards($('#iotKpis'), [
      { label: '接入设备总数', ico: '⌁', value: '1,248', unit: '点', foot: '在线率 <b>99.4%</b>' },
      { label: '实时数据点', ico: '∿', value: '12.6', unit: 'k/s', foot: '边缘预处理后 <b>-68%</b>' },
      { label: '协议插件', ico: '⊞', value: '8', unit: '种', foot: '支持<b>热加载</b>' },
      { label: '时序入库延迟', ico: '⏱', value: '38', unit: 'ms', foot: '毫秒级回放' },
      { label: '数据完整率', ico: '✓', value: '99.98', unit: '%', foot: '清洗·去噪·断点续传' }
    ]);
    const protos = [
      ['OPC UA', 'OPC'], ['Modbus TCP', 'MB-T'], ['Modbus RTU', 'MB-R'], ['MQTT', 'MQTT'],
      ['Profinet', 'PN'], ['EtherNet/IP', 'EIP'], ['CAN', 'CAN'], ['IEC 61850', '61850']
    ];
    $('#protoGrid').innerHTML = protos.map((p, i) => `
      <div class="proto"><div class="p-ico">${p[1]}</div><div>
        <div class="p-name">${p[0]}</div>
        <div class="p-sub"><span class="dot ${i === 7 ? 'warn' : 'ok'}"></span>${i === 7 ? '待授权' : '已连接'}</div>
      </div></div>`).join('');
    $('#deviceCountTag').textContent = '共 ' + devices.length + ' 台核心设备';
    $('#deviceTable').innerHTML = `<thead><tr><th>设备编号</th><th>名称</th><th>类型</th><th>所属产线</th><th>接入协议</th><th>温度</th><th>状态</th></tr></thead><tbody>` +
      devices.map(d => `<tr><td class="mono">${d.id}</td><td>${d.name}</td><td>${d.type}</td><td>${d.line}</td><td>${d.proto}</td>
        <td class="mono">${d.temp}℃</td><td><span class="tag st-${d.status}">${statusText[d.status]}</span></td></tr>`).join('') + `</tbody>`;
  }

  /* ============================================================
     渲染：资源调度
     ============================================================ */
  function renderSchedule() {
    kpiCards($('#scheduleKpis'), [
      { label: '资源利用率', ico: '▤', value: '78.6', unit: '%', foot: '较上周期 <b>+3.1%</b>' },
      { label: '任务成功率', ico: '✓', value: '99.2', unit: '%', foot: '含抢占与回退' },
      { label: '平均调度时延', ico: '⏱', value: '12', unit: 'ms', foot: 'SLA 达标' },
      { label: '可调度资源', ico: '⊞', value: '6', unit: '节点', foot: 'CPU/GPU/NPU/带宽' },
      { label: '自动扩缩容', ico: '⤢', value: '4', unit: '次', foot: '本小时' }
    ]);
    $('#strategyTag').textContent = '当前策略：' + strategyNames[strategy];
    const pools = [
      { name: 'CPU 计算资源', used: 72, color: C.cyan },
      { name: 'GPU / NPU 算力', used: 86, color: C.purple },
      { name: '存储资源', used: 58, color: C.green },
      { name: '网络带宽', used: 64, color: C.blue },
      { name: '边缘节点容量', used: 41, color: C.amber }
    ];
    $('#resourcePool').innerHTML = pools.map(p => `
      <div class="res-item"><div class="res-head"><span>${p.name}</span><b>${p.used}%</b></div>
        <div class="res-seg-bar"><i style="width:${p.used}%;background:${p.color}"></i></div></div>`).join('');
    const logs = [
      ['14:31:02', '扩容', 'EDGE-03 负载 > 85%，自动新增 2 个计算实例', 'o'],
      ['14:28:44', '调度', 'T-1051 轴承诊断按最小时延策略迁移至 EDGE-01', ''],
      ['14:22:10', '回退', 'T-1043 执行异常，已回退至本地执行', 'o'],
      ['14:15:38', '抢占', '高优先级告警诊断抢占低优先级归档任务资源', 'g'],
      ['14:09:21', '缩容', '产线二负载下降，释放 3 个空闲实例', 'g'],
      ['14:02:07', '调度', '资源池状态同步完成，一致性校验通过', '']
    ];
    $('#scheduleLog').innerHTML = logs.map(l => `<div class="log-row"><span class="l-time">${l[0]}</span>
      <span class="l-tag ${l[3]}">${l[1]}</span><span class="l-msg">${l[2]}</span></div>`).join('');
  }

  /* ============================================================
     渲染：任务卸载
     ============================================================ */
  function renderOffload() {
    kpiCards($('#offloadKpis'), [
      { label: '运行中任务', ico: '⇄', value: String(tasks.filter(t => t.status === '运行中').length), unit: '个', foot: '总计 ' + tasks.length + ' 个任务' },
      { label: '卸载成功率', ico: '✓', value: '98.7', unit: '%', foot: '异常自动回退' },
      { label: '平均端到端时延', ico: '⏱', value: '51', unit: 'ms', foot: '↓ 12% 环比' },
      { label: '决策时延', ico: '⚡', value: '18', unit: 'ms', foot: '≤ 50 ms 目标' },
      { label: '迁移中断时间', ico: '↺', value: '23', unit: 'ms', foot: '无缝迁移续算' }
    ]);
    $('#taskCountTag').textContent = '共 ' + tasks.length + ' 个任务';
    const placeText = { local: '本地执行', edge: '边缘节点', cloud: '云端' };
    $('#taskTable').innerHTML = `<thead><tr><th>任务编号</th><th>任务名称</th><th>类型</th><th>执行位置</th><th>端到端时延</th><th>状态</th><th>操作</th></tr></thead><tbody>` +
      tasks.map(t => `<tr><td class="mono">${t.id}</td><td>${t.name}</td><td>${t.type}</td>
        <td><span class="tag place-${t.place}">${placeText[t.place]}</span></td>
        <td class="mono">${t.latency} ms</td>
        <td><span class="tag ${t.status === '运行中' ? 'st-ok' : 'st-info'}">${t.status}</span></td>
        <td><button class="act" onclick="window.__app.viewTask('${t.id}')">详情</button></td></tr>`).join('') + `</tbody>`;
    const board = [
      { n: '阈值规则诊断', from: '端侧采集', to: 'local', why: '超低时延，就近执行' },
      { n: '振动特征诊断', from: '端侧采集', to: 'edge', why: '时延敏感 + 算力需求高' },
      { n: 'CNN 轴承故障诊断', from: '边缘预处理', to: 'cloud', why: '重型深度学习，云端高精度' },
      { n: 'RUL 寿命预测训练', from: '边缘聚合', to: 'cloud', why: '计算密集，云端训练' }
    ];
    $('#decisionBoard').innerHTML = board.map(b => `<div class="dec-row"><span class="d-task">${b.n}<br><small style="color:var(--text-3);font-size:10px">${b.why}</small></span>
      <span class="d-route">${b.from} <span class="d-arrow">→</span></span>
      <span class="d-place place-${b.to}">${{ edge: '边缘', local: '本地', cloud: '云端' }[b.to]}</span></div>`).join('');
    renderDAG();
  }

  function renderDAG() {
    const canvas = $('#dagCanvas'); if (!canvas) return;
    const { ctx, w, h } = fitCanvas(canvas);
    const nodes = [
      { x: w * .10, y: h * .50, l: '数据采集', c: C.blue },
      { x: w * .34, y: h * .25, l: '边缘预处理', c: C.cyan },
      { x: w * .34, y: h * .72, l: '特征提取', c: C.cyan },
      { x: w * .60, y: h * .25, l: '边缘推理', c: C.green },
      { x: w * .60, y: h * .72, l: '云端诊断', c: C.purple },
      { x: w * .88, y: h * .50, l: '健康结论', c: C.amber }
    ];
    const edges = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5]];
    edges.forEach(([a, b]) => {
      ctx.beginPath(); ctx.moveTo(nodes[a].x + 38, nodes[a].y); ctx.lineTo(nodes[b].x - 38, nodes[b].y);
      ctx.strokeStyle = 'rgba(8,145,178,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
      const t = (Date.now() / 1400) % 1;
      const px = lerp(nodes[a].x + 38, nodes[b].x - 38, t), py = lerp(nodes[a].y, nodes[b].y, t);
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, 7); ctx.fillStyle = C.cyan; ctx.fill();
    });
    nodes.forEach(n => {
      roundRect(ctx, n.x - 38, n.y - 17, 76, 34, 8);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = n.c; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.text; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(n.l, n.x, n.y + 4);
    });
  }

  /* ============================================================
     渲染：能耗感知
     ============================================================ */
  function renderEnergy() {
    kpiCards($('#energyKpis'), [
      { label: '实时总功率', ico: 'ϟ', value: '312.6', unit: 'kW', foot: '设备/节点/车间三级' },
      { label: '今日累计电量', ico: '▤', value: '5,842', unit: 'kWh', foot: '较昨日 <b>-4.2%</b>' },
      { label: '单位产出能耗', ico: '◈', value: '0.86', unit: 'kWh/件', foot: '优于基准 8%' },
      { label: '碳排放', ico: '☁', value: '3.24', unit: 'tCO₂', foot: '今日累计' },
      { label: '节能收益', ico: '￥', value: '1,280', unit: '元', foot: 'DVFS + 休眠调度' }
    ], C.amber);
    renderScene($('#sceneEnergy'), 'energy');
    $('#energyFlow').innerHTML = devices.slice(0, 6).map(d => {
      const pct = clamp(d.power / 50 * 100, 8, 100);
      return `<div class="ef-node"><span class="ef-label">${d.id}</span>
        <div class="ef-track"><div class="ef-fill" style="width:${pct}%">${fmt(d.power)} kW</div></div>
        <span class="ef-val">${d.load}% 负载</span></div>`;
    }).join('');
    const suggests = [
      ['⚡', '液压压机 P-01 电流突增且处于高负载高能耗区间，已作为故障辅助诊断特征，建议协同调度降低产线二节拍，预计节电 <b>12%</b>。'],
      ['ϟ', '夜间低负荷时段启用 <b>DVFS 降频</b> 与节点休眠策略，预计节省 340 kWh/日。'],
      ['◈', '机械臂 R-02 能耗/产出比偏高，建议结合健康诊断安排能效检修，避免空转损耗。'],
      ['☁', '已通过<b>批处理合并执行</b>减少任务碎片，本小时降低云端能耗 8.3%。']
    ];
    $('#suggestList').innerHTML = suggests.map(s => `<div class="suggest"><span class="s-ico">${s[0]}</span><div>${s[1]}</div></div>`).join('');
  }

  /* ============================================================
     渲染：多节点协调
     ============================================================ */
  function renderCluster() {
    kpiCards($('#clusterKpis'), [
      { label: '在线节点', ico: '⊞', value: '6', unit: '个', foot: '集群健康度 <b>94.5%</b>' },
      { label: '心跳正常率', ico: '♥', value: '99.6', unit: '%', foot: 'PTP/NTP 时序同步' },
      { label: '协同诊断次数', ico: '⇄', value: '328', unit: '次', foot: '本小时' },
      { label: '故障转移', ico: '↺', value: '2', unit: '次', foot: 'RTO ≤ 30 s' },
      { label: '安全链路', ico: '🔒', value: '6/6', unit: '加密', foot: '鉴权 + TLS' }
    ]);
    renderScene($('#sceneCluster'), 'cluster');
    $('#nodeHealth').innerHTML = edgeNodes.map(n => `<div class="nh-item">
      <div class="nh-ring" style="--p:${n.health}"><span>${n.health}</span></div>
      <div class="nh-info"><b>${n.id} <span class="tag st-${n.status}">${n.role}</span></b><small>${n.ip} · 负载 ${n.load}%</small></div>
    </div>`).join('');
    const logs = [
      ['14:30:12', '切换', 'EDGE-01 主节点心跳正常，主备状态同步完成', 'g'],
      ['14:24:50', '转移', 'EDGE-03 负载过高，3 个诊断任务副本迁移至 EDGE-04', 'o'],
      ['14:18:03', '同步', '集群状态一致性校验通过（Raft 协议）', ''],
      ['14:11:27', '协同', '跨节点联合诊断：机械臂 R-01 多源数据关联完成', 'g'],
      ['14:05:44', '恢复', 'EDGE-02 网络抖动恢复，重新加入集群', 'g']
    ];
    $('#clusterLog').innerHTML = logs.map(l => `<div class="log-row"><span class="l-time">${l[0]}</span>
      <span class="l-tag ${l[3]}">${l[1]}</span><span class="l-msg">${l[2]}</span></div>`).join('');
  }

  /* ============================================================
     渲染：接口与集成
     ============================================================ */
  function renderIntegration() {
    const cards = [
      { ico: '↑', title: '北向接口', desc: '对接上层 MES / EAM / ERP / SCADA 与第三方平台', chips: ['RESTful API', 'MQTT', 'WebSocket'], flow: ['诊断平台', 'MES', 'EAM', '第三方'] },
      { ico: '↓', title: '南向接口', desc: '标准工业网关协议适配，边缘节点即接即用与自动注册', chips: ['OPC UA', 'Modbus', 'Profinet', 'EtherNet/IP'], flow: ['网关', '边缘节点', '设备'] },
      { ico: '⇅', title: '数据开放', desc: '状态数据、诊断结论、健康指数、能耗、调度日志开放 API 与订阅推送', chips: ['状态数据 API', '诊断结论', '健康指数', '能耗 API'], flow: ['数据源', '开放 API', '订阅方'] },
      { ico: '⚙', title: '算法接口', desc: '预留诊断模型、卸载策略、调度算法的模型替换与在线更新入口', chips: ['诊断模型', '卸载策略', '调度算法', '在线更新'], flow: ['模型仓库', '推理服务', '决策引擎'] }
    ];
    $('#integrationGrid').innerHTML = cards.map(c => `<div class="int-card">
      <h3><span class="i-ico">${c.ico}</span>${c.title}</h3>
      <div class="i-desc">${c.desc}</div>
      <div class="int-list">${c.chips.map(x => `<span class="int-chip"><i></i>${x}</span>`).join('')}</div>
      <div class="int-flow">${c.flow.map((n, i) => `${i ? '<span class="arr">→</span>' : ''}<span class="node">${n}</span>`).join('')}</div>
    </div>`).join('');
  }

  /* ============================================================
     弹窗
     ============================================================ */
  function openModal(title, html) {
    $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html;
    $('#modalMask').classList.add('show');
  }
  function closeModal() { $('#modalMask').classList.remove('show'); }

  function viewDeviceDetail(id) {
    const d = devices.find(x => x.id === id); if (!d) return;
    openModal(d.name + ' · 健康详情', `
      <div class="dd-grid">
        <div class="dd-cell"><label>设备编号</label><b class="mono">${d.id}</b></div>
        <div class="dd-cell"><label>所属产线</label><b>${d.line}</b></div>
        <div class="dd-cell"><label>健康指数</label><b style="color:${statusColor[d.status]}">${d.hi}</b></div>
        <div class="dd-cell"><label>状态分级</label><b style="color:${statusColor[d.status]}">${statusText[d.status]}</b></div>
        <div class="dd-cell"><label>剩余寿命</label><b>${d.rul} 天</b></div>
        <div class="dd-cell"><label>温度</label><b>${d.temp} ℃</b></div>
        <div class="dd-cell"><label>振动</label><b>${fmt(d.vib)} mm/s</b></div>
        <div class="dd-cell"><label>电流</label><b>${fmt(d.current)} A</b></div>
      </div>
      <div class="dd-bar"><div class="row"><span>健康指数 HI</span><span>${d.hi}/100</span></div>
        <div class="bar"><i style="width:${d.hi}%;background:${statusColor[d.status]}"></i></div></div>
      <p style="margin-top:14px;font-size:11.5px;color:var(--text-3);line-height:1.6">
        该设备测点经边缘网关实时采集，映射至三维模型并按健康指数着色。支持远程启停采集、标定与参数下发。</p>`);
  }

  /* ============================================================
     视图切换
     ============================================================ */
  const chartRenderers = {
    overview: () => {
      renderOverview();
    },
    monitor: () => { renderScene($('#sceneMonitor'), 'monitor'); renderWave(); },
    diagnosis: () => { renderGauge(); renderRUL(); },
    alarm: () => {
      barChart($('#chartAlarmTrend'), series.alarmTrend.map((v, i) => ({ label: i % 4 === 0 ? pad(i) : '', value: v, color: v > 6 ? C.red : v > 3 ? C.amber : C.cyan })));
      donutChart($('#chartAlarmDist'), [
        { label: '严重', value: 1, color: C.red }, { label: '警告', value: 2, color: C.amber }, { label: '提示', value: 2, color: C.blue }
      ], '5');
    },
    iot: () => { lineChart($('#chartThroughput'), series.throughput, { color: C.cyan, min: 0 }); },
    schedule: () => { barChart($('#chartSchedEval'), [
      { label: '<20ms', value: 34, color: C.green }, { label: '20-50', value: 42, color: C.cyan },
      { label: '50-100', value: 16, color: C.blue }, { label: '>100', value: 6, color: C.amber }
    ]); },
    offload: () => { renderDAG(); },
    energy: () => { renderScene($('#sceneEnergy'), 'energy'); forecastChart($('#chartForecast'), series.forecast.slice(0, 12), series.forecast.slice(12)); },
    cluster: () => { renderScene($('#sceneCluster'), 'cluster'); },
    integration: () => {}
  };

  let currentView = 'overview';
  function switchView(view) {
    currentView = view;
    $$('.view').forEach(v => v.classList.remove('active'));
    const target = $('#view-' + view); if (target) target.classList.add('active');
    $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
    requestAnimationFrame(() => { chartRenderers[view] && chartRenderers[view](); });
  }

  /* ============================================================
     事件绑定
     ============================================================ */
  function bindEvents() {
    $('#nav').addEventListener('click', e => {
      const btn = e.target.closest('.nav-item'); if (btn) switchView(btn.dataset.view);
    });
    $$('[data-goto]').forEach(el => el.addEventListener('click', () => switchView(el.dataset.goto)));

    function tick() {
      const d = new Date();
      $('#clockTime').textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      $('#clockDate').textContent = `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
    }
    tick(); setInterval(tick, 1000);

    bindSceneInteractions($('#sceneOverview'), id => {
      selectedDevice = devices.find(d => d.id === id) || selectedDevice;
      switchView('diagnosis'); toast('已定位设备 ' + id + ' 的健康诊断');
    });
    bindSceneInteractions($('#sceneMonitor'), id => viewDeviceDetail(id));
    bindSceneInteractions($('#sceneEnergy'), id => viewDeviceDetail(id));

    $('#monitorMetric').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('#monitorMetric button').forEach(x => x.classList.toggle('active', x === b));
      monitorMetric = b.dataset.metric;
      renderWave();
      toast('已切换至' + metricMeta[monitorMetric].label + '实时波形');
    });

    $('#diagModelSeg').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('#diagModelSeg button').forEach(x => x.classList.toggle('active', x === b));
      diagModel = b.dataset.model;
      renderDiagnosis();
      toast('诊断模型已切换');
    });

    $('#strategySeg').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('#strategySeg button').forEach(x => x.classList.toggle('active', x === b));
      strategy = b.dataset.strategy;
      $('#strategyTag').textContent = '当前策略：' + strategyNames[strategy];
      toast('调度策略已切换为：' + strategyNames[strategy]);
    });

    $('#btnNewTask').addEventListener('click', () => {
      const id = 'T-' + (1052 + randInt(0, 40));
      tasks.unshift({ id, name: pick(['轴承故障诊断', '振动特征分析', 'RUL 寿命预测', '根因关联分析']), type: pick(['时延敏感', '计算密集', '数据密集']), place: pick(['local', 'edge', 'cloud']), latency: randInt(8, 120), status: '运行中' });
      renderOffload(); renderDAG(); toast('已创建任务 ' + id + ' 并下发卸载决策');
    });

    $('#btnRefresh').addEventListener('click', () => { pushData(); refreshCharts(); toast('数据已刷新'); });

    $('#btnAckAll').addEventListener('click', () => {
      alarms.forEach(a => a.state = '已确认'); ackAlarmCount = 0; renderAlarm(); toast('全部告警已确认');
    });

    $('#modalClose').addEventListener('click', closeModal);
    $('#modalMask').addEventListener('click', e => { if (e.target === $('#modalMask')) closeModal(); });

    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => chartRenderers[currentView] && chartRenderers[currentView](), 120); });

    const legendHtml = `<div class="lg"><i style="background:${C.green}"></i>正常 HI≥80</div>
      <div class="lg"><i style="background:${C.amber}"></i>注意 60-80</div>
      <div class="lg"><i style="background:${C.red}"></i>异常/严重 &lt;60</div>`;
    $('#sceneLegend').innerHTML = legendHtml;

    window.__app = {
      viewTask: id => {
        const t = tasks.find(x => x.id === id); if (t) openModal('任务 ' + t.id + ' 详情', `
          <div class="dd-grid">
            <div class="dd-cell"><label>任务名称</label><b>${t.name}</b></div>
            <div class="dd-cell"><label>任务类型</label><b>${t.type}</b></div>
            <div class="dd-cell"><label>执行位置</label><b>${{ local: '本地', edge: '边缘', cloud: '云端' }[t.place]}</b></div>
            <div class="dd-cell"><label>端到端时延</label><b>${t.latency} ms</b></div>
          </div>
          <p style="margin-top:14px;font-size:11.5px;color:var(--text-3);line-height:1.6">
          卸载决策引擎综合网络时延、节点负载、能耗成本与数据隐私动态选择执行位置，支持部分卸载与任务迁移，异常时自动回退本地。</p>`);
      },
      viewAlarm: id => {
        const a = alarms.find(x => x.id === id); if (a) openModal('告警 ' + a.id + ' · 处置预案', `
          <div style="font-size:13px;line-height:1.7">
            <p><b>告警内容：</b>${a.title}</p>
            <p><b>来源：</b>${a.src}　<b>时间：</b>${a.time}　<b>置信度：</b>${a.conf}%</p>
            <p style="margin-top:10px;color:var(--amber)"><b>诊断结论与根因：</b></p>
            <p>${a.fault} — ${a.cause}</p>
            <p style="margin-top:10px;color:var(--green)"><b>联动处置预案：</b></p>
            <p>1. 自动关联三维场景定位并高亮测点；2. 基于健康指数与 RUL 生成预测维护计划；
            3. 联动工单系统派发检修任务并跟踪备件；4. 协同资源调度降低相关产线负载。</p>
          </div>`);
      },
      viewReport: id => {
        const r = reports.find(x => x.id === id); if (r) openModal('诊断报告 ' + r.id, `
          <div class="dd-grid">
            <div class="dd-cell"><label>设备</label><b>${r.dev}</b></div>
            <div class="dd-cell"><label>诊断结论</label><b>${r.fault}</b></div>
            <div class="dd-cell"><label>严重度</label><b>${r.level}</b></div>
            <div class="dd-cell"><label>健康指数</label><b>${r.hi}</b></div>
            <div class="dd-cell"><label>置信度</label><b>${r.conf}%</b></div>
            <div class="dd-cell"><label>复核状态</label><b>${r.state}</b></div>
          </div>
          <p style="margin-top:14px;font-size:11.5px;color:var(--text-3);line-height:1.6">
          报告含故障类型、部位、严重度、处理建议与备件推荐。人工复核结果将回流至模型库用于持续优化闭环。</p>`);
      },
      remoteControl: id => {
        const d = devices.find(x => x.id === id); if (d) openModal('远程交互 · ' + d.name, `
          <div style="font-size:12.5px;line-height:1.8">
            <p>当前状态：<b style="color:${statusColor[d.status]}">${statusText[d.status]}</b>　健康指数：<b>${d.hi}</b></p>
            <p style="margin-top:10px;color:var(--cyan)"><b>可执行远程操作：</b></p>
            <p>• 远程启停采集　• 远程标定　• 参数下发与配置　• 采集周期调整</p>
          </div>
          <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
            <button class="btn primary" onclick="window.__app.doRemote('${id}','启动采集')">启动采集</button>
            <button class="btn" onclick="window.__app.doRemote('${id}','远程标定')">远程标定</button>
            <button class="btn" onclick="window.__app.doRemote('${id}','参数下发')">参数下发</button>
          </div>`);
      },
      doRemote: (id, act) => { closeModal(); toast('已对 ' + id + ' 执行：' + act); }
    };
  }

  /* ============================================================
     实时数据模拟
     ============================================================ */
  function pushData() {
    const push = (arr, val, min, max) => { arr.push(clamp(val, min, max)); if (arr.length > 40) arr.shift(); };
    push(series.hi, lerp(series.hi.at(-1), rand(84, 95), .4), 70, 100);
    push(series.energy, lerp(series.energy.at(-1), rand(240, 350), .4), 200, 380);
    push(series.throughput, lerp(series.throughput.at(-1), rand(1100, 2500), .4), 800, 2800);
    // 设备数据微扰
    devices.forEach(d => {
      d.temp = clamp(Math.round(d.temp + rand(-1.5, 1.5)), 30, 95);
      d.load = clamp(Math.round(d.load + rand(-3, 3)), 20, 99);
      d.power = clamp(d.power + rand(-.6, .6), 8, 55);
      d.vib = clamp(d.vib + rand(-.15, .15), .3, 6.2);
      d.hi = clamp(Math.round(d.hi + rand(-.8, .8)), 10, 99);
      d.status = hiStatus(d.hi);
    });
    series.wave = series.wave.slice(1).concat(Math.sin(series.wave.length / 6) * 1.2 + rand(-.3, .3));
    series.spectrum = series.spectrum.map((v, i) => clamp(v + rand(-2, 2), 2, (i < 12 ? 46 : 26)));
  }

  function refreshCharts() {
    if (currentView === 'overview') chartRenderers.overview();
    else if (currentView === 'monitor') chartRenderers.monitor();
    else if (currentView === 'diagnosis') chartRenderers.diagnosis();
    else if (currentView === 'alarm') chartRenderers.alarm();
    else if (currentView === 'iot') chartRenderers.iot();
    else if (currentView === 'schedule') chartRenderers.schedule();
    else if (currentView === 'energy') chartRenderers.energy();
    else if (currentView === 'cluster') chartRenderers.cluster();
    else if (currentView === 'offload') chartRenderers.offload();
  }

  /* ============================================================
     初始化
     ============================================================ */
  function init() {
    renderIoT(); renderSchedule(); renderOffload(); renderEnergy();
    renderCluster(); renderAlarm(); renderIntegration();
    renderMonitor(); renderDiagnosis(); renderOverview();
    bindEvents();
    switchView('overview');

    $('#topDevices').textContent = '1,248';
    $('#topHI').textContent = avgHI() + ' /100';
    $('#topAcc').textContent = '96.3%';

    setInterval(() => { pushData(); refreshCharts(); }, 2500);
    setInterval(() => {
      if (currentView === 'overview') renderScene($('#sceneOverview'), 'factory');
      else if (currentView === 'monitor') renderScene($('#sceneMonitor'), 'monitor');
      else if (currentView === 'energy') renderScene($('#sceneEnergy'), 'energy');
      else if (currentView === 'cluster') renderScene($('#sceneCluster'), 'cluster');
    }, 60);
    setInterval(() => {
      series.alarmTrend.shift(); series.alarmTrend.push(randInt(0, 9));
      if (currentView === 'alarm') chartRenderers.alarm();
    }, 5000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
