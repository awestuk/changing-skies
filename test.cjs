const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const { examples, profile, ambient, calculate } = new Function(
  fs.readFileSync('src/model.js', 'utf8') + ';return {examples,profile,ambient,calculate}',
)();
const trial = (i, k) => calculate(profile(i, k, examples[i].slice(9, 12)));
test('Same air on the ground, different stopping heights', () => {
  let a = trial(2, 0),
    b = trial(2, 1);
  assert.equal(a.s.temp, b.s.temp);
  assert.equal(a.base, b.base);
  assert.ok(a.end < 8000 && b.end > 33000);
});
test('Daytime mixing, nocturnal inversion, sinking lid and marine heating', () => {
  assert.ok(!trial(0, 0).cloud && trial(0, 1).cloud);
  assert.equal(trial(0, 0).at(10000).a, trial(0, 1).at(10000).a);
  assert.ok(trial(1, 1).at(1000).a > trial(1, 1).at(0).a);
  assert.ok(trial(3, 1).end < trial(3, 0).end);
  assert.ok(trial(4, 1).cloud && !trial(4, 0).cloud);
});
test('Extreme settings keep the dew point bounded and a finite profile', () => {
  for (let i = 0; i < examples.length; i++)
    for (let c of [
      [-8, -10, 0],
      [8, 8, 7],
      [8, -10, 7],
    ]) {
      const r = calculate(profile(i, 1, c));
      assert.ok(r.end > 0 && r.end <= 40000);
      assert.ok(r.data.every((v) => v.p > 0 && v.d <= v.t + 0.00001 && Number.isFinite(v.a)));
    }
});
test('Heating land preserves vapour pressure, sea passage adds it and the cap has a local gradient', () => {
  const land = trial(0, 1),
    sea = trial(4, 1),
    cap = trial(3, 1);
  assert.ok(Math.abs(land.at(0).e - trial(0, 0).at(0).e) < 1e-6);
  assert.ok(Math.abs(sea.at(0).e - trial(4, 0).at(0).e - 3.8) < 1e-6);
  assert.ok(cap.at(5700).a > cap.at(4700).a);
});
