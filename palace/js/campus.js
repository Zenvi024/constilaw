// Loyola Heights campus layout (hybrid: loosely modeled on the Ateneo de Manila campus, not a survey-accurate map).
// x = east, z = south, units in meters. Edit positions/landmark names here; topics come from data/palace.json.
// Positions below are on the original grid; SCALE pulls everything toward the centre (building sizes stay the same).
export const SCALE = 0.72;
const sc = (v) => Math.round(v * SCALE * 10) / 10;

export const DISTRICT_STYLE = {
  prelim:    { color: '#d9a21b', label: 'Preliminary Readings & Basic Concepts' },
  interpret: { color: '#14857f', label: 'Interpreting the Constitution' },
  jr:        { color: '#9b1c31', label: 'Judicial Review' },
  people:    { color: '#2f7d32', label: 'People & Government' },
  congress:  { color: '#1d4ed8', label: 'Congress' },
  exec:      { color: '#d9581b', label: 'The Executive Department' },
  judiciary: { color: '#6d3fb0', label: 'The Judicial Department' },
};

// Road graph. Katipunan Avenue runs along the west edge; three gates lead into an inner loop.
const RAW_NODES = {
  KN: [-330, -320], KG1: [-330, -170], KG2: [-330, 0], KG3: [-330, 170], KS: [-330, 330],
  G1: [-292, -170], G2: [-292, 0], G3: [-292, 170],
  W: [-200, 0], NW: [-185, -175], N: [0, -225], NE: [190, -190], E: [262, 0],
  SE: [205, 195], S: [0, 238], SW: [-185, 175], C: [25, 0], CN: [25, -115], CS: [25, 120],
};
export const NODES = Object.fromEntries(Object.entries(RAW_NODES).map(([k, [x, z]]) => [k, [sc(x), sc(z)]]));
export const EDGES = [
  ['KN', 'KG1', 18], ['KG1', 'KG2', 18], ['KG2', 'KG3', 18], ['KG3', 'KS', 18],
  ['KG1', 'G1', 9], ['KG2', 'G2', 11], ['KG3', 'G3', 9],
  ['G1', 'NW', 9], ['G2', 'W', 11], ['G3', 'SW', 9],
  ['W', 'NW', 9], ['NW', 'N', 9], ['N', 'NE', 9], ['NE', 'E', 9], ['E', 'SE', 9], ['SE', 'S', 9], ['S', 'SW', 9], ['SW', 'W', 9],
  ['W', 'C', 11], ['C', 'E', 9], ['C', 'CN', 8], ['CN', 'N', 8], ['C', 'CS', 8], ['CS', 'S', 8],
];

// Buildings. shape: box | gesu | gym | dome | courts | library | pavilion | grandstand
// style: white | cream | brick | blue | glass | concrete
export const BUILDINGS = {
  // I. Gate 2
  gate2:       { name: 'Gate 2 Pavilion', short: 'Gate 2',            x: -252, z: -30,  w: 30, d: 18, h: 2, style: 'white',    shape: 'pavilion' },
  // IV. People & Government (west, inside Gate 1-2)
  xavier:      { name: 'Xavier Hall',                x: -246, z: -136, w: 40, d: 24, h: 3, style: 'cream' },
  kostka:      { name: 'Kostka Hall',                x: -248, z: -80,  w: 38, d: 22, h: 3, style: 'cream' },
  faber:       { name: 'Faber Hall',                 x: -128, z: -48,  w: 38, d: 24, h: 3, style: 'white' },
  // II-III. Academic core (southwest)
  oldrizal:    { name: 'Old Rizal Library', short: 'Old Rizal Lib.',          x: -140, z: 128,  w: 40, d: 28, h: 3, style: 'brick' },
  rizal:       { name: 'Rizal Library',              x: -86,  z: 62,   w: 62, d: 36, h: 5, style: 'concrete', shape: 'library', porch: 8 },
  delacosta:   { name: 'Dela Costa Hall',            x: -20,  z: 52,   w: 30, d: 22, h: 3, style: 'white' },
  arete:       { name: 'Areté',                      x: -28,  z: 168,  w: 44, d: 28, h: 3, style: 'glass' },
  matteoricci: { name: 'Matteo Ricci Study Hall', short: 'Matteo Ricci',    x: -88,  z: 158,  w: 34, d: 22, h: 2, style: 'white' },
  gesu:        { name: 'Church of the Gesù', short: 'Gesù',         x: -246, z: 102,  w: 36, d: 46, h: 1, style: 'white',    shape: 'gesu' },
  // V-A. Congress (north)
  beg:         { name: 'Blue Eagle Gym',             x: -112, z: -150, w: 58, d: 40, h: 2, style: 'blue',     shape: 'gym' },
  henrysy:     { name: 'Henry Sy Sr. Hall', short: 'Henry Sy Hall',          x: -6,  z: -52,  w: 36, d: 26, h: 6, style: 'glass' },
  mvp:         { name: 'MVP Center for Student Leadership', short: 'MVP Center', x: 72, z: -50, w: 34, d: 24, h: 3, style: 'white' },
  gonzaga:     { name: 'Gonzaga Hall',               x: 64,  z: -132, w: 46, d: 26, h: 3, style: 'cream' },
  bellarmine:  { name: 'Bellarmine Hall', short: 'Bellarmine',            x: 150, z: -48,  w: 36, d: 24, h: 3, style: 'brick' },
  berchmans:   { name: 'Berchmans Hall', short: 'Berchmans',             x: 168, z: -128, w: 34, d: 22, h: 3, style: 'brick' },
  coveredcourts:{ name: 'University Covered Courts', short: 'Covered Courts',  x: -32,  z: -165, w: 44, d: 30, h: 1, style: 'concrete', shape: 'courts' },
  morolorenzo: { name: 'Moro Lorenzo Sports Center', short: 'Moro Lorenzo', x: 70,  z: -272, w: 66, d: 38, h: 3, style: 'blue',     shape: 'gym' },
  grandstand:  { name: 'Football Field Grandstand', short: 'Grandstand',  x: 200, z: -238, w: 56, d: 18, h: 2, style: 'concrete', shape: 'grandstand' },
  // V-B. Executive (east / southeast)
  leong:       { name: 'Leong Hall',                 x: 96,  z: 50,   w: 40, d: 26, h: 4, style: 'glass' },
  seca:        { name: 'SEC-A',                      x: 172, z: 48,   w: 36, d: 24, h: 4, style: 'concrete' },
  secb:        { name: 'SEC-B',                      x: 176, z: 116,  w: 36, d: 24, h: 4, style: 'concrete' },
  secc:        { name: 'SEC-C',                      x: 62, z: 152,  w: 32, d: 22, h: 3, style: 'concrete' },
  jgsom:       { name: 'John Gokongwei School of Management', short: 'JGSOM', x: 284, z: 80, w: 40, d: 28, h: 4, style: 'glass' },
  pldtctc:     { name: 'PLDT-CTC',                   x: 280, z: -84,  w: 32, d: 24, h: 3, style: 'blue' },
  observatory: { name: 'Manila Observatory', short: 'Observatory',         x: 262, z: 150,  w: 34, d: 28, h: 2, style: 'white',    shape: 'dome' },
  // V-C. Judiciary (south)
  faura:       { name: 'Faura Hall',                 x: -112, z: 248, w: 40, d: 26, h: 4, style: 'brick' },
  sdc:         { name: 'Social Development Complex', short: 'SDC', x: -20,  z: 272, w: 44, d: 26, h: 4, style: 'cream' },
  jesuitres:   { name: 'Jesuit Residence', short: 'Jesuit Residence',           x: 78,  z: 262,  w: 44, d: 26, h: 5, style: 'white' },
  cervini:     { name: 'Cervini Hall',               x: 158, z: 242,  w: 30, d: 22, h: 3, style: 'cream' },
  eliazo:      { name: 'Eliazo Hall',                x: 236, z: 246,  w: 30, d: 22, h: 3, style: 'cream' },
};

for (const b of Object.values(BUILDINGS)) { b.x = sc(b.x); b.z = sc(b.z); }

export const FIELD = { x: sc(200), z: sc(-292) - 8, w: 100, d: 54 }; // football field beside the grandstand (decor)
export const EAGLE = { x: sc(-238), z: sc(22) };                  // Blue Eagle statue at the Gate 2 plaza
export const BOUNDS = { minX: sc(-360), maxX: sc(360), minZ: sc(-350), maxZ: sc(350) };
export const SPAWN = { x: sc(-312), z: sc(6), yaw: -Math.PI / 2 }; // just outside Gate 2 on Katipunan, facing the campus
