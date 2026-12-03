// Neon Night GP — configuration: the night street circuit, the ten-car field and
// the tuning numbers the physics and the AI share. Everything here is data, so the
// track shape and the field can be re-tuned without touching the simulation.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;

// The circuit: control points of a closed loop through the night city. The loop mixes
// a long start/finish straight (overtaking), a tight hairpin, a fast S-curve section
// and a sweeping final corner, so one lap always has somewhere to pass and somewhere
// to brake. Coordinates are world units; the world is about 3600 x 2600.
export const TRACK_POINTS = [
  [300, 2100], [900, 2100], [1500, 2050], [2100, 2100], [2700, 2050],
  [3200, 1900], [3400, 1500], [3350, 1100], [3100, 800], [2700, 650],
  [2300, 700], [2000, 950], [1700, 700], [1300, 550], [900, 600],
  [500, 700], [350, 1100], [450, 1500], [300, 1800],
];
export const ROAD_HALF = 52; // half-width of the asphalt, in world units
export const TRACK_LENGTH_HINT = 9800;

// The field: ten drivers, each with a neon livery colour, a name and a small skill
// spread so the pack stays close for a whole race instead of stringing out.
export const DRIVERS = [
  { name: 'YOU', color: '#19e3ff', glow: '#0aa8c4', skill: 0.97, car: 'VOLT' },
  { name: 'NOVA', color: '#ff2e88', glow: '#c40e63', skill: 1.0, car: 'PULSE' },
  { name: 'KAI', color: '#ffd319', glow: '#c79a00', skill: 0.99, car: 'COMET' },
  { name: 'MIRA', color: '#7cff4d', glow: '#3fae1d', skill: 0.98, car: 'FERN' },
  { name: 'DREX', color: '#ff6a00', glow: '#c24e00', skill: 0.96, car: 'EMBER' },
  { name: 'LUNA', color: '#b967ff', glow: '#7d2fd0', skill: 0.95, car: 'HALO' },
  { name: 'RICO', color: '#ff3b30', glow: '#b81d15', skill: 0.94, car: 'FANG' },
  { name: 'SABLE', color: '#4dd7ff', glow: '#1d8fb8', skill: 0.93, car: 'TIDE' },
  { name: 'ONYX', color: '#e8e8e8', glow: '#8a8a8a', skill: 0.92, car: 'GHOST' },
  { name: 'PIP', color: '#ff9de2', glow: '#d154a8', skill: 0.9, car: 'BUBBLE' },
];

// Car tuning. Top speed is world units per second; a lap at full pace is ~75 s.
export const CAR = {
  length: 34,
  width: 17,
  topSpeed: 430,
  accel: 300,
  brake: 520,
  grip: 2.6, // how fast velocity aligns with heading (drift when steering beats it)
  steerRate: 2.9,
  offTrackGrip: 0.55, // grip multiplier on the wet runoff outside the asphalt
  offTrackDrag: 0.35, // extra speed loss per second off the road
};

// Neon signs and lamps that dress the city around the circuit. Each entry is
// [x, y, width, height, colour, label] and is drawn as a glowing billboard.
export const NEON_SIGNS = [
  [620, 1680, 150, 46, '#ff2e88', 'RAMEN'],
  [2480, 1650, 170, 50, '#19e3ff', 'NEON GP'],
  [3050, 1250, 130, 44, '#ffd319', 'HOTEL'],
  [1150, 950, 150, 46, '#7cff4d', 'ARCADE'],
  [1900, 1250, 160, 48, '#b967ff', 'CLUB X'],
  [760, 1350, 120, 40, '#ff6a00', 'TUNER'],
  [2750, 950, 140, 44, '#ff3b30', 'BAR 24'],
  [1500, 1650, 150, 46, '#4dd7ff', 'GARAGE'],
  [3350, 700, 110, 40, '#ff9de2', 'SUSHI'],
  [500, 950, 130, 42, '#19e3ff', 'METRO'],
];

// City blocks: dark building footprints with lit windows, placed away from the road.
export const BUILDINGS = [
  [700, 800, 260, 180], [1100, 1250, 300, 220], [1600, 900, 240, 200],
  [2100, 1100, 280, 240], [2500, 1250, 260, 200], [2900, 1600, 220, 180],
  [600, 1750, 240, 160], [1900, 1750, 300, 200], [1000, 1650, 220, 150],
  [2600, 400, 260, 170], [1500, 300, 280, 180], [800, 400, 220, 150],
  [3100, 500, 180, 220], [350, 1300, 180, 200], [2300, 1500, 200, 160],
];
