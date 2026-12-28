'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), P = require('../plan.js');
const of = n => P.SESSIONS.filter(s => s.week === n), isRun = s => ['run', 'race'].includes(s.type);
const did = (n, slots = ['tue', 'thu', 'sat'], felt = 'right') => Object.fromEntries(slots.map(d => [`w${n}-${d}`, { done: true, felt }]));
const weeks = (...n) => Object.assign({}, ...n.map(x => did(x)));
test('starts on a Monday, and week 15 ends on 5K day, a Sunday', () => {
  assert.equal(P.toDate(P.START).getDay(), 1); assert.equal(P.toDate(P.RACE).getDay(), 0);
  assert.equal(P.WEEKS.length, 15); assert.equal(P.dateOf(P.SESSIONS.find(s => s.type === 'race'), {}), P.RACE);
  assert.equal(P.weekOf('2027-03-28'), 13); assert.equal(P.weekOf('2027-03-29'), 14);
});
test('three runs a week, never on back-to-back days', () => {
  for (let n = 1; n <= 15; n++) assert.equal(of(n).filter(isRun).length, 3);
  const d = P.SESSIONS.filter(isRun).map(s => P.dateOf(s, {})).sort();
  for (let i = 1; i < d.length; i++) assert.ok(P.daysBetween(d[i - 1], d[i]) >= 2, d[i]);
});
test('every run starts and ends on running, and builds gently', () => {
  let load = 0, long = 0;
  P.WEEKS.slice(0, 14).forEach((w, i) => {
    w.runs.forEach(r => assert.equal(r.length % 2, 1));
    const mins = w.runs.reduce((x, r) => x + P.total(P.running(r)), 0), sat = P.longestOf(w.runs[2]);
    if (w.light) { assert.ok(mins < load, `week ${i + 1}`); return; }
    if (load) assert.ok(mins >= load && mins - load <= 12, `week ${i + 1}: ${load} to ${mins}`);
    assert.ok(sat >= long && sat - long <= 8, `week ${i + 1}: ${long} to ${sat}`);
    load = mins; long = sat;
  });
});
test('going to plan, every week is its own week', () => {
  const log = weeks(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14);
  for (let n = 1; n <= 15; n++) { assert.equal(P.stepFor(n, log, 16), n); assert.equal(P.stepFor(n, {}, 1), n); }
});
test('two runs are enough to move on, one isn’t, and neither are two hard ones', () => {
  assert.equal(P.stepFor(2, did(1, ['tue', 'sat']), 2), 2);
  assert.equal(P.stepFor(2, did(1, ['tue']), 2), 1);
  assert.equal(P.stepFor(2, did(1, ['tue', 'thu', 'sat'], 'hard'), 2), 1);
});
test('a missed week is repeated, then a lighter week is skipped to catch up', () => {
  const log = weeks(1, 2);
  assert.equal(P.stepFor(4, log, 4), 3); assert.equal(P.stepFor(5, log, 4), 5);
});
test('three missed weeks can be made up in time', () => {
  assert.equal(P.stepFor(15, weeks(1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 14), 15), 15);
});
test('two weeks off means easing back in', () => { assert.equal(P.stepFor(8, weeks(1, 2, 3, 4, 5), 8), 5); });
test('never ahead of the plan, never below week 1', () => {
  for (let k = 0; k < 3000; k++) {
    const log = Object.assign({}, ...Array.from({ length: 14 }, (_, i) => did(i + 1, ['tue', 'thu', 'sat'].filter(() => Math.random() < .6), Math.random() < .2 ? 'hard' : 'right')));
    for (let n = 1; n <= 15; n++) { const s = P.stepFor(n, log, 1 + k % 16); assert.ok(s >= 1 && s <= n); for (const r of of(n).filter(isRun)) assert.ok(!/undefined|NaN/.test(JSON.stringify(P.runFor(r, log, 15)))); }
  }
});
test('5K day offers walk breaks to anyone who still needs them', () => {
  const race = P.SESSIONS.find(s => s.type === 'race');
  assert.match(P.runFor(race, weeks(1, 2, 3, 4, 5, 6), 15).steps.join(), /walk breaks from the start/);
  assert.match(P.runFor(race, {}, 1).steps.join(), /whenever you need/);
});
test('pain advice', () => {
  const k = v => ({ done: true, pain: v });
  assert.equal(P.painAdvice({ 'w1-tue': k('sore') }).level, 2);
  assert.equal(P.painAdvice({ 'w1-tue': k('niggle'), 'w1-thu': k('niggle') }).level, 1);
  assert.equal(P.painAdvice({ 'w1-tue': k('sore'), 'w1-thu': k('fine') }), null);
});
