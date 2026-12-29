let day = 0,
  level = 2000,
  fraction = 1,
  playing = false,
  flight = null,
  oldAir,
  air,
  run,
  clock = 0;
const ids = ['heating', 'aloft', 'lid'],
  fmt = (x) => (x > 0 ? '+' : '') + temp(x);
function choose(i) {
  day = i;
  const p = examples[i];
  level = [2000, 0, 10000, 4700, 2000, 2200][i];
  selectBtn('days', i);
  ['title', 'where', 'before', 'after'].forEach((id, j) => set(id, p[j + 1]));
  set('story', p[14]);
  ids.forEach((id, j) => ($(id).value = p[j + 9]));
  playing = false;
  change(1);
}
function change(k) {
  fraction = k;
  flight = null;
  $('progress').value = 100 * k;
  const mods = ids.map((id) => +$(id).value);
  bars();
  const customised = mods.some((value, j) => value !== examples[day][9 + j]);
  set(
    'story',
    customised
      ? 'Your changes affect different layers. The near-surface effect fades by ' +
          num(day === 1 ? 1000 : 3500) +
          ' ft. The upper change builds from 3,500 ft to 15,000 ft. Extra warming starts at ' +
          num(examples[day][12]) +
          ' ft. Compare the dashed line with the new profile.'
      : examples[day][14],
  );
  set('title', customised ? 'Your temperature profile' : examples[day][1]);
  ['groundVal', 'airVal', 'capVal'].forEach((id, j) => set(id, fmt(mods[j])));
  oldAir = profile(day, 0, mods);
  air = profile(day, k, mods);
  run = calculate(air);
  set('surface', temp(air.temp));
  set('upper', temp(ambient(air, 10000)));
  set('mean', temp((air.temp - ambient(air, 10000)) / 10));
  set('humidity', (air.rh >= 100 ? 100 : Math.min(99.9, Math.round(air.rh * 10) / 10)) + '%');
  set('play', playing ? 'Ⅱ Pause' : fraction === 1 ? '▶ Replay change' : '▶ Play change');
  inspect();
}
function inspect() {
  const t = ambient(air, level),
    was = ambient(oldAir, level),
    rate = t - ambient(air, level + 1000);
  set('heightLabel', num(level) + ' ft · Outside air');
  set('now', temp(t));
  set('was', 'Before ' + temp(was) + ' · ' + fmt(t - was));
  $('chart').setAttribute('aria-valuenow', level);
  $('chart').setAttribute('aria-valuetext', num(level) + ' ft, ' + temp(t));
  $('parcelLegend').hidden = flight === null;
  set('launch', flight === null ? '↑ Launch parcel' : '↺ Launch again');
  if (flight === null) {
    set(
      'result',
      rate < -0.01
        ? 'An inversion.'
        : rate > 3.01
          ? 'Very steep cooling.'
          : 'Above ' + num(level) + ' ft.',
    );
    const relative = rate - (was - ambient(oldAir, level + 1000));
    set(
      'why',
      'The outside air ' +
        (Math.abs(rate) < 0.01
          ? 'stays at the same temperature'
          : (rate < 0 ? 'warms by ' : 'cools by ') + temp(Math.abs(rate))) +
        ' over the next 1,000 ft. ' +
        (rate < -0.01
          ? 'A rising parcel cools as the air around it gets warmer. It quickly loses buoyancy.'
          : Math.abs(relative) < 0.01
            ? 'Try a different height to see which layers changed.'
            : relative > 0
              ? 'The outside air cools faster with height than before. That favours a rising parcel, which may even gain on its surroundings.'
              : 'The air cools more slowly with height than before. That makes it harder for a rising parcel to stay warmer.'),
    );
  } else {
    const z = flight,
      v = run.at(z),
      done = z >= run.end,
      wet = run.cloud && z >= run.base;
    set(
      'result',
      num(z) +
        ' ft · ' +
        (done
          ? run.stop === null
            ? 'Still rising.'
            : 'Rise stops.'
          : wet
            ? 'Cloud growing.'
            : 'Rising.'),
    );
    set(
      'why',
      done
        ? run.stop === null
          ? 'The parcel is still warmer at the 40,000 ft model limit.'
          : 'The parcel matches the outside temperature' +
            (z > 15000 ? ' above the graph. ' : '. ') +
            (wet
              ? 'Cloud began at ' + num(run.base) + ' ft.'
              : v.rh >= 100
                ? 'It just reaches saturation.'
                : 'It stopped before reaching its dew point.')
        : 'The parcel is ' +
            temp(v.gap) +
            ' warmer than its surroundings. ' +
            (wet
              ? 'Condensing water releases heat, slowing its cooling.'
              : 'Expanding air cools as pressure falls.') +
            (z > 15000 ? ' It has climbed above the graph.' : ''),
    );
  }
  draw(clock);
}
function chart(t) {
  const q = surface('chart');
  if (!q) return;
  const { c, w, h } = q,
    Y = (z) => h - 32 - (z * (h - 51)) / 15000;
  let lo = Math.floor((Math.min(ambient(air, 15000), ambient(oldAir, 15000), -8) - 2) / 10) * 10,
    hi = Math.ceil((Math.max(air.temp + air.heat, oldAir.temp, 20) + 2) / 10) * 10;
  let X = (v) => 57 + ((w - 78) * (v - lo)) / (hi - lo);
  for (let x = lo; x <= hi; x += 10) {
    path(
      c,
      [
        [X(x), Y(0)],
        [X(x), Y(15000)],
      ],
      '#e2ebeb',
    );
    text(c, x + '°', X(x), h - 13, '#557181', 11);
  }
  for (let z = 0; z <= 15000; z += 3000) {
    path(
      c,
      [
        [X(lo), Y(z)],
        [X(hi), Y(z)],
      ],
      '#e4ecee',
    );
    text(c, num(z) + (z ? '' : ' ft'), 48, Y(z), '#557181', 11, 'right');
  }
  const line = (fn, max, col, thick, dash = []) => {
    let a = [];
    for (let z = 0; z < max; z += 50) a.push([X(fn(z)), Y(z)]);
    a.push([X(fn(max)), Y(max)]);
    path(c, a, col, thick, dash);
  };
  line((z) => ambient(oldAir, z), 15000, '#7b91a1', 2.4, [5, 4]);
  line((z) => ambient(air, z), 15000, '#077c78', 3);
  path(
    c,
    [
      [X(lo), Y(level)],
      [X(hi), Y(level)],
    ],
    '#34576b98',
    1,
    [3, 3],
  );
  for (let [s, col] of [
    [oldAir, '#8a9fad'],
    [air, '#00746b'],
  ]) {
    let x = X(ambient(s, level));
    dot(c, x, Y(level), 6, col);
    dot(c, x, Y(level), 2.6, 'white');
  }
  if (flight !== null) {
    const top = Math.min(flight, 15000);
    line((z) => run.at(z).t, top, '#db5b20', 2.7);
    dot(c, X(run.at(top).t), Y(top), 5, '#db5b20');
  }
}
function draw(t) {
  clock = t;
  chart(t);
  const q = surface('sky');
  if (!q) return;
  const { c, w, h } = q,
    night = day === 1,
    base = h * 0.81,
    Y = (z) => base - (z * h * 0.71) / 15000,
    k = fraction;
  c.fillStyle = grad(
    c,
    0,
    0,
    h,
    night ? ['#081631', '#29496e', '#ab9d9a'] : ['#18568c', '#559ed2', '#bce3ef', '#ffeabf'],
  );
  c.fillRect(0, 0, w, h);
  if (night) {
    seed = 68;
    for (let j = 0; j < 75; j++) dot(c, random() * w, random() * base, random() * 1.2, '#fff9');
    dot(c, w * 0.81, h * 0.21, 14, '#fffce7');
  } else sun(c, w * 0.8, h * (day === 0 ? 0.5 - 0.31 * k : 0.21), 14);
  if (day === 4) {
    c.fillStyle = grad(c, 0, base, h, ['#537f92', '#164865']);
    c.fillRect(0, base, w, h - base);
    seed = 33;
    for (let i = 0; i < 300; i++) {
      let x = w * random() + Math.sin(t + i) * 4,
        y = base + random() * (h - base);
      path(
        c,
        [
          [x, y],
          [x + random() * 32, y],
        ],
        '#c7e4f650',
        1,
      );
    }
  } else ground(c, w, h, base, night ? 0.25 + k * 0.25 : day === 0 ? 0.15 * (1 - k) : 0);
  if (night && air.rh >= 100) mist(c, w, h, base, h * 0.15, '#eff8ffbb');
  if (day === 5) mist(c, w, h, Y(6000), h * 0.32, 'rgba(219,231,241,' + 0.84 * k + ')');
  const z = flight ?? run.end;
  if (run.cloud && z >= run.base && run.base < 15000) {
    const depth = Math.min(z, 15000) - run.base;
    const age = bounded(depth * 0.029, 24, 294),
      ids = Object.keys(pics).map(Number);
    let n = ids.findIndex((i) => i >= age),
      a = ids[Math.max(0, n - 1)],
      b = ids[n],
      f = a === b ? 0 : (age - a) / (b - a),
      u = Math.max(0.16, (base - Y(depth)) / age);
    const x = w * 0.58 + Math.sin(t * 0.13) * 5;
    cloud(c, a, x, Y(run.base), u, 1 - f * f);
    cloud(c, b, x, Y(run.base), u, Math.sqrt(f));
    if (depth > 2200) cloud(c, 54, w * 0.98, Y(run.base), 0.35, 0.73);
  }
  const lid = air.cap + air.fixed;
  if (lid > 0)
    mist(c, w, h, Y(air.base + 500), h * 0.078, 'rgba(251,176,64,' + Math.min(0.6, lid * 0.12) + ')');
  seed = 27;
  for (let j = 0; j < 58; j++) {
    let f = (random() + t * 0.15) % 1,
      x = w * random(),
      y = base - f * h * 0.17,
      col = air.near >= 0 ? '#ffd67b' : '#bceaff';
    if (day === 3) {
      y = Y(air.base + 3000) + f * h * 0.125;
      col = '#ffcb7a';
    } else if (day === 2 || day === 5) {
      x = w * f;
      y = h * (0.13 + random() * 0.38);
      col = air.upper < 0 ? '#acffff' : '#ffe29b';
    } else if (air.near < 0) y = base - (1 - f) * h * 0.12;
    c.globalAlpha = k * Math.sin(Math.PI * f) * 0.9;
    path(
      c,
      [
        [x, y],
        [x + (day === 2 || day === 5 ? 15 : 1), y + (day === 2 || day === 5 ? 0 : 10)],
      ],
      col,
      2,
    );
  }
  c.globalAlpha = 1;
  if (flight !== null) {
    let v = Math.min(15000, flight);
    path(
      c,
      [
        [w * 0.58, base],
        [w * 0.58, Y(v)],
      ],
      '#ed8228',
      3,
      [4, 4],
    );
    dot(c, w * 0.58, Y(v), 10, '#fff');
    dot(c, w * 0.58, Y(v), 7, '#ec721d');
    pill(
      c,
      (flight > 15000 ? '↑ Above view · ' : '') + num(flight) + ' ft',
      w * 0.58,
      Math.max(17, Y(v) - 26),
    );
  } else {
    let y = Y(level);
    path(
      c,
      [
        [0, y],
        [w, y],
      ],
      '#ffffffaa',
      1,
      [5, 4],
    );
    pill(c, num(level) + ' ft', w - 66, y);
  }
}
buttons(
  'days',
  examples.map((a) => a[0]),
  choose,
);
$('reset').onclick = () => choose(day);
$('progress').oninput = (e) => {
  playing = false;
  change(e.target.value / 100);
};
ids.forEach(
  (id) =>
    ($(id).oninput = () => {
      playing = false;
      change(1);
    }),
);
$('play').onclick = () => {
  playing = !playing;
  change(fraction === 1 ? 0 : fraction);
};
$('launch').onclick = () => {
  playing = false;
  change(fraction);
  flight = 0;
  inspect();
};
function pick(e) {
  let r = $('chart').getBoundingClientRect();
  level = bounded(Math.round(((r.bottom - 32 - e.clientY) / (r.height - 51)) * 150) * 100, 0, 15000);
  flight = null;
  inspect();
}
$('chart').onpointerdown = (e) => {
  $('chart').setPointerCapture(e.pointerId);
  pick(e);
};
$('chart').onpointermove = (e) => {
  if ($('chart').hasPointerCapture(e.pointerId)) pick(e);
};
$('chart').onkeydown = (e) => {
  const step = { ArrowUp: 100, ArrowDown: -100, PageUp: 1000, PageDown: -1000, Home: -15000, End: 15000 }[
    e.key
  ];
  if (step) {
    e.preventDefault();
    level = bounded(level + step, 0, 15000);
    flight = null;
    inspect();
  }
};
choose(0);
start((dt) => {
  if (playing) {
    let f = Math.min(1, fraction + dt / 8);
    playing = f < 1;
    change(f);
  }
  if (flight !== null && flight < run.end) {
    flight = Math.min(run.end, flight + dt * Math.max(600, run.end / 6));
    inspect();
  }
  return false;
}, draw);
