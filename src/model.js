const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const es = (t) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));
const dew = (e) => (243.12 * Math.log(e / 6.112)) / (17.62 - Math.log(e / 6.112));
const ratio = (e, p) => (0.622 * e) / (p - e);
const DRY = 3,
  STANDARD = 1.98;
function moistRate(t, p) {
  let K = t + 273.15,
    L = 2.501e6 - 2350 * t,
    r = ratio(es(t), p);
  return (DRY * (1 + (L * r) / (287.05 * K))) / (1 + (L * L * 0.622 * r) / (1005 * 287.05 * K * K));
}
const levels = [10000, 20000, 40000],
  step = 20,
  topZ = 40000;
function calculate(s) {
  let t0 = s.temp + s.heat,
    p0 = s.press,
    e0 = (es(s.temp) * s.rh) / 100,
    r0 = ratio(e0, p0);
  let data = [],
    p = p0,
    t = t0,
    sat = e0 >= es(t0) - 1e-8,
    base = sat ? 0 : null,
    stop = null,
    free = null,
    freeze = null;
  for (let z = 0; z <= topZ; z += step) {
    let a = ambient(s, z),
      dryT;
    if (z) {
      let prev = data.at(-1),
        dg = 9.80665 * 0.3048 * step;
      p *= Math.exp(-dg / (287.05 * (273.15 + 0.5 * (prev.a + a))));
      dryT = t0 - (DRY * z) / 1000;
      let newSat = (e0 * p) / p0 >= es(dryT);
      let startP = prev.p;
      if (!sat && newSat) {
        let u = (prev.t - prev.d) / (prev.t - prev.d + dew((e0 * p) / p0) - dryT);
        base = z - step + step * u;
        sat = true;
        startP = prev.p * (p / prev.p) ** u;
        t = t0 - (DRY * base) / 1000;
      }
      if (!sat) t = dryT;
      else {
        // Integrate the saturated lapse rate over the part of this step above cloud base.
        t -= (moistRate(t, startP) * Math.min(step, z - base)) / 1000;
      }
      if (freeze === null && prev.a > 0 && a <= 0) freeze = z - step + (step * prev.a) / (prev.a - a);
    } else dryT = t0;
    let e = sat ? es(t) : (e0 * p) / p0,
      d = sat ? t : dew(e),
      r = ratio(e, p),
      gap = t - a;
    let point = {
      z,
      p,
      t,
      a,
      d,
      dryT,
      gap,
      e,
      rh: (100 * e) / es(t),
      vap: r * 1000,
      cond: Math.max(0, (r0 - r) * 1000),
    };
    data.push(point);
    if (z >= s.lift && stop === null && gap <= 1e-7) {
      let prev = data.at(-2);
      stop = z === s.lift ? z : z - step + step * clamp(prev.gap / (prev.gap - gap));
    }
    if (stop !== null && z > stop + 100 && gap > 0.05 && free === null) free = z;
  }
  function at(z) {
    z = clamp(z, 0, topZ);
    let k = Math.min(data.length - 2, Math.floor(z / step)),
      b = data[k],
      c = data[k + 1],
      f = (z - b.z) / step,
      out = {};
    for (let key in b) out[key] = b[key] + (c[key] - b[key]) * f;
    out.z = z;
    if (base !== null && z >= base) {
      if (b.z < base) {
        out.t =
          t0 - (DRY * base) / 1000 - (moistRate(t0 - (DRY * base) / 1000, out.p) * (z - base)) / 1000;
      }
      out.d = out.t;
      out.rh = 100;
      out.e = es(out.t);
      out.vap = Math.min(r0, ratio(out.e, out.p)) * 1000;
      out.cond = Math.max(0, r0 * 1000 - out.vap);
    } else {
      out.t = out.dryT;
      out.e = (e0 * out.p) / p0;
      out.d = Math.min(out.t, dew(out.e));
      out.rh = Math.min(100, (100 * out.e) / es(out.t));
      out.cond = 0;
      out.vap = r0 * 1000;
    }
    out.gap = out.t - out.a;
    return out;
  }
  let end = stop ?? topZ,
    cloud = base !== null && end > base + 1,
    depth = cloud ? end - base : 0;
  let deep = depth >= 16000 && at(end).t <= -20,
    forced = cloud && end <= s.lift + 0.1;
  let kind = !cloud
    ? 'Clear sky'
    : deep
      ? 'Thunderstorm potential'
      : depth > 7800
        ? 'Towering cumulus'
        : forced
          ? 'Layer cloud'
          : depth < 700
            ? 'Cloud wisps'
            : 'Cumulus';
  let max = levels.find((h) => end < h * 0.94) || topZ;
  return { s, data, at, base, end, stop, cloud, deep, forced, depth, kind, freeze, free, max };
}

// Starting profiles and changes in °C. The scenario is an illustrated experiment.
const examples = [
  [
    'Sunshine',
    'A sunny afternoon',
    'Oxfordshire · Land heating',
    '06:00',
    '14:00',
    15,
    77,
    1.5,
    1.45,
    5,
    0,
    0,
    6400,
    2.8,
    'Sunlight warms the fields. They warm the air in contact with them, and thermals mix that heat upwards. The ground can gain several degrees while the air at 10,000 ft hardly changes. Try launching at dawn and again in the afternoon.',
  ],
  [
    'Clear night',
    'Cold air pools below',
    'Cotswolds · Night cooling',
    'Dusk',
    'Dawn',
    13,
    78,
    2,
    1.65,
    -6,
    0,
    0,
    6400,
    0.6,
    'Under clear skies the land radiates heat away. In light winds, the lowest air cools fastest. Find the part of the profile that now slopes to the right. Temperature rises with height there, creating an inversion that can trap mist.',
  ],
  [
    'Cold air aloft',
    'A colder sky overhead',
    'Midlands · Upper winds',
    'Before',
    'After',
    21,
    70,
    2.5,
    1.55,
    0,
    -6.9,
    0,
    6400,
    2.8,
    'The upper wind brings colder air across the Midlands. The same ground temperature and humidity can now support much deeper cloud. Above 3,500 ft the outside cooling rate increases from 1.55 to 2.15°C per 1,000 ft. The same 1.6°C warm lid is present on both days. Compare this pair with Cumulus vs storm in Updraft.',
  ],
  [
    'Sinking air',
    'A warm lid develops',
    'Southern England · High pressure',
    'Before',
    'After',
    20,
    77,
    2.6,
    1.7,
    0,
    0,
    5,
    4700,
    2.6,
    'Air descending above the mixed layer is compressed and warms. This can put warmer air over cooler air. A thermal may still reach cloud base, then lose its advantage as it enters the lid. Inspect 4,700 ft and launch a parcel.',
  ],
  [
    'Over the sea',
    'Showers on a cold wind',
    'Irish Sea · Polar maritime air',
    'Upwind',
    'Downwind',
    6,
    72,
    1.5,
    1.8,
    5,
    -1,
    0,
    6400,
    2.6,
    'Cold air crossing warmer water picks up heat and moisture from below. The lower profile steepens and more water vapour becomes available for cloud. Follow the air towards the coast and see how much higher a parcel gets.',
  ],
  [
    'Warm front',
    'Warmer air slides overhead',
    'Kent · Warm advection',
    'Before',
    'After',
    9,
    74,
    1.8,
    1.8,
    0,
    2,
    5,
    2200,
    3,
    'Warm air arrives above a wedge of cooler air. A parcel from the ground may struggle to rise, even as moist air gliding up the frontal slope produces layers of cloud above it. The grey veil represents that separate airstream.',
  ],
];
function profile(i, k, changes) {
  const p = examples[i],
    [heating, aloft, lid] = changes;
  const temp = p[5] + heating * k,
    rh = Math.min(100, (p[6] * es(p[5]) + (i === 4 ? 380 * k : 0)) / es(temp));
  return {
    temp,
    rh,
    heat: p[13],
    press: i === 2 ? 1015 : 1013,
    lift: 0,
    low: p[7],
    high: p[8],
    near: heating * k,
    mix: i === 1 ? 1000 : 3500,
    upper: aloft * k,
    cap: lid * k,
    base: p[12],
    fixed: i === 2 ? 1.6 : 0,
  };
}
function ambient(s, z) {
  const a = Math.min(36000, z);
  return (
    Math.max(
      -78,
      s.temp -
        (s.low * Math.min(3500, a)) / 1000 -
        (s.high * Math.max(0, a - 3500)) / 1000 -
        s.near * clamp(a / s.mix) +
        s.upper * Math.max(0, (a - 3500) / 11500) +
        (s.cap + s.fixed) * clamp((a - s.base) / 1000),
    ) +
    0.0002 * Math.max(0, z - 36000)
  );
}
