// The training plan. Weeks run Monday to Sunday. Change numbers here and the whole app follows.
const START = '2026-12-28', RACE = '2027-04-11', LAST = 15;
const PHASES = [
  { from: 1, to: 4, name: 'Start', why: 'Short runs with walks between. Your lungs will be ready for more before your shins and knees are, so don’t rush it.' },
  { from: 5, to: 8, name: 'Stretch', why: 'The runs get longer, one small step at a time.' },
  { from: 9, to: 12, name: 'Join up', why: 'Fewer walk breaks each week, until there are none.' },
  { from: 13, to: 15, name: '5K', why: 'Turning 20 minutes into the full distance.' },
];
// runs: Tuesday, Thursday, Saturday, in minutes. Each one goes run, walk, run, walk, ending on a run.
// ride: Sunday. ride2: Wednesday, optional.
const rep = (n, run, walk) => Array.from({ length: n * 2 - 1 }, (_, i) => i % 2 ? walk : run);
const WEEKS = [
  { runs: [rep(7, 1, 1.5), rep(7, 1, 1.5), rep(7, 1, 1.5)], ride: 20 },
  { runs: [rep(6, 1.5, 2), rep(6, 1.5, 2), rep(6, 1.5, 2)], ride: 20 },
  { runs: [rep(6, 2, 2), rep(5, 2, 2), rep(6, 2, 2)], ride: 20 },
  { runs: [rep(5, 2, 2), rep(5, 2, 2), rep(5, 2, 2)], ride: 20, light: true },
  { runs: [rep(5, 3, 2), rep(5, 3, 2), rep(5, 3, 2)], ride: 20, ride2: 20 },
  { runs: [rep(4, 4, 2), rep(4, 4, 2), rep(4, 5, 2.5)], ride: 20, ride2: 20 },
  { runs: [rep(4, 5, 2), rep(3, 5, 2), rep(3, 7, 2)], ride: 30, ride2: 20 },
  { runs: [rep(3, 5, 2), rep(3, 5, 2), rep(3, 5, 2)], ride: 20, ride2: 20, light: true },
  { runs: [[8, 2, 8, 2, 5], rep(2, 8, 2), rep(3, 8, 2)], ride: 30, ride2: 20 },
  { runs: [rep(2, 10, 2), rep(2, 10, 2), rep(2, 12, 2)], ride: 30, ride2: 20 },
  { runs: [[15, 2, 10], rep(2, 10, 1), [20]], ride: 30, ride2: 20 },
  { runs: [[15], [15], [22]], ride: 20, ride2: 20, light: true },
  { runs: [[20], [20], [27]], ride: 30, ride2: 20 },
  { runs: [[22], [20], [33]], ride: 20, ride2: 20 },
  { runs: [[20], [10], null], ride2: 15 },
];
const EASY = 'Run slowly enough to talk. If you’re gasping, slow down, even if that’s barely faster than walking.';

const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const toKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return toKey(d); };
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const num = m => m % 1 ? `${Math.floor(m)}½` : `${m}`, minutes = m => `${num(m)} minute${m === 1 ? '' : 's'}`;
const running = segs => segs.filter((_, i) => i % 2 === 0), total = a => a.reduce((x, y) => x + y, 0);
const longestOf = segs => Math.max(...running(segs));

const STRENGTH = n => {
  const rounds = n < 5 ? 1 : 2;
  return { type: 'strength', title: 'Short strength', mins: rounds === 1 ? 10 : 15, optional: true, steps: ['Straight after your ride, while you’re warm', `${rounds === 1 ? 'One round' : 'Two rounds, with a minute’s rest between'}`, '10 squats, or stand up and sit down from a chair', '10 glute bridges', '12 calf raises, holding a wall', '8 step-ups each leg, on the bottom stair', '20 second side plank each side, knees down is fine', 'It should feel like work, not a struggle. This is what protects your knees and shins'] };
};
const SESSIONS = WEEKS.flatMap((w, i) => {
  const n = i + 1, all = [], add = (day, slot, s) => all.push({ id: `w${n}-${slot}`, week: n, day, ...s });
  add(1, 'tue', { type: 'run', slot: 0 });
  if (w.ride2) add(2, 'ride2', { type: 'bike', title: n === LAST ? 'Leg spin' : 'Extra ride', mins: w.ride2, optional: true, steps: n === LAST ? ['Very light, or skip it'] : ['Only if your legs feel good. A rest day is just as useful', 'A low impact or beginner class. You should be able to talk all the way through'] });
  add(3, 'thu', { type: 'run', slot: 1 });
  if (n === LAST) add(6, 'race', { type: 'race', slot: 2 }); else add(5, 'sat', { type: 'run', slot: 2 });
  if (w.ride) add(6, 'ride', { type: 'bike', title: 'Easy ride', mins: w.ride, steps: [`A ${w.ride} minute beginner or low impact class`, 'Turn the resistance down until you can talk all the way through. Ignore the leaderboard', 'This builds fitness without the pounding of running'] });
  if (n >= 3 && n < LAST - 1) add(6, 'str', STRENGTH(n));
  return all;
});

const phaseOf = n => PHASES.find(p => n >= p.from && n <= p.to);
const weekStart = n => addDays(START, (n - 1) * 7);
const weekOf = key => Math.floor(daysBetween(START, key) / 7) + 1;
const dayOf = (s, log) => log[s.id]?.day ?? s.day;
const dateOf = (s, log) => addDays(weekStart(s.week), dayOf(s, log));

// Which week's runs to do in a given week. It's normally the same number, but you only move on after doing at least
// two of the three runs, without most of them feeling hard. When you're behind, the lighter weeks are skipped, which
// is how you catch up. Weeks that aren't over yet count as going to plan.
const runsIn = (n, log) => SESSIONS.filter(s => s.week === n && s.type === 'run' && log[s.id]?.done);
function stepFor(week, log, now) {
  let step = 1;
  for (let w = 1; w < week; w++) {
    const did = runsIn(w, log), hard = did.filter(s => log[s.id].felt === 'hard').length;
    if (w >= now || (did.length >= 2 && hard < 2)) { step++; while (step <= w && WEEKS[step - 1].light) step++; }
    else if (!did.length && w > 1 && !runsIn(w - 1, log).length) step = Math.max(1, step - 1);   // two weeks off, so ease back in
  }
  return step;
}
// The run itself: what to do, and how it's described
function runFor(s, log, now) {
  const step = stepFor(s.week, log, now), behind = step < s.week;
  if (s.type === 'race') {
    const run = WEEKS[Math.min(step, LAST - 1) - 1].runs[2];
    return { step, behind, title: 'Your 5K', km: 5, steps: ['Walk 5 minutes to warm up', 'Go off slower than feels right. Everyone around you will start too fast', run.length > 1 ? `Take walk breaks from the start: run ${num(run[0])}, walk ${num(run[1])}, and repeat. It all counts` : 'Walk for a minute whenever you need to. It still counts', 'Expect somewhere around 35 to 45 minutes. The time doesn’t matter', 'Finishing is the goal'] };
  }
  const segs = s.week === LAST && s.slot === 0 && behind ? WEEKS[step - 1].runs[1] : WEEKS[(s.week === LAST ? LAST : step) - 1].runs[s.slot];
  const runs = running(segs), walks = segs.filter((_, i) => i % 2), same = runs.every(r => r === runs[0]);
  const steps = ['Walk briskly for 5 minutes to warm up', runs.length === 1 ? `Run ${minutes(runs[0])}${s.week === LAST && s.slot === 1 ? ' very easily, walking whenever you like' : ' without stopping'}` : same ? `Run ${minutes(runs[0])}, then walk ${num(walks[0])}. Do ${runs.length} runs in all` : segs.map((m, i) => i % 2 ? `walk ${num(m)}` : i ? `run ${num(m)}` : `Run ${minutes(m)}`).join(', '), 'Walk 5 minutes to cool down', EASY];
  const tip = s.week === 1 && s.slot === 0 ? 'Day one. If it feels too easy, that’s exactly right.' : s.week === LAST ? (s.slot ? 'Just to stay loose. Stop while you still want more.' : 'Nothing to prove this week. Keep it gentle.') : step === 11 && s.slot === 2 ? 'Your first 20 minutes without a walk. Start slower than feels necessary. If you have to walk, walk for a minute and carry on.' : step === 14 && s.slot === 2 ? 'The longest run before your 5K. Get through this and you’re ready.' : '';
  if (tip) steps.push(tip);
  return { step, behind, segs, title: runs.length > 1 ? 'Run and walk' : 'Non-stop run', mins: total(segs) + 10, longest: longestOf(segs), steps };
}
// What the last few logged sessions say about aches and pains
function painAdvice(log) {
  const last = SESSIONS.filter(s => log[s.id]?.done && log[s.id].pain).sort((a, b) => dateOf(b, log).localeCompare(dateOf(a, log)) || (log[b.id].at || 0) - (log[a.id].at || 0)).slice(0, 3).map(s => log[s.id].pain);
  if (last[0] === 'sore') return { level: 2, title: 'Don’t run on it', text: 'Ride instead, if that doesn’t hurt. Go back to running once two full days, stairs included, are pain free. See a physio or GP if it’s no better in a week, if one spot on a bone hurts to press, or if a joint swells or gives way.' };
  if (last.filter(k => k !== 'fine').length >= 2) return { level: 1, title: 'That niggle keeps coming back', text: 'Swap your next run for an easy ride, then repeat last week’s runs instead of moving on. You have time to do that.' };
  return null;
}
// Things worth celebrating, in order, and the week each is due
const FIRSTS = [[5, 'Five minutes without stopping'], [10, 'Ten minutes without stopping'], [20, 'Twenty minutes without stopping'], [30, 'Half an hour without stopping']].map(([m, name]) => ({ m, name, week: WEEKS.findIndex(w => w.runs.some(r => r && longestOf(r) >= m)) + 1 }));
if (typeof module !== 'undefined') module.exports = { START, RACE, LAST, WEEKS, SESSIONS, FIRSTS, addDays, daysBetween, weekOf, dateOf, stepFor, runFor, painAdvice, running, total, longestOf, toDate };
