// The six circuits of Pulau Senja. Each is a closed loop of control points
// in the 2400x1600 world, a dusk palette of its own, and medal par times for
// a 3-lap race (seconds). Nitro cans sit at fractions of the lap length.
// Par times are set from measured autopilot pace (no boost): gold is about
// the autopilot's own total, silver ~15% slower, bronze ~30% slower — a
// human who drifts and spends nitro can beat gold.

export const TRACKS = [
  {
    id: 'senja-oval',
    name: 'Senja Oval',
    place: 'Pantai Senja — the sunset straight',
    difficulty: 1,
    width: 120,
    par: { gold: 22, silver: 26, bronze: 29 },
    theme: { ground: '#3a2b4d', grass: '#2e4030', curb: '#d84a4a' },
    nitro: [0.22, 0.47, 0.71, 0.93],
    points: [
      { x: 480, y: 420 }, { x: 900, y: 340 }, { x: 1500, y: 340 },
      { x: 1920, y: 420 }, { x: 2050, y: 700 }, { x: 1920, y: 1080 },
      { x: 1500, y: 1180 }, { x: 900, y: 1180 }, { x: 480, y: 1080 },
      { x: 350, y: 700 },
    ],
  },
  {
    id: 'pasar-chicane',
    name: 'Pasar Chicane',
    place: 'Pasar Senja — slalom between the stalls',
    difficulty: 2,
    width: 110,
    par: { gold: 31, silver: 35, bronze: 40 },
    theme: { ground: '#43304a', grass: '#33402e', curb: '#e0a33c' },
    nitro: [0.18, 0.42, 0.63, 0.86],
    points: [
      { x: 420, y: 500 }, { x: 700, y: 380 }, { x: 1000, y: 560 },
      { x: 1300, y: 380 }, { x: 1650, y: 540 }, { x: 1980, y: 420 },
      { x: 2080, y: 760 }, { x: 1800, y: 1040 }, { x: 1450, y: 900 },
      { x: 1150, y: 1120 }, { x: 800, y: 940 }, { x: 480, y: 1080 },
      { x: 330, y: 780 },
    ],
  },
  {
    id: 'tanjung-hairpin',
    name: 'Tanjung Hairpin',
    place: 'Tanjung Api — two hairpins on the cliff road',
    difficulty: 3,
    width: 108,
    par: { gold: 34, silver: 39, bronze: 45 },
    theme: { ground: '#2b3049', grass: '#2c3a2e', curb: '#d84a4a' },
    nitro: [0.15, 0.38, 0.6, 0.84],
    points: [
      { x: 500, y: 380 }, { x: 1200, y: 340 }, { x: 1900, y: 380 },
      { x: 2080, y: 620 }, { x: 1750, y: 720 }, { x: 1900, y: 980 },
      { x: 2050, y: 1180 }, { x: 1500, y: 1240 }, { x: 1250, y: 980 },
      { x: 950, y: 1240 }, { x: 420, y: 1160 }, { x: 340, y: 760 },
    ],
  },
  {
    id: 'kuala-serpent',
    name: 'Kuala Serpent',
    place: 'Kuala Senja — the river road',
    difficulty: 3,
    width: 106,
    par: { gold: 32, silver: 37, bronze: 42 },
    theme: { ground: '#33384a', grass: '#2a4038', curb: '#4fc3f7' },
    nitro: [0.2, 0.44, 0.66, 0.9],
    points: [
      { x: 450, y: 600 }, { x: 750, y: 380 }, { x: 1050, y: 620 },
      { x: 1350, y: 400 }, { x: 1600, y: 640 }, { x: 1900, y: 420 },
      { x: 2050, y: 700 }, { x: 1850, y: 960 }, { x: 1550, y: 780 },
      { x: 1250, y: 1040 }, { x: 950, y: 820 }, { x: 650, y: 1060 },
      { x: 380, y: 880 },
    ],
  },
  {
    id: 'gunung-switchback',
    name: 'Gunung Switchback',
    place: 'Gunung Senja — climb, brake, climb again',
    difficulty: 4,
    width: 110,
    par: { gold: 35, silver: 40, bronze: 46 },
    theme: { ground: '#2c2f42', grass: '#2f3d2c', curb: '#e0a33c' },
    nitro: [0.16, 0.4, 0.62, 0.85],
    points: [
      { x: 600, y: 380 }, { x: 1300, y: 360 }, { x: 1950, y: 420 },
      { x: 2100, y: 700 }, { x: 1700, y: 820 }, { x: 1950, y: 1050 },
      { x: 1650, y: 1220 }, { x: 1200, y: 1000 }, { x: 900, y: 1220 },
      { x: 500, y: 1080 }, { x: 700, y: 820 }, { x: 380, y: 640 },
    ],
  },
  {
    id: 'pelabuhan-loop',
    name: 'Pelabuhan Loop',
    place: 'Pelabuhan Senja — the last ferry',
    difficulty: 2,
    width: 118,
    par: { gold: 22, silver: 25, bronze: 29 },
    theme: { ground: '#3d2c46', grass: '#2e4030', curb: '#4fc3f7' },
    nitro: [0.24, 0.48, 0.72, 0.94],
    points: [
      { x: 420, y: 760 }, { x: 700, y: 400 }, { x: 1300, y: 360 },
      { x: 1850, y: 420 }, { x: 2060, y: 760 }, { x: 1850, y: 1120 },
      { x: 1300, y: 1200 }, { x: 700, y: 1160 }, { x: 360, y: 1000 },
    ],
  },
];

/** A track by id, or the first track when the id is unknown. */
export function trackById(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}
