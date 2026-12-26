export const TEAM_COLOURS = [
  { key: 'blue', hex: '#1E90FF', name: 'Electric Blue' },
  { key: 'gold', hex: '#FACC15', name: 'Solar Gold' },
  { key: 'crimson', hex: '#EF4444', name: 'Crimson Red' },
  { key: 'emerald', hex: '#10B981', name: 'Emerald Green' },
  { key: 'purple', hex: '#A855F7', name: 'Royal Purple' },
  { key: 'orange', hex: '#F97316', name: 'Vivid Orange' },
  { key: 'magenta', hex: '#EC4899', name: 'Hot Magenta' },
  { key: 'cyan', hex: '#06B6D4', name: 'Bright Cyan' },
  { key: 'lime', hex: '#84CC16', name: 'Acid Lime' },
  { key: 'silver', hex: '#E2E8F0', name: 'Titanium Silver' },
];

export const ALLOWED_COLOUR_HEX_SET = new Set(TEAM_COLOURS.map((c) => c.hex.toUpperCase()));

export const COLOUR_META_BY_HEX = new Map(
  TEAM_COLOURS.map((c) => [c.hex.toUpperCase(), c])
);

export const ACTIVE_ROOM_STATUSES = ['WAITING', 'READY', 'LIVE', 'PAUSED'];
export const DASHBOARD_ACTIVE_ROOM_STATUSES = [
  'WAITING',
  'READY',
  'LIVE',
  'PAUSED',
  'COMPLETED',
  'EVALUATING',
];
export const ACTIVE_PARTICIPANT_STATUSES = ['ACTIVE', 'DISCONNECTED'];

export const INITIAL_PURSE_RUPEES = 1200000000n;
export const DEFAULT_MIN_PARTICIPANTS = 2;
export const DEFAULT_MAX_PARTICIPANTS = 10;
export const ROOM_CLEANUP_GRACE_MS = 30 * 60 * 1000;
export const HOST_DISCONNECT_GRACE_MS = 90 * 1000;
export const STALE_LOBBY_TIMEOUT_MS = 12 * 60 * 60 * 1000;
export const STALE_LIVE_TIMEOUT_MS = 6 * 60 * 60 * 1000;
