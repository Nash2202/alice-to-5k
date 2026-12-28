'use strict';
{
const KEY = 'alice-to-5k', app = document.getElementById('app'), DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONGDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
let data = { log: {} }, view = 'today', sheet = null, draft = null, newVersion = false, message = '', canSave = true, back = null;
const clean = raw => {
  const out = { log: {} };
  for (const s of SESSIONS) {
    const l = raw.log?.[s.id]; if (!l || typeof l !== 'object') continue;
    const o = {};
    if (l.done) o.done = true; else if (l.skip) o.skip = true;
    if (Number.isInteger(l.day) && l.day >= 0 && l.day < 7) o.day = l.day;
    for (const k of ['mins', 'km', 'at']) if (+l[k] > 0) o[k] = +l[k];
    if (['easy', 'right', 'hard'].includes(l.felt)) o.felt = l.felt;
    if (['fine', 'niggle', 'sore'].includes(l.pain)) o.pain = l.pain;
    if (typeof l.note === 'string' && l.note) o.note = l.note.slice(0, 500);
    if (Object.keys(o).length) out.log[s.id] = o;
  }
  return out;
};
try { const t = localStorage.getItem(KEY); if (t) data = clean(JSON.parse(t)); } catch { canSave = false; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); canSave = true; } catch { canSave = false; } };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const today = () => window.pretend || toKey(new Date());
const nice = (k, o = { day: 'numeric', month: 'short' }) => toDate(k).toLocaleDateString('en-GB', o);
const isRun = s => s.type === 'run' || s.type === 'race';
// A session with its title, size and steps filled in. Runs depend on how earlier weeks went.
const full = s => isRun(s) ? { ...s, ...runFor(s, data.log, weekOf(today())) } : s;
const size = s => s.km ? `${s.km} km` : `${num(s.mins)} min`;
const byId = id => { const s = SESSIONS.find(x => x.id === id); return s && full(s); };
const inWeek = n => SESSIONS.filter(s => s.week === n).sort((a, b) => dayOf(a, data.log) - dayOf(b, data.log)).map(full);
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// One bar per week: the longest stretch without walking, rising to 5 km
function climb(now) {
  const W = 340, H = 104, gap = 4, w = (W - gap * 14) / 15, top = 38;
  const bars = WEEKS.map((k, i) => {
    const h = Math.max(4, (i === 14 ? top : longestOf(k.runs[2])) / top * H), x = i * (w + gap);
    return `<rect x="${x}" y="${H - h}" width="${w}" height="${h}" rx="2" class="${data.log[`w${i + 1}-${i === 14 ? 'race' : 'sat'}`]?.done ? 'done' : i + 1 === now ? 'now' : ''}"/>`;
  }).join('');
  return `<svg class="climb" viewBox="0 0 ${W} ${H}" role="img" aria-label="Longest run without walking each week, from 1 minute in week 1 to 5 km in week 15">${bars}</svg><div class="ends"><span>1 min</span><span>Longest run, no walking</span><span>5 km</span></div>`;
}
// The run drawn to scale: solid for running, pale for walking
const strip = s => s.segs ? `<div class="strip" aria-hidden="true">${[5, ...s.segs, 5].map((m, i, a) => `<i class="${i && i < a.length - 1 && i % 2 ? 'r' : ''}" style="flex:${m}"></i>`).join('')}</div><p class="key" aria-hidden="true"><span class="r">Run</span><span>Walk</span></p>` : '';
function row(s, t) {
  const l = data.log[s.id] || {}, on = dateOf(s, data.log);
  const state = l.done ? 'done' : l.skip ? 'skip' : on < t ? 'past' : '';
  const info = l.done ? [l.km && `${l.km} km`, l.mins && `${showMins(l.mins)} min`].filter(Boolean).join(', ') || 'Done' : l.skip ? 'Skipped' : [size(s), s.segs?.length > 1 && `longest run ${num(s.longest)} min`, s.segs?.length === 1 && `running for ${num(s.longest)}`, s.optional && 'optional'].filter(Boolean).join(', ');
  return `<li><button class="row ${s.type} ${state}" data-open="${s.id}"><span class="day${on === t ? ' on' : ''}">${DAYS[dayOf(s, data.log)]}</span><span class="name"><b>${s.title}</b><span>${info}</span></span><span class="mark">${l.done ? TICK : ''}</span></button></li>`;
}
function card(s) {
  const l = data.log[s.id] || {};
  return `<article class="card ${s.type}"><div class="top"><h2>${s.title}</h2><b class="size">${size(s)}</b></div>${s.optional ? '<p class="quiet">Optional</p>' : ''}
  ${behindText(s)}${strip(s)}<ul>${s.steps.map(x => `<li>${x}</li>`).join('')}</ul>
  ${l.done ? `<button class="btn plain" data-open="${s.id}">${TICK} Done. See or change</button>` : l.skip ? `<button class="btn plain" data-open="${s.id}">Skipped. Change</button>` : `<div class="acts"><button class="btn" data-log="${s.id}">Log it</button><button class="btn plain" data-open="${s.id}">Move or skip</button></div>`}</article>`;
}
const behindText = s => {
  if (!s.behind || s.type !== 'run' || data.log[s.id]?.done || s.week !== weekOf(today())) return '';
  return `<p class="note">This is a week ${s.step} run, because you move on once two runs in a week are done and don’t feel hard. If you’ve done runs you haven’t logged, add them under Plan and this will catch up.</p>`;
};
function todayView() {
  const t = today(), left = daysBetween(t, RACE), n = Math.min(LAST, Math.max(1, weekOf(t))), p = phaseOf(n);
  const mine = SESSIONS.filter(s => dateOf(s, data.log) === t).map(full), pain = painAdvice(data.log), week = inWeek(n);
  const next = SESSIONS.filter(s => dateOf(s, data.log) > t && !s.optional && !data.log[s.id]?.skip && !data.log[s.id]?.done).sort((a, b) => dateOf(a, data.log).localeCompare(dateOf(b, data.log))).map(full)[0];
  const runs = week.filter(isRun), rides = week.filter(s => s.type === 'bike' && !s.optional), did = a => a.filter(s => data.log[s.id]?.done).length;
  const when = next && (daysBetween(t, dateOf(next, data.log)) === 1 ? 'tomorrow' : `on ${nice(dateOf(next, data.log), { weekday: 'long' })}`);
  return `<header class="hero"><div class="wrap"><p class="count"><b>${left > 0 ? left : left === 0 ? 'Today' : 'Done'}</b><span>${left > 0 ? `day${left === 1 ? '' : 's'} to your 5K` : left === 0 ? 'is your 5K' : '5K day was 11 April 2027'}</span></p>${climb(n)}</div></header>
  <main class="wrap">${newVersion ? '<button class="btn" data-act="reload">New version ready. Tap to update</button>' : ''}${canSave ? '' : '<p class="note">This browser isn’t saving your progress. Copy a backup from Progress before you close the app.</p>'}
  ${pain ? `<section class="alert l${pain.level}"><h2>${pain.title}</h2><p>${pain.text}</p></section>` : ''}
  <h1>${nice(t, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
  ${mine.length ? mine.map(card).join('') : left < 0 ? '<p>That’s the plan finished. Two or three easy runs a week will keep what you’ve built.</p>' : `<article class="card rest"><h2>Rest day</h2><p>Nothing to do. Rest is when your legs adapt.${next ? ` Next up: ${next.title.toLowerCase()} ${when}.` : ''}</p></article>`}
  <section><h2>Week ${n} of ${LAST}</h2><p class="tally">${did(runs)} of ${runs.length} runs${rides.length ? `, ${did(rides)} of ${rides.length} rides`.replace('1 rides', '1 ride') : ''}</p><p class="quiet">${p.name}. ${WEEKS[n - 1].light ? 'A lighter week on purpose. Don’t add to it.' : p.why}</p><ul class="rows">${week.map(s => row(s, t)).join('')}</ul></section></main>`;
}
function planView() {
  const t = today(), now = weekOf(t);
  const big = n => { const s = inWeek(n).find(x => x.slot === 2); return s.km ? '5 km' : `${num(s.longest)} min`; };
  return `<main class="wrap first"><h1>The plan</h1><p class="quiet">Tap a week to open it. The number is that Saturday’s longest run without walking.</p>
  ${PHASES.map(p => `<section><h2>${p.name}</h2><p class="quiet">${p.why}</p>${WEEKS.map((w, i) => [w, i + 1]).filter(([, n]) => n >= p.from && n <= p.to).map(([w, n]) => `<details class="week"${n === now ? ' open' : ''}><summary><span><b>Week ${n}${n === now ? ', now' : ''}</b><span>${nice(weekStart(n))} to ${nice(addDays(weekStart(n), 6))}${w.light ? ', lighter' : ''}</span></span><b class="size">${big(n)}</b></summary><ul class="rows">${inWeek(n).map(s => row(s, t)).join('')}</ul></details>`).join('')}</section>`).join('')}</main>`;
}
function progressView() {
  const done = SESSIONS.filter(s => data.log[s.id]?.done).map(full), runs = done.filter(isRun), timed = runs.filter(s => s.segs);
  const longest = Math.max(0, ...timed.map(s => s.longest)), hard = timed.filter(s => data.log[s.id].felt === 'hard').length;
  const first = (ok, name, week) => `<li class="${ok ? 'ok' : ''}"><span class="mark">${ok ? TICK : ''}</span><span><b>${name}</b><span>${ok ? 'Done' : `Planned for week ${week}`}</span></span></li>`;
  return `<main class="wrap first"><h1>Progress</h1><dl class="stats"><div><dt>Runs</dt><dd>${runs.length}</dd></div><div><dt>Mins running</dt><dd>${num(total(timed.map(s => total(running(s.segs)))))}</dd></div><div><dt>Longest</dt><dd>${num(longest)}</dd></div><div><dt>Rides</dt><dd>${done.filter(s => s.type === 'bike').length}</dd></div></dl>
  ${hard >= 2 ? `<p class="note">${hard} of your runs felt hard. That nearly always means too fast, not too unfit. Slow down until you can talk.</p>` : ''}
  <section><h2>Firsts</h2><ul class="firsts">${FIRSTS.map(f => first(longest >= f.m, f.name, f.week)).join('')}${first(!!data.log['w15-race']?.done, 'Five kilometres', LAST)}</ul></section>
  <section><h2>What you’ve done</h2>${done.length ? `<ul class="rows">${done.sort((a, b) => dateOf(b, data.log).localeCompare(dateOf(a, data.log))).map(s => { const l = data.log[s.id]; return `<li><button class="row ${s.type}" data-open="${s.id}"><span class="day two">${nice(dateOf(s, data.log))}</span><span class="name"><b>${s.title}</b><span>${[l.km && `${l.km} km`, l.mins && `${showMins(l.mins)} min`, l.pain && l.pain !== 'fine' && (l.pain === 'sore' ? 'sore' : 'a niggle')].filter(Boolean).join(', ') || 'Done'}</span></span></button></li>`; }).join('')}</ul>` : '<p class="quiet">Nothing logged yet.</p>'}</section>
  <section><h2>Backup</h2><p class="quiet">Your log lives only on this phone. Copy it somewhere safe now and then.</p><div class="acts"><button class="btn plain" data-act="copy">Copy backup</button><button class="btn plain" data-act="restore">Restore</button></div>${message ? `<p class="note" role="status">${message}</p>` : ''}</section></main>`;
}
function guideView() {
  const part = (h, ...p) => `<section><h2>${h}</h2>${p.map(x => `<p>${x}</p>`).join('')}</section>`;
  return `<main class="wrap first guide"><h1>How to use the plan</h1>
  ${part('Before you start', 'Check with your GP first if you have a heart or lung condition, a joint problem, or you’re pregnant or gave birth recently.', 'Get proper running shoes and a supportive sports bra. You don’t need anything else.')}
  ${part('Go slower than you think', 'Nearly everyone starts too fast, then decides they can’t run. If you can talk, the speed is right. A slow shuffle counts.')}
  ${part('Timing the runs and walks', 'The app doesn’t beep. Set the intervals on a running watch, or use a free interval timer app with headphones.')}
  ${part('If you’re short of time', 'Do two runs. Two is enough to move on to the next week. The Saturday run matters most, then Tuesday’s. Leave out the rides and strength before you leave out a run.')}
  ${part('If you miss some or it’s too hard', 'Miss two runs, or find two of them hard, and the app repeats that week for you. It catches up by skipping the lighter weeks, so there’s room for about three repeats.', 'Never squeeze missed runs in on back-to-back days.')}
  ${part('Using the bike', 'Rides build fitness without the impact, so they’re the best swap when your legs are sore or it’s icy. They can’t replace every run, because only running gets your legs used to running.')}
  ${part('Aches and pains', 'Stiff, tired muscles for a day or two are normal. Pain in one place that gets worse as you run isn’t. Stop and walk home.', 'Leaking or a heavy feeling when you run is common, but don’t just put up with it. A GP or pelvic health physio can help.')}
  ${part('Running in the dark', 'Stick to lit, busy routes, wear something bright or reflective, keep one ear free and tell someone where you’re going.')}
  ${part('5K day', 'Sunday 11 April 2027. The Southampton Marathon has a 5K that day, listed for a 9:00 start. Check the details with the organisers. Any 5 km route is just as good.', 'You can move it to another day that week. Nothing new on the day: same shoes, same breakfast.')}
  ${part('When to get help', 'Stop and get medical help straight away for chest pain, fainting or breathlessness that doesn’t settle.')}</main>`;
}
function sheetView() {
  if (!sheet) return '';
  const wrap = (title, body) => `<div class="shade" data-act="close"></div><div class="sheet ${byId(sheet.id)?.type || ''}" role="dialog" aria-modal="true" aria-label="${title}"><div class="top"><h2>${title}</h2><button class="x" data-act="close" aria-label="Close">&times;</button></div>${body}</div>`;
  if (sheet.kind === 'restore') return wrap('Restore a backup', `<p>Paste your backup below. It replaces everything logged on this phone.</p><textarea id="paste" rows="5" aria-label="Backup"></textarea>${message ? `<p class="note" role="alert">${message}</p>` : ''}<button class="btn" data-act="doRestore">Replace my log</button>`);
  const s = byId(sheet.id), l = data.log[s.id] || {};
  if (sheet.kind === 'log') {
    const pick = (name, label, opts) => `<fieldset><legend>${label}</legend><div class="picks">${opts.map(([v, x]) => `<button type="button" aria-pressed="${draft[name] === v}" data-pick="${name}:${v}">${x}</button>`).join('')}</div></fieldset>`;
    const run = isRun(s);
    return wrap(s.title, `<div class="fields">${run ? `<label>Distance, km<input inputmode="decimal" data-draft="km" value="${esc(draft.km)}" placeholder="optional"></label>` : ''}<label>Total time, minutes<input inputmode="decimal" data-draft="mins" value="${esc(draft.mins)}" placeholder="28 or 28:30"></label></div>${pick('felt', 'How hard was it?', [['easy', 'Easy'], ['right', 'About right'], ['hard', 'Hard']])}${pick('pain', 'Any pain?', [['fine', 'None'], ['niggle', 'A niggle'], ['sore', 'Yes']])}<label class="wide">Notes<textarea rows="2" data-draft="note">${esc(draft.note)}</textarea></label>${message ? `<p class="note" role="alert">${message}</p>` : ''}<button class="btn" data-act="saveLog">Save</button>`);
  }
  return wrap(s.title, `<p class="quiet">Week ${s.week}, ${nice(dateOf(s, data.log), { weekday: 'long', day: 'numeric', month: 'long' })}. ${size(s)}${s.optional ? ', optional' : ''}</p>${behindText(s)}${strip(s)}<ul class="steps">${s.steps.map(x => `<li>${x}</li>`).join('')}</ul>${l.note ? `<p class="note">${esc(l.note)}</p>` : ''}
  <button class="btn" data-log="${s.id}">${l.done ? 'Change what I logged' : 'Log it'}</button><div class="acts">${l.done || l.skip ? `<button class="btn plain" data-act="clear">${l.done ? 'Remove log' : 'Put it back'}</button>` : '<button class="btn plain" data-act="skip">Skip it</button>'}</div>
  ${l.done ? '' : `<fieldset><legend>Move to another day this week</legend><div class="picks days">${DAYS.map((d, i) => `<button type="button" aria-label="${LONGDAYS[i]}" aria-pressed="${dayOf(s, data.log) === i}" data-day="${i}">${d}</button>`).join('')}</div></fieldset>${clash(s)}`}`);
}
// Warns when a move puts two runs on back-to-back days
function clash(s) {
  if (!isRun(s)) return '';
  const on = dateOf(s, data.log), near = SESSIONS.find(o => o.id !== s.id && isRun(o) && !data.log[o.id]?.skip && Math.abs(daysBetween(on, dateOf(o, data.log))) <= 1);
  return near ? `<p class="note">That’s right next to your run on ${LONGDAYS[dayOf(near, data.log)]}. Leave a day between runs so your legs can recover.</p>` : '';
}
const VIEWS = { today: todayView, plan: planView, progress: progressView, guide: guideView };
function draw(keep) {
  const old = document.querySelector('.page'), y = keep && old ? old.scrollTop : 0, sy = keep ? document.querySelector('.sheet')?.scrollTop : 0, open = keep && view === 'plan' ? [...document.querySelectorAll('details')].map(d => d.open) : null;
  app.innerHTML = `<div class="page"${sheet ? ' inert' : ''}>${VIEWS[view]()}</div><nav${sheet ? ' inert' : ''}>${[['today', 'Today'], ['plan', 'Plan'], ['progress', 'Progress'], ['guide', 'Guide']].map(([v, n]) => `<button data-view="${v}"${v === view ? ' aria-current="page"' : ''}>${n}</button>`).join('')}</nav>${sheetView()}`;
  if (open) document.querySelectorAll('details').forEach((d, i) => { d.open = open[i]; });
  document.querySelector('.page').scrollTop = y;
  if (sheet && sy) document.querySelector('.sheet').scrollTop = sy;
}
const close = () => { sheet = draft = null; message = ''; draw(true); if (back) document.querySelector(back)?.focus({ preventScroll: true }); back = null; };
const show = s => { sheet = s; message = ''; draw(true); document.querySelector('.sheet .x').focus({ preventScroll: true }); };
const number = t => { t = String(t).trim().replace(',', '.'); if (!t) return 0; const m = t.match(/^(\d+):([0-5]\d)(?::([0-5]\d))?$/); if (m) return m[3] ? +m[1] * 60 + +m[2] + m[3] / 60 : +m[1] + m[2] / 60; return /^\d*\.?\d+$/.test(t) ? +t : NaN; };
const showMins = m => m % 1 ? `${Math.floor(m)}:${String(Math.round(m % 1 * 60)).padStart(2, '0')}` : m;
const patch = (id, f) => { const l = { ...data.log[id] }; f(l); if (Object.keys(l).length) data.log[id] = l; else delete data.log[id]; save(); };
const wipe = l => { for (const k of Object.keys(l)) if (k !== 'day') delete l[k]; };
const acts = {
  reload: () => location.reload(), close,
  restore: () => show({ kind: 'restore' }),
  copy: async () => { const t = JSON.stringify(data); try { await navigator.clipboard.writeText(t); message = 'Copied. Paste it into Notes or an email to yourself.'; } catch { message = 'Couldn’t copy. Your browser blocked it.'; } draw(true); },
  doRestore: () => { let raw; try { raw = JSON.parse(document.getElementById('paste').value); if (!raw.log) throw 0; } catch { message = 'That isn’t a backup from this app. Copy the whole thing and try again.'; draw(true); return; } data = clean(raw); save(); close(); message = 'Backup restored.'; draw(true); },
  skip: () => { patch(sheet.id, l => { wipe(l); l.skip = true; }); close(); },
  clear: () => { patch(sheet.id, wipe); close(); },
  saveLog: () => {
    const km = number(draft.km), mins = number(draft.mins);
    if (Number.isNaN(km) || Number.isNaN(mins) || km > 100 || mins > 600) { message = 'Check the distance and time. Use numbers like 5.2 for km, and 34 or 34:20 for minutes.'; draw(true); return; }
    const s = byId(sheet.id);
    patch(s.id, l => { wipe(l); Object.assign(l, { done: true, at: Date.now() }); if (km) l.km = km; if (mins) l.mins = Math.round(mins * 60) / 60; for (const k of ['felt', 'pain']) if (draft[k]) l[k] = draft[k]; if (draft.note.trim()) l.note = draft.note.trim().slice(0, 500); });
    close();
  },
};
app.addEventListener('click', e => {
  const b = e.target.closest('[data-view],[data-open],[data-log],[data-act],[data-pick],[data-day]'); if (!b) return;
  const d = b.dataset;
  if (d.view) { view = d.view; message = ''; draw(); }
  else if (d.open) { back = `.page [data-open="${d.open}"]`; show({ kind: 'open', id: d.open }); }
  else if (d.log) { const l = data.log[d.log] || {}; back ||= `.page [data-open="${d.log}"]`; draft = { km: l.km ?? '', mins: l.mins ? showMins(l.mins) : '', felt: l.felt, pain: l.pain, note: l.note || '' }; show({ kind: 'log', id: d.log }); }
  else if (d.pick) { const [k, v] = d.pick.split(':'); draft[k] = draft[k] === v ? undefined : v; draw(true); document.querySelector(`[data-pick="${d.pick}"]`).focus({ preventScroll: true }); }
  else if (d.day) { const s = byId(sheet.id); patch(s.id, l => { delete l.skip; if (+d.day === s.day) delete l.day; else l.day = +d.day; }); draw(true); document.querySelector(`[data-day="${d.day}"]`).focus({ preventScroll: true }); }
  else acts[d.act]?.();
});
app.addEventListener('input', e => { const k = e.target.dataset.draft; if (k && draft) draft[k] = e.target.value; });
addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) close(); });
let drawn = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== drawn && !sheet) { drawn = today(); draw(); } });
draw();
if (!window.preview && navigator.serviceWorker && isSecureContext) {
  const sw = navigator.serviceWorker; let used = false;
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { used = true; }, { once: true, capture: true });
  sw.addEventListener('message', e => {
    if (e.data !== 'new version') return;
    let last = Date.now();
    try { last = +sessionStorage.getItem('switched') || 0; sessionStorage.setItem('switched', Date.now()); } catch {}
    if (!used && Date.now() - last > 60000) { location.reload(); return; }
    newVersion = true; if (!sheet) draw(true);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sw.controller?.postMessage('check'); });
  sw.register('sw.js').catch(() => {});
}
}
