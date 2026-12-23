export const ARENA_COLORS = {
  blue:    { key: 'blue',    hex: '#1E90FF', name: 'Electric Blue',   crestText: '#FFFFFF', crestBg: 'linear-gradient(135deg,#004799,#0066CC)' },
  gold:    { key: 'gold',    hex: '#FACC15', name: 'Solar Gold',      crestText: '#1C1300', crestBg: 'linear-gradient(135deg,#CA8A04,#FACC15)' },
  crimson: { key: 'crimson', hex: '#EF4444', name: 'Crimson Red',     crestText: '#FFFFFF', crestBg: 'linear-gradient(135deg,#991B1B,#DC2626)' },
  emerald: { key: 'emerald', hex: '#10B981', name: 'Emerald Green',   crestText: '#FFFFFF', crestBg: 'linear-gradient(135deg,#065F46,#047857)' },
  purple:  { key: 'purple',  hex: '#A855F7', name: 'Royal Purple',    crestText: '#FFFFFF', crestBg: 'linear-gradient(135deg,#6B21A8,#A855F7)' },
  orange:  { key: 'orange',  hex: '#F97316', name: 'Vivid Orange',    crestText: '#FFFFFF', crestBg: 'linear-gradient(135deg,#C2410C,#F97316)' },
  magenta: { key: 'magenta', hex: '#EC4899', name: 'Hot Magenta',     crestText: '#FFFFFF', crestBg: 'linear-gradient(135deg,#9D174D,#EC4899)' },
  cyan:    { key: 'cyan',    hex: '#06B6D4', name: 'Bright Cyan',     crestText: '#FFFFFF', crestBg: 'linear-gradient(135deg,#0E7490,#06B6D4)' },
  lime:    { key: 'lime',    hex: '#84CC16', name: 'Acid Lime',       crestText: '#0F1A00', crestBg: 'linear-gradient(135deg,#4D7C0F,#84CC16)' },
  silver:  { key: 'silver',  hex: '#E2E8F0', name: 'Titanium Silver', crestText: '#0F172A', crestBg: 'linear-gradient(135deg,#64748B,#E2E8F0)' },
};

export const ARENA_COLOR_LIST = Object.values(ARENA_COLORS);

export const INITIAL_HOST_SLOTS = [
  { id: 1, occupied: true, owner: '@harshad',  team: 'Mumbai Blasters',  abbr: 'MB', color: 'blue',    role: 'HOST',   ready: true },
  { id: 2, occupied: true, owner: '@arjun_v',  team: 'Chennai Warriors', abbr: 'CW', color: 'gold',    role: 'PLAYER', ready: true },
  { id: 3, occupied: true, owner: '@vikram_s', team: 'Delhi Strikers',   abbr: 'DS', color: 'crimson', role: 'PLAYER', ready: true },
  { id: 4, occupied: true, owner: '@neha_r',   team: 'Setting up...',    abbr: '?',  color: null,      role: 'PLAYER', ready: false },
];

export const INITIAL_JOIN_REQUESTS = [
  { id: 'req-1', user: '@rohan_k', abbr: 'RK', color: 'purple' },
  { id: 'req-2', user: '@kabir_m', abbr: 'KM', color: 'cyan' },
];

export const INITIAL_PARTICIPANT_SLOTS = [
  { id: 1, occupied: true, owner: '@harshad',  team: 'Mumbai Blasters',  abbr: 'MB', color: 'blue',    role: 'HOST',   ready: true },
  { id: 2, occupied: true, owner: '@arjun_v',  team: 'Chennai Warriors', abbr: 'CW', color: 'gold',    role: 'PLAYER', ready: true },
  { id: 3, occupied: true, owner: '@vikram_s', team: 'Delhi Strikers',   abbr: 'DS', color: 'crimson', role: 'PLAYER', ready: true },
  { id: 4, occupied: true, owner: '@neha_r',   team: 'Royal Strikers',   abbr: 'RS', color: 'emerald', role: 'YOU',    ready: false },
];

export const TAKEN_COLOR_KEYS = ['blue', 'gold', 'crimson'];
