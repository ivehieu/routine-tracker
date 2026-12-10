/* Routine Tracker — Lía & Híu
 * Dữ liệu lưu trong máy (localStorage). Nếu điền API (Google Apps Script web app)
 * thì dữ liệu sẽ đồng bộ qua Google Sheet để 2 người xem chung.
 */
const API = 'https://script.google.com/macros/s/AKfycbzVKul7fmjYBz95Ja0W8hWtwRdDX7RV9g1Nq7CI5oKFyClswPhFpmyCOFO5FxlarugFGA/exec'; // dán URL web app Apps Script vào đây, VD: 'https://script.google.com/macros/s/XXX/exec'

const USERS = [
  { id: 'lia', name: 'Lía' },
  { id: 'hiu', name: 'Híu' },
];

const DEFAULT_ROUTINES = [
  {
    id: 'one-leg-eyes-closed',
    name: 'Đứng 1 chân nhắm mắt',
    desc: 'Nhắm mắt, đứng trụ 1 chân lâu nhất có thể. Ghi số giây trụ được cho từng chân.',
    metrics: [
      { key: 'left', label: 'Chân trái', unit: 'giây', timer: true },
      { key: 'right', label: 'Chân phải', unit: 'giây', timer: true },
    ],
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
  },
];

const SERIES_VARS = ['--series-1', '--series-2', '--series-3', '--series-4'];
const LS_KEY = 'routine-tracker-v1';
const LS_USER = 'routine-tracker-user';
const LS_QUEUE = 'routine-tracker-queue';
const LS_SYNCED = 'routine-tracker-synced';

/* ---------- state ---------- */
let state = loadState();
let currentUser = localStorage.getItem(LS_USER) || 'hiu';
let queue = JSON.parse(localStorage.getItem(LS_QUEUE) || '[]');
let editingRoutineId = null;
const ui = { tab: 'progress', pRange: '30', date: todayStr(), hRoutine: null, hWho: 'me', hRange: '30' };

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_KEY));
    if (s && Array.isArray(s.routines) && Array.isArray(s.records)) return s;
  } catch (e) {}
  return { routines: structuredClone(DEFAULT_ROUTINES), records: [] };
}
function saveState() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
function saveQueue() { localStorage.setItem(LS_QUEUE, JSON.stringify(queue)); }

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function pad(n) { return String(n).padStart(2, '0'); }
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function shiftDate(str, days) {
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}
function fmtDate(str, withYear) { const [y, m, d] = str.split('-'); return withYear ? `${d}/${m}/${y}` : `${d}/${m}`; }
function weekday(str) { const [y, m, d] = str.split('-').map(Number); return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(y, m - 1, d).getDay()]; }
function fmtNum(v) { if (v == null || v === '' || isNaN(v)) return '–'; return Number(v).toLocaleString('vi-VN', { maximumFractionDigits: 1 }); }
function uid() { return Math.random().toString(36).slice(2, 10); }
function slug(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'routine';
}
function userTag(id) { return `<span class="who who-${esc(id)}">${esc(userName(id))}</span>`; }
function userName(id) { return (USERS.find(u => u.id === id) || {}).name || id; }
function recordId(userId, routineId, date) { return `${userId}__${routineId}__${date}`; }
function activeRoutines() { return state.routines.filter(r => !r.archived); }
function getRoutine(id) { return state.routines.find(r => r.id === id); }
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function seriesColor(i) { return `var(${SERIES_VARS[i % SERIES_VARS.length]})`; }

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.id = 'confetti'; document.body.appendChild(c);
  const dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr; const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const cs = getComputedStyle(document.documentElement);
  const colors = ['--brand', '--lia', '--hiu', '--streak', '--pr', '--success'].map(v => cs.getPropertyValue(v).trim());
  const ps = Array.from({ length: 140 }, () => ({
    x: W / 2 + (Math.random() - .5) * 80, y: H * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4,
    r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4,
    col: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, W, H);
    ps.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
    if (t - t0 < 2600) requestAnimationFrame(frame); else c.remove();
  })(t0);
}

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}

/* ---------- sync (Google Apps Script) ---------- */
function setSync(text) { $('#syncStatus').textContent = text; }

async function apiPost(op) {
  const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(op) });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'API error');
  return data;
}

let flushing = null;
function flushQueue() {
  if (!API || !queue.length) return Promise.resolve(true);
  if (flushing) return flushing; // chỉ 1 vòng gửi chạy cùng lúc
  flushing = (async () => {
    setSync('Đang đồng bộ…');
    while (queue.length) {
      try { await apiPost(queue[0]); queue.shift(); saveQueue(); }
      catch (e) { setSync('⚠ Chưa đồng bộ được (' + queue.length + ')'); return false; }
    }
    setSync('✓ Đã đồng bộ');
    return true;
  })().finally(() => { flushing = null; });
  return flushing;
}

function enqueue(op) {
  if (!API) return;
  queue.push(op); saveQueue(); flushQueue();
}

async function pullRemote() {
  if (!API) { setSync('Lưu trên máy này'); return; }
  setSync('Đang tải…');
  try {
    await flushQueue();
    const res = await fetch(API + (API.includes('?') ? '&' : '?') + 'action=all&t=' + Date.now());
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);
    // Lần đầu máy này đồng bộ: đẩy những gì chỉ có trên máy lên Sheet, không làm mất dữ liệu cũ
    const firstSync = localStorage.getItem(LS_SYNCED) !== API;
    const remoteRoutineIds = new Set(data.routines.map(r => r.id));
    const remoteRecordIds = new Set(data.records.map(r => r.id));
    const localOnlyRoutines = firstSync ? state.routines.filter(r => !remoteRoutineIds.has(r.id)) : [];
    const localOnlyRecords = firstSync ? state.records.filter(r => !remoteRecordIds.has(r.id)) : [];
    if (!data.routines.length && !localOnlyRoutines.length) localOnlyRoutines.push(...state.routines);
    state.routines = data.routines.concat(localOnlyRoutines);
    state.records = data.records.concat(localOnlyRecords);
    localOnlyRoutines.forEach(r => enqueue({ action: 'upsertRoutine', item: r }));
    localOnlyRecords.forEach(r => enqueue({ action: 'upsertRecord', item: r }));
    localStorage.setItem(LS_SYNCED, API);
    saveState();
    setSync(queue.length ? '⚠ Chưa đồng bộ được (' + queue.length + ')' : '✓ Đã đồng bộ');
    render();
  } catch (e) {
    setSync('⚠ Offline — đang dùng dữ liệu trên máy');
  }
}

/* ---------- mutations ---------- */
function upsertRecord(rec) {
  const i = state.records.findIndex(r => r.id === rec.id);
  if (i >= 0) state.records[i] = rec; else state.records.push(rec);
  saveState(); enqueue({ action: 'upsertRecord', item: rec });
}
function deleteRecord(id) {
  state.records = state.records.filter(r => r.id !== id);
  saveState(); enqueue({ action: 'deleteRecord', id });
}
function upsertRoutine(r) {
  const i = state.routines.findIndex(x => x.id === r.id);
  if (i >= 0) state.routines[i] = r; else state.routines.push(r);
  saveState(); enqueue({ action: 'upsertRoutine', item: r });
}

/* ---------- render: header ---------- */
function renderUsers() {
  $('#userSwitch').innerHTML = USERS.map(u =>
    `<button role="tab" data-user="${u.id}" class="${u.id === currentUser ? 'on' : ''}" aria-selected="${u.id === currentUser}">${esc(u.name)}</button>`).join('');
}

/* ---------- render: log ---------- */
const timers = {}; // key -> {start, raf}

function renderLog() {
  $('#logDate').value = ui.date;
  $('#nextDay').disabled = ui.date >= todayStr();
  const list = activeRoutines();
  if (!list.length) {
    $('#logCards').innerHTML = `<div class="card empty">Chưa có routine nào. Vào tab <b>Routine</b> để tạo.</div>`;
    return;
  }
  $('#logCards').innerHTML = list.map(r => {
    const rec = state.records.find(x => x.id === recordId(currentUser, r.id, ui.date));
    const best = bestOf(r, currentUser);
    const st = streak(r.id, currentUser);
    const isToday = ui.date === todayStr();
    return `
    <div class="card" data-routine="${esc(r.id)}">
      <h3>${esc(r.name)}<span class="streak-chip ${st ? '' : 'off'}" title="Chuỗi ngày liên tiếp">🔥 ${st}</span>${rec ? '<span class="done-tag">✓ Đã ghi</span>' : ''}</h3>
      ${r.desc ? `<p class="desc">${esc(r.desc)}</p>` : ''}
      ${r.metrics.map((m, i) => `
        <div class="metric">
          <div class="label"><span class="swatch" style="background:${seriesColor(i)}"></span>${esc(m.label)}
            ${best[m.key] != null ? `<span class="hint">· 🏆 ${fmtNum(best[m.key])} ${esc(m.unit)}</span>` : ''}</div>
          <div class="inputs">
            ${m.timer ? `<button type="button" class="timer-btn" data-timer="${esc(r.id)}|${esc(m.key)}">⏱ Bấm giờ</button>` : ''}
            <input type="number" inputmode="decimal" min="0" step="0.1" data-key="${esc(m.key)}" value="${rec && rec.values[m.key] != null ? rec.values[m.key] : ''}" aria-label="${esc(m.label)}">
            <span class="unit">${esc(m.unit)}</span>
          </div>
        </div>`).join('')}
      <input class="note-input" data-note placeholder="Ghi chú (tuỳ chọn)" value="${esc(rec?.note || '')}">
      <div class="actions">
        <span class="meta">${isToday && !rec ? `<span class="motivate">${st ? `Ghi hôm nay để lên 🔥 ${st + 1} ngày!` : 'Bắt đầu chuỗi mới hôm nay! 💪'}</span>` : rec ? 'Cập nhật ' + new Date(rec.updatedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : `${weekday(ui.date)}, ${fmtDate(ui.date, true)}`}</span>
        <div class="row">
          ${rec ? `<button class="btn small danger" data-del="${esc(rec.id)}">Xoá</button>` : ''}
          <button class="btn primary" data-save="${esc(r.id)}">${rec ? 'Cập nhật' : 'Lưu kết quả'}</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function bestOf(routine, userId) {
  const best = {};
  state.records.filter(x => x.routineId === routine.id && x.userId === userId).forEach(x => {
    routine.metrics.forEach(m => {
      const v = x.values[m.key];
      if (v != null && (best[m.key] == null || v > best[m.key])) best[m.key] = v;
    });
  });
  return best;
}

function toggleTimer(btn) {
  const key = btn.dataset.timer;
  const card = btn.closest('.card');
  const input = card.querySelector(`input[data-key="${CSS.escape(key.split('|')[1])}"]`);
  const t = timers[key];
  if (t) {
    cancelAnimationFrame(t.raf);
    const secs = Math.round((performance.now() - t.start) / 100) / 10;
    delete timers[key];
    input.value = secs;
    btn.classList.remove('running');
    btn.textContent = '⏱ Bấm lại';
    if (navigator.vibrate) navigator.vibrate(60);
    return;
  }
  const start = performance.now();
  const tick = () => {
    btn.textContent = '■ ' + ((performance.now() - start) / 1000).toFixed(1) + 's';
    timers[key].raf = requestAnimationFrame(tick);
  };
  timers[key] = { start, raf: 0 };
  btn.classList.add('running');
  tick();
}

function saveFromCard(routineId) {
  const r = getRoutine(routineId);
  const card = $(`.card[data-routine="${CSS.escape(routineId)}"]`);
  const values = {};
  let any = false;
  for (const m of r.metrics) {
    const raw = card.querySelector(`input[data-key="${CSS.escape(m.key)}"]`).value.trim().replace(',', '.');
    if (raw === '') { values[m.key] = null; continue; }
    const v = Number(raw);
    if (isNaN(v) || v < 0) { toast(`Giá trị "${m.label}" không hợp lệ`); return; }
    values[m.key] = v; any = true;
  }
  if (!any) { toast('Nhập ít nhất 1 chỉ số'); return; }
  const id = recordId(currentUser, routineId, ui.date);
  const prev = state.records.find(x => x.id === id);
  const prevBest = {};
  state.records.filter(x => x.routineId === routineId && x.userId === currentUser && x.id !== id).forEach(x =>
    r.metrics.forEach(m => { const v = x.values[m.key]; if (v != null && (prevBest[m.key] == null || v > prevBest[m.key])) prevBest[m.key] = v; }));
  const prs = r.metrics.filter(m => values[m.key] != null && prevBest[m.key] != null && values[m.key] > prevBest[m.key]);
  upsertRecord({
    id, userId: currentUser, routineId, date: ui.date, values,
    note: card.querySelector('[data-note]').value.trim(),
    createdAt: prev?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  render();
  const st = streak(routineId, currentUser);
  if (prs.length) {
    celebrate();
    toast(`🏆 Kỷ lục mới! ${prs.map(m => `${m.label} ${fmtNum(values[m.key])}${m.unit === 'giây' ? 's' : ' ' + m.unit}`).join(' · ')}`);
  } else if (ui.date === todayStr() && !prev && st > 1) {
    toast(`🔥 Chuỗi ${st} ngày! Giỏi lắm ${userName(currentUser)}!`);
  } else {
    toast(`✓ Đã lưu cho ${userName(currentUser)} · ${fmtDate(ui.date)}`);
  }
}

/* ---------- render: history ---------- */
function renderHistory() {
  const list = state.routines;
  if (!ui.hRoutine || !getRoutine(ui.hRoutine)) ui.hRoutine = activeRoutines()[0]?.id || list[0]?.id;
  $('#hRoutine').innerHTML = list.map(r => `<option value="${esc(r.id)}" ${r.id === ui.hRoutine ? 'selected' : ''}>${esc(r.name)}${r.archived ? ' (đã ẩn)' : ''}</option>`).join('');
  $$('#hWho button').forEach(b => b.classList.toggle('on', b.dataset.v === ui.hWho));
  $$('#hRange button').forEach(b => b.classList.toggle('on', b.dataset.v === ui.hRange));
  $('#hWho button[data-v=me]').textContent = userName(currentUser);

  const r = getRoutine(ui.hRoutine);
  if (!r) { $('#hStats').innerHTML = ''; $('#hCharts').innerHTML = '<div class="card empty">Chưa có routine.</div>'; $('#hTable').innerHTML = ''; return; }

  const end = todayStr();
  const start = ui.hRange === 'all' ? null : shiftDate(end, -(Number(ui.hRange) - 1));
  const users = ui.hWho === 'both' ? USERS.map(u => u.id) : [currentUser];
  const recs = state.records
    .filter(x => x.routineId === r.id && users.includes(x.userId) && (!start || x.date >= start))
    .sort((a, b) => a.date.localeCompare(b.date) || a.userId.localeCompare(b.userId));

  // stats
  $('#hStats').innerHTML = users.map(u => {
    const mine = recs.filter(x => x.userId === u);
    const prefix = users.length > 1 ? userTag(u) + ' · ' : '';
    const ucls = users.length > 1 ? ' u-' + u : '';
    return r.metrics.map(m => {
      const vals = mine.map(x => x.values[m.key]).filter(v => v != null);
      const best = vals.length ? Math.max(...vals) : null;
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
      return `<div class="stat${ucls}"><div class="k">${prefix}${esc(m.label)}</div>
        <div class="v">${fmtNum(best)} <small>${esc(m.unit)} cao nhất</small></div>
        <div class="k">TB ${fmtNum(avg)} ${esc(m.unit)} · ${vals.length} lần</div></div>`;
    }).join('') + `<div class="stat${ucls}"><div class="k">${prefix}Chuỗi ngày liên tiếp</div><div class="v">${streak(r.id, u)} <small>ngày</small></div></div>`;
  }).join('');

  // charts: small multiples, 1 per user, same y-scale
  const allVals = recs.flatMap(x => r.metrics.map(m => x.values[m.key])).filter(v => v != null);
  const yMax = niceMax(allVals.length ? Math.max(...allVals) : 10);
  const firstDate = start || (recs[0]?.date ?? end);
  $('#hCharts').innerHTML = users.map(u => {
    const mine = recs.filter(x => x.userId === u);
    return `<div class="card chart-card u-${u}">
      <h4>${esc(r.name)} — ${userTag(u)}</h4>
      <p class="cap">Số ${esc(r.metrics[0]?.unit || '')} mỗi ngày, ${start ? fmtDate(start) : fmtDate(firstDate)} – ${fmtDate(end)}</p>
      ${r.metrics.length > 1 ? `<div class="legend">${r.metrics.map((m, i) => `<span><i style="background:${seriesColor(i)}"></i>${esc(m.label)}</span>`).join('')}</div>` : ''}
      ${mine.length ? `<div class="chart" data-user="${u}"></div>` : `<div class="empty">Chưa có dữ liệu trong khoảng này.</div>`}
    </div>`;
  }).join('');
  users.forEach(u => {
    const el = $(`#hCharts .chart[data-user="${u}"]`);
    if (!el) return;
    const mine = recs.filter(x => x.userId === u);
    drawChart(el, r.metrics.map((mt, i) => ({
      label: mt.label, color: seriesColor(i), unit: mt.unit,
      points: mine.map(x => ({ date: x.date, value: x.values[mt.key], note: x.note })),
    })), firstDate, end, yMax);
  });

  // table
  if (!recs.length) { $('#hTable').innerHTML = '<div class="empty">Chưa có bản ghi.</div>'; return; }
  const showUser = users.length > 1;
  $('#hTable').innerHTML = `<table><thead><tr>
      <th>Ngày</th>${showUser ? '<th>Người</th>' : ''}
      ${r.metrics.map(m => `<th class="num">${esc(m.label)} (${esc(m.unit)})</th>`).join('')}
      <th>Ghi chú</th><th></th></tr></thead><tbody>
      ${[...recs].reverse().map(x => `<tr>
        <td>${weekday(x.date)} ${fmtDate(x.date, true)}</td>${showUser ? `<td>${userTag(x.userId)}</td>` : ''}
        ${r.metrics.map(m => `<td class="num">${fmtNum(x.values[m.key])}</td>`).join('')}
        <td class="note">${esc(x.note || '')}</td>
        <td><button class="link-btn" data-edit="${esc(x.id)}">Sửa</button></td></tr>`).join('')}
    </tbody></table>`;
}

function streak(routineId, userId) {
  const dates = new Set(state.records.filter(x => x.routineId === routineId && x.userId === userId).map(x => x.date));
  let d = todayStr();
  if (!dates.has(d)) d = shiftDate(d, -1); // hôm nay chưa ghi vẫn giữ chuỗi
  let n = 0;
  while (dates.has(d)) { n++; d = shiftDate(d, -1); }
  return n;
}

function weekStrip(routineId, userId) {
  const done = new Set(state.records.filter(x => x.routineId === routineId && x.userId === userId).map(x => x.date));
  const end = todayStr();
  let cells = '';
  for (let i = 6; i >= 0; i--) {
    const d = shiftDate(end, -i);
    cells += `<div><div class="d">${i === 0 ? 'Nay' : weekday(d)}</div><div class="c ${done.has(d) ? 'on' : ''} ${i === 0 ? 'today' : ''}" title="${fmtDate(d, true)}">✓</div></div>`;
  }
  return `<div class="week" aria-label="7 ngày gần nhất">${cells}</div>`;
}

function niceMax(v) {
  if (v <= 0) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v * 1.05) return m * p;
  return 10 * p;
}
function dayDiff(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/* series: [{ label, color, unit, points: [{ date, value, note }] }] */
function drawChart(el, series, startDate, endDate, yMax) {
  const W = Math.max(300, Math.round(el.clientWidth || 700)), H = W < 500 ? 200 : 240, m = { t: 12, r: W < 500 ? 92 : 100, b: 26, l: 36 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const span = Math.max(1, dayDiff(startDate, endDate));
  const x = d => m.l + (dayDiff(startDate, d) / span) * iw;
  const y = v => m.t + ih - (v / yMax) * ih;
  const ticks = [0, .25, .5, .75, 1].map(f => f * yMax);

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ ${esc(series.map(s => s.label).join(', '))}">`;
  svg += '<g class="axis">' + ticks.map(t => `<line class="${t === 0 ? 'baseline' : 'gridline'}" x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}"/>
    <text x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end">${fmtNum(t)}</text>`).join('');
  const xl = span <= 1 ? [startDate, endDate] : [startDate, shiftDate(startDate, Math.round(span / 2)), endDate];
  svg += xl.map((d, i) => `<text x="${x(d)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === xl.length - 1 ? 'end' : 'middle'}">${fmtDate(d)}</text>`).join('') + '</g>';

  const ends = [];
  series.forEach(s => {
    const pts = s.points.filter(p => p.value != null).map(p => [x(p.date), y(p.value), p.value]);
    if (!pts.length) return;
    if (pts.length > 1) svg += `<polyline fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/>`;
    const r0 = pts.length > 40 ? 3 : 4;
    svg += pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r0}" fill="${s.color}" stroke="var(--surface-1)" stroke-width="2"/>`).join('');
    const last = pts[pts.length - 1];
    ends.push({ y: last[1], text: `${s.label} ${fmtNum(last[2])}` });
  });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  svg += ends.map(e => `<text class="endlabel" x="${W - m.r + 8}" y="${e.y + 4}">${esc(e.text)}</text>`).join('');
  svg += `<line class="cross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" style="display:none"/>`;
  svg += `<rect x="${m.l}" y="0" width="${iw}" height="${H}" fill="transparent" class="hit"/></svg><div class="tip"></div>`;
  el.innerHTML = svg;

  // hover / touch: snap to nearest date that has any value
  const svgEl = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = el.querySelector('.cross');
  const dates = [...new Set(series.flatMap(s => s.points.filter(p => p.value != null).map(p => p.date)))].sort();
  const move = ev => {
    const pt = ev.touches ? ev.touches[0] : ev;
    const box = svgEl.getBoundingClientRect();
    const vx = (pt.clientX - box.left) / box.width * W;
    let d = null, bd = Infinity;
    dates.forEach(dt => { const dx = Math.abs(x(dt) - vx); if (dx < bd) { bd = dx; d = dt; } });
    if (!d) return;
    const cx = x(d);
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.style.display = '';
    tip.innerHTML = `<b>${weekday(d)} ${fmtDate(d, true)}</b>` + series.map(s => {
      const p = s.points.find(q => q.date === d);
      return `<div><i style="background:${s.color}"></i>${esc(s.label)}: <b style="display:inline">${fmtNum(p?.value)}</b> ${p?.value != null ? esc(s.unit) : ''}</div>`;
    }).join('') + series.map(s => s.points.find(q => q.date === d)?.note).filter(Boolean).map(n => `<div style="color:var(--text-secondary)">${esc(n)}</div>`).join('');
    tip.style.display = 'block';
    const px = cx / W * box.width;
    tip.style.left = Math.min(Math.max(px, 80), box.width - 80) + 'px';
    tip.style.top = (m.t / H * box.height) + 'px';
  };
  const leave = () => { tip.style.display = 'none'; cross.style.display = 'none'; };
  svgEl.addEventListener('mousemove', move);
  svgEl.addEventListener('touchstart', move, { passive: true });
  svgEl.addEventListener('touchmove', move, { passive: true });
  svgEl.addEventListener('mouseleave', leave);
  svgEl.addEventListener('touchend', () => setTimeout(leave, 1500));
}

/* ---------- render: progress (tổng quan cả hai) ---------- */
function rangeStart(range, end) { return range === 'all' ? null : shiftDate(end, -(Number(range) - 1)); }
function avgOf(vals) { return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; }

function renderProgress() {
  $$('#pRange button').forEach(b => b.classList.toggle('on', b.dataset.v === ui.pRange));
  const end = todayStr();
  const start = rangeStart(ui.pRange, end);
  const days = start ? dayDiff(start, end) + 1 : null;
  const prevStart = start ? shiftDate(start, -days) : null, prevEnd = start ? shiftDate(start, -1) : null;
  const list = activeRoutines();
  if (!list.length) { $('#pBody').innerHTML = '<div class="card empty">Chưa có routine nào.</div>'; return; }

  let html = '';
  const charts = [];
  list.forEach((r, ri) => {
    const recs = state.records.filter(x => x.routineId === r.id).sort((a, b) => a.date.localeCompare(b.date));
    const inRange = recs.filter(x => !start || x.date >= start);
    const firstDate = start || (inRange[0]?.date ?? end);
    const nDays = days || dayDiff(firstDate, end) + 1;

    html += `<section class="routine-block"><h3 class="sub">${esc(r.name)}</h3><div class="overview">`;
    html += USERS.map(u => {
      const mine = inRange.filter(x => x.userId === u.id);
      const prev = start ? recs.filter(x => x.userId === u.id && x.date >= prevStart && x.date <= prevEnd) : [];
      const today = recs.find(x => x.userId === u.id && x.date === end);
      const st = streak(r.id, u.id);
      const rows = r.metrics.map(mt => {
        const vals = mine.map(x => x.values[mt.key]).filter(v => v != null);
        const avg = avgOf(vals), best = vals.length ? Math.max(...vals) : null;
        const pavg = avgOf(prev.map(x => x.values[mt.key]).filter(v => v != null));
        let delta = '';
        if (avg != null && pavg != null) {
          const d = avg - pavg;
          delta = `<span class="delta ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(d))}</span>`;
        }
        return `<tr><td>${esc(mt.label)}</td><td class="num"><b>${fmtNum(avg)}</b> ${delta}</td><td class="num">${best != null ? '🏆 ' : ''}${fmtNum(best)}</td></tr>`;
      }).join('');
      return `<div class="ov-card u-${u.id}">
        <div class="ov-head">${userTag(u.id)}<span class="today ${today ? 'yes' : ''}">${today ? '✓ Hôm nay đã tập' : st ? '⚡ Tập để giữ chuỗi!' : '⚡ Bắt đầu hôm nay!'}</span></div>
        <div class="ov-hero">
          <div class="flame ${st ? '' : 'off'}" title="Chuỗi ngày tập liên tiếp"><span class="ico">🔥</span><span class="n">${st}</span><span class="k">ngày<br>liên tiếp</span></div>
          <div class="sessions"><div class="k"><span>Buổi tập</span><span><b>${mine.length}</b>/${nDays}</span></div>
            <div class="bar"><i style="width:${Math.min(100, Math.round(mine.length / nDays * 100))}%"></i></div></div>
        </div>
        ${weekStrip(r.id, u.id)}
        <table class="ov-table"><thead><tr><th></th><th class="num">TB (${esc(r.metrics[0]?.unit || '')})</th><th class="num">Cao nhất</th></tr></thead><tbody>${rows}</tbody></table>
      </div>`;
    }).join('');
    html += `</div>`;
    if (start) html += `<p class="cap">▲▼ so với ${days} ngày trước đó.</p>`;

    // chart per metric, Lía vs Híu
    const allVals = inRange.flatMap(x => r.metrics.map(mt => x.values[mt.key])).filter(v => v != null);
    const yMax = niceMax(allVals.length ? Math.max(...allVals) : 10);
    r.metrics.forEach((mt, mi) => {
      const id = `p-${ri}-${mi}`;
      const series = USERS.map(u => ({
        label: u.name, color: `var(--${u.id})`, unit: mt.unit,
        points: inRange.filter(x => x.userId === u.id).map(x => ({ date: x.date, value: x.values[mt.key], note: x.note })),
      }));
      const has = series.some(s => s.points.some(p => p.value != null));
      html += `<div class="card chart-card">
        <h4>${esc(mt.label)} — số ${esc(mt.unit)} mỗi ngày</h4>
        <p class="cap">${fmtDate(firstDate)} – ${fmtDate(end)}</p>
        <div class="legend">${USERS.map(u => `<span><i style="background:var(--${u.id})"></i>${esc(u.name)}</span>`).join('')}</div>
        ${has ? `<div class="chart" id="${id}"></div>` : '<div class="empty">Chưa có dữ liệu trong khoảng này.</div>'}
      </div>`;
      if (has) charts.push({ id, series, firstDate, yMax });
    });
    html += '</section>';
  });
  $('#pBody').innerHTML = html;
  charts.forEach(c => drawChart($('#' + c.id), c.series, c.firstDate, end, c.yMax));
}

/* ---------- render: routines ---------- */
function renderRoutines() {
  $('#routineList').innerHTML = state.routines.map(r => {
    const n = state.records.filter(x => x.routineId === r.id).length;
    return `<div class="card routine-item">
      <div>
        <h3>${esc(r.name)}${r.archived ? ' <span class="chip">đã ẩn</span>' : ''}</h3>
        ${r.desc ? `<p class="desc" style="margin:0">${esc(r.desc)}</p>` : ''}
        <div class="chips">${r.metrics.map(m => `<span class="chip">${esc(m.label)} · ${esc(m.unit)}</span>`).join('')}<span class="chip">${n} bản ghi</span></div>
      </div>
      <div class="btns">
        <button class="btn small" data-redit="${esc(r.id)}">Sửa</button>
        <button class="btn small" data-rarch="${esc(r.id)}">${r.archived ? 'Hiện' : 'Ẩn'}</button>
      </div>
    </div>`;
  }).join('');
  $('#syncInfo').textContent = API
    ? 'Dữ liệu được đồng bộ qua Google Sheet — Lía và Híu mở link này trên máy nào cũng thấy chung dữ liệu.'
    : 'Hiện dữ liệu chỉ lưu trên trình duyệt của máy này. Nên tải file sao lưu định kỳ. (Có thể bật đồng bộ Google Sheet — xem README.)';
}

function metricRow(m = { label: '', unit: 'giây' }) {
  return `<div class="metric-row" data-mkey="${esc(m.key || '')}">
    <input placeholder="Tên chỉ số (VD: Chân trái)" value="${esc(m.label)}" data-mlabel required>
    <input placeholder="Đơn vị" value="${esc(m.unit)}" data-munit>
    <button type="button" data-mdel aria-label="Xoá chỉ số">✕</button></div>`;
}

function openRoutineForm(id) {
  editingRoutineId = id || null;
  const r = id ? getRoutine(id) : null;
  $('#rfTitle').textContent = r ? 'Sửa routine' : 'Routine mới';
  $('#rfName').value = r?.name || '';
  $('#rfDesc').value = r?.desc || '';
  $('#rfTimer').checked = r ? r.metrics.some(m => m.timer) : true;
  $('#rfMetrics').innerHTML = (r ? r.metrics : [{ label: '', unit: 'giây' }]).map(metricRow).join('');
  $('#routineForm').classList.remove('hidden');
  $('#newRoutineBtn').classList.add('hidden');
  $('#rfName').focus();
}
function closeRoutineForm() {
  $('#routineForm').classList.add('hidden');
  $('#newRoutineBtn').classList.remove('hidden');
  editingRoutineId = null;
}

function submitRoutine(ev) {
  ev.preventDefault();
  const name = $('#rfName').value.trim();
  if (!name) return;
  const timer = $('#rfTimer').checked;
  const used = new Set();
  const metrics = $$('#rfMetrics .metric-row').map(row => {
    const label = row.querySelector('[data-mlabel]').value.trim();
    const unit = row.querySelector('[data-munit]').value.trim() || '';
    let key = row.dataset.mkey || slug(label);
    while (used.has(key)) key += '-' + uid().slice(0, 3);
    used.add(key);
    return { key, label, unit, timer: timer && /^(giây|s|sec|giay)$/i.test(unit) };
  }).filter(m => m.label);
  if (!metrics.length) { toast('Cần ít nhất 1 chỉ số'); return; }
  const prev = editingRoutineId && getRoutine(editingRoutineId);
  let id = prev?.id || slug(name);
  if (!prev && getRoutine(id)) id += '-' + uid().slice(0, 4);
  upsertRoutine({
    ...(prev || {}), id, name, desc: $('#rfDesc').value.trim(), metrics,
    createdAt: prev?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  closeRoutineForm();
  toast(prev ? 'Đã cập nhật routine' : 'Đã tạo routine');
  render();
}

/* ---------- export / import ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `routine-tracker-${todayStr()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importData(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const s = JSON.parse(rd.result);
      if (!Array.isArray(s.routines) || !Array.isArray(s.records)) throw 0;
      s.routines.forEach(upsertRoutine);
      s.records.forEach(rec => {
        const cur = state.records.find(x => x.id === rec.id);
        if (!cur || (rec.updatedAt || '') > (cur.updatedAt || '')) upsertRecord(rec);
      });
      toast(`Đã nhập ${s.records.length} bản ghi`);
      render();
    } catch (e) { toast('File không hợp lệ'); }
  };
  rd.readAsText(file);
}

/* ---------- main render + events ---------- */
function render() {
  document.body.dataset.user = currentUser;
  renderUsers();
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === ui.tab));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + ui.tab));
  if (ui.tab === 'progress') renderProgress();
  if (ui.tab === 'log') renderLog();
  if (ui.tab === 'history') renderHistory();
  if (ui.tab === 'routines') renderRoutines();
}

document.addEventListener('click', ev => {
  const t = ev.target.closest('button, [data-tab]');
  if (!t) return;
  if (t.dataset.user) { currentUser = t.dataset.user; localStorage.setItem(LS_USER, currentUser); render(); return; }
  if (t.dataset.tab) { ui.tab = t.dataset.tab; render(); return; }
  if (t.dataset.timer) { toggleTimer(t); return; }
  if (t.dataset.save) { saveFromCard(t.dataset.save); return; }
  if (t.dataset.del) {
    if (confirm('Xoá kết quả ngày này?')) { deleteRecord(t.dataset.del); toast('Đã xoá'); render(); }
    return;
  }
  if (t.dataset.edit) {
    const rec = state.records.find(x => x.id === t.dataset.edit);
    if (rec) { currentUser = rec.userId; localStorage.setItem(LS_USER, currentUser); ui.date = rec.date; ui.tab = 'log'; render(); window.scrollTo(0, 0); }
    return;
  }
  if (t.dataset.redit) { openRoutineForm(t.dataset.redit); return; }
  if (t.dataset.rarch) {
    const r = getRoutine(t.dataset.rarch);
    upsertRoutine({ ...r, archived: !r.archived, updatedAt: new Date().toISOString() });
    render(); return;
  }
  if (t.hasAttribute('data-mdel')) {
    if ($$('#rfMetrics .metric-row').length > 1) t.closest('.metric-row').remove();
    return;
  }
  if (t.parentElement?.id === 'hWho') { ui.hWho = t.dataset.v; renderHistory(); return; }
  if (t.parentElement?.id === 'pRange') { ui.pRange = t.dataset.v; renderProgress(); return; }
  if (t.parentElement?.id === 'hRange') { ui.hRange = t.dataset.v; renderHistory(); return; }
});

$('#logDate').addEventListener('change', e => { if (e.target.value) { ui.date = e.target.value > todayStr() ? todayStr() : e.target.value; renderLog(); } });
$('#prevDay').addEventListener('click', () => { ui.date = shiftDate(ui.date, -1); renderLog(); });
$('#nextDay').addEventListener('click', () => { if (ui.date < todayStr()) { ui.date = shiftDate(ui.date, 1); renderLog(); } });
$('#todayBtn').addEventListener('click', () => { ui.date = todayStr(); renderLog(); });
$('#hRoutine').addEventListener('change', e => { ui.hRoutine = e.target.value; renderHistory(); });
$('#newRoutineBtn').addEventListener('click', () => openRoutineForm());
$('#rfCancel').addEventListener('click', closeRoutineForm);
$('#rfAddMetric').addEventListener('click', () => $('#rfMetrics').insertAdjacentHTML('beforeend', metricRow()));
$('#routineForm').addEventListener('submit', submitRoutine);
$('#exportBtn').addEventListener('click', exportData);
$('#importFile').addEventListener('change', e => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ''; });
let resizeT; window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (ui.tab === 'history') renderHistory(); if (ui.tab === 'progress') renderProgress(); }, 200); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pullRemote(); });

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('rt-theme', t);
  $('#themeBtn').textContent = t === 'dark' ? '☀️' : '🌙';
  $('meta[name=theme-color]').content = t === 'dark' ? '#140f0c' : '#fff5e8';
  if (ui.tab === 'progress' || ui.tab === 'history') render();
}
$('#themeBtn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
applyTheme(document.documentElement.dataset.theme || 'light');

render();
pullRemote();
checkForUpdate();

/* GitHub Pages cache index.html ~10 phút: tự kiểm tra bản mới và tải lại */
async function checkForUpdate() {
  try {
    const mine = (document.querySelector('script[src*="app.js"]')?.getAttribute('src').match(/v=(\d+)/) || [])[1];
    if (!mine) return;
    const html = await (await fetch(location.pathname + '?_=' + Date.now(), { cache: 'no-store' })).text();
    const live = (html.match(/app\.js\?v=(\d+)/) || [])[1];
    if (live && live !== mine && sessionStorage.getItem('rt-reloaded') !== live) {
      sessionStorage.setItem('rt-reloaded', live);
      location.replace(location.pathname + '?v=' + live);
    }
  } catch (e) {}
}
