// Rooftop Strikers — shared tuning: pitch, teams, match rules, physics.
// One job: every number the rest of the game reads, in one place.

export const PITCH = {
  width: 960,
  height: 600,
  margin: 46, // play area inset from the canvas edge (crowd sits outside)
  goalDepth: 26,
  goalHalf: 62, // goal mouth half-height
};

export const MATCH = {
  lengthSeconds: 180, // one 3-minute half, then full time
  goalPauseSeconds: 2.2,
  winByGoldenGoal: false,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 2.6,
  sprintSpeed: 4.1,
  accel: 0.55,
  friction: 0.82,
  staminaMax: 100,
  sprintDrain: 0.9, // per frame while sprinting
  staminaRegen: 0.45, // per frame while not sprinting
  tackleRadius: 26,
  kickPower: 9.5,
  passPower: 7.2,
};

export const BALL = {
  radius: 7,
  friction: 0.988,
  maxSpeed: 16,
  bounce: 0.72,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Lantern FC',
    short: 'LAN',
    shirt: '#ffb020',
    trim: '#1c2438',
    number: '#1c2438',
    attackX: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Comet Rovers',
    short: 'COM',
    shirt: '#2ec4ff',
    trim: '#101820',
    number: '#101820',
    attackX: -1, // attacks the left-hand goal
  },
};

// Formation spots (fractions of the pitch, from the team's own goal).
// [x, y] per outfield role: two defenders, two midfielders.
export const FORMATION = [
  [0.22, 0.28],
  [0.22, 0.72],
  [0.45, 0.32],
  [0.45, 0.68],
];

export const COLORS = {
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  crowdA: ['#ffd166', '#ef476f', '#8ecae6', '#f8f9fa', '#ff9f1c'],
  crowdB: ['#06d6a0', '#118ab2', '#e07a5f', '#f4d35e', '#ffffff'],
  night: '#0d1526',
  board: '#101b31',
  boardEdge: '#24365e',
  banner: '#ffd166',
};
