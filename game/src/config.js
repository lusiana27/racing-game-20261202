// Sunset Coast Grand Prix — shared constants: track shape, cars, race rules.
// All art, names and numbers here are original to this entry.
export const STEP = 1 / 60;
export const LAPS = 3;
export const TRACK_WIDTH = 150;
export const WORLD = { width: 2600, height: 1700 };

// Control points of the coastal circuit (closed loop). The shape is the game's
// signature: a long beach straight, a hairpin at the lighthouse, S-curves
// through the palms, and a fast kink back to the start/finish straight.
export const CONTROL_POINTS = [
  [420, 1350], [900, 1420], [1450, 1380], [1980, 1420], [2320, 1250],
  [2400, 900], [2280, 620], [1980, 480], [1750, 640], [1500, 430],
  [1150, 380], [800, 520], [560, 760], [380, 1020],
];

// The eight cars of the grid: player first, then seven rivals with their own
// colour, silhouette accent and pace. Names are invented for this game.
export const CARS = [
  { name: 'YOU', color: '#ffcf3f', accent: '#1c1c22', pace: 1.0, player: true },
  { name: 'MARLO', color: '#e5484d', accent: '#ffffff', pace: 0.985 },
  { name: 'KITE', color: '#3f8cff', accent: '#ffffff', pace: 0.975 },
  { name: 'VESPA', color: '#2fbf71', accent: '#10231a', pace: 0.965 },
  { name: 'NOVA', color: '#b678f0', accent: '#ffffff', pace: 0.955 },
  { name: 'ORIN', color: '#ff7a1a', accent: '#2b1503', pace: 0.945 },
  { name: 'JUNO', color: '#22c8d6', accent: '#062a2e', pace: 0.935 },
  { name: 'PIP', color: '#f06fb6', accent: '#2e0a20', pace: 0.925 },
];

export const BEST_KEY = 'sunset-coast-gp-best-ms';
