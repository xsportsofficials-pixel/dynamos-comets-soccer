// Every tuning number, colour and team fact in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Dhaka Dynamos (amber) host Chittagong Comets (teal).

export const STEP = 1 / 60; // fixed simulation step, seconds

export const VIEW = { width: 1280, height: 720 };

// The pitch rectangle, in logical pixels. The crowd sits outside it.
export const PITCH = { x: 76, y: 96, w: 1128, h: 528 };
export const GOAL = { halfHeight: 62, depth: 26 }; // mouth half-height, net depth
export const GOAL_LINE_LEFT = PITCH.x;
export const GOAL_LINE_RIGHT = PITCH.x + PITCH.w;
export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// A real match is 90 minutes; here 180 seconds of play stand for a full match,
// so one real second is thirty seconds of match clock.
export const MATCH_SECONDS = 180;
export const CLOCK_RATE = 90 / MATCH_SECONDS; // match minutes per real second

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Dhaka Dynamos',
    short: 'DYN',
    shirt: '#f5a623',
    shirtDark: '#b97a08',
    shorts: '#1c2733',
    socks: '#f5a623',
    keeper: '#e5484d',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Chittagong Comets',
    short: 'COM',
    shirt: '#17b8a6',
    shirtDark: '#0b7a6e',
    shorts: '#10202b',
    socks: '#17b8a6',
    keeper: '#7c5cff',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Five a side: a keeper, two defenders, one midfielder, one forward. The numbers
// are the shirt numbers; roles drive formation spots and AI behaviour.
export const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];
export const SHIRT_NUMBERS = { home: [1, 4, 5, 8, 10], away: [1, 2, 3, 7, 9] };
export const PLAYER_NAMES = {
  home: ['Rafi', 'Tanvir', 'Shakib', 'Arif', 'Nayeem'],
  away: ['Rifat', 'Mehedi', 'Sojib', 'Hasan', 'Rakib'],
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 235,
  sprintSpeed: 325,
  accel: 1500,
  turnRate: 14,
  // Stamina: sprinting drains it, standing still or walking restores it. A tired
  // player runs slower and passes shorter, so sprinting is a choice, not a default.
  staminaMax: 100,
  sprintDrain: 26,
  regenWalk: 9,
  regenIdle: 16,
  tiredBelow: 25,
  tiredSpeed: 0.72,
};

export const BALL = {
  radius: 7,
  friction: 0.62, // per second of rolling
  stopSpeed: 8,
  maxSpeed: 980,
  passSpeed: 520,
  throughSpeed: 640,
  shotSpeed: 880,
  // A shot rises: z is height in pixels, zSpeed its vertical speed, gravity pulls it back.
  gravity: 1500,
  shotRise: 300,
  chipRise: 180,
  // How close a player must be to trap the ball, and how far a tackle reaches.
  trapRadius: 26,
  tackleRadius: 24,
  tackleCooldown: 0.9,
};

// How far ahead of a runner a through pass is aimed, and how the AI values a pass.
export const PASSING = {
  lead: 0.55,
  minGap: 26,
  safeGap: 90,
};

export const AI = {
  pressRadius: 260, // opponents inside this of the carrier close in
  markDistance: 46,
  shootRange: 340, // shoot when closer than this to the goal mouth
  shootAngle: 0.62, // radians of goal opening the AI wants before shooting
  passBias: 0.55, // how often the AI prefers a pass over dribbling
  thinkEvery: 0.18, // seconds between AI decisions
  keeperLine: 34, // how far off the line the keeper stands
  keeperRush: 150, // ball closer than this and the keeper comes out
};

export const PALETTE = {
  grassA: '#3d9b4f',
  grassB: '#358a45',
  line: '#f4f8f2',
  lineSoft: 'rgba(244,248,242,0.55)',
  net: 'rgba(255,255,255,0.85)',
  post: '#f8fafc',
  crowdA: '#e8b64c',
  crowdB: '#e4572e',
  crowdC: '#4f9de0',
  crowdD: '#f2f2f2',
  stand: '#20262e',
  board: '#10151c',
  boardEdge: '#2b3644',
  text: '#f4f7f5',
  muted: '#9fb0a8',
  home: '#f5a623',
  away: '#17b8a6',
  banner: '#ffd23f',
  shadow: 'rgba(0,0,0,0.30)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_DISPLAY = '"Arial Black", system-ui, sans-serif';
