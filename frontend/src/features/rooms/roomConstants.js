export const ROOM_ROLES = {
  HOST: 'host',
  PARTICIPANT: 'participant',
};

export const TEAM_COLOURS = [
  { hex: '#1E90FF', name: 'Electric Blue', shortName: 'Blue', checkDark: true },
  { hex: '#FACC15', name: 'Solar Gold', shortName: 'Gold', checkDark: true },
  { hex: '#EF4444', name: 'Crimson Red', shortName: 'Red', checkDark: false },
  { hex: '#10B981', name: 'Emerald Green', shortName: 'Emerald', checkDark: true },
  { hex: '#A855F7', name: 'Royal Purple', shortName: 'Purple', checkDark: false },
  { hex: '#F97316', name: 'Vivid Orange', shortName: 'Orange', checkDark: true },
  { hex: '#EC4899', name: 'Hot Magenta', shortName: 'Magenta', checkDark: false },
  { hex: '#06B6D4', name: 'Bright Cyan', shortName: 'Cyan', checkDark: true },
  { hex: '#84CC16', name: 'Acid Lime', shortName: 'Lime', checkDark: true },
  { hex: '#E2E8F0', name: 'Titanium Silver', shortName: 'Silver', checkDark: true },
];

export const AUCTION_RULES = {
  initialPurseLabel: '₹120 Cr',
  squadRangeLabel: '15–20 Players',
  playingXILabel: 'Playing XI: 11',
  overseasCapLabel: 'Max 8 Squad / 4 XI',
  playerPoolLabel: '~400 Players',
  poolSplitLabel: '250 IND / 150 OS',
  bidTimerLabel: '15s Reset',
  capacityMin: 2,
  capacityMax: 10,
};

export const AUCTION_CATEGORIES = [
  'Marquee',
  'Batters',
  'All-Rounders',
  'Wicketkeepers',
  'Fast Bowlers',
  'Spinners',
];

export function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== 'string') return `rgba(56, 189, 248, ${alpha})`;
  const normalized = hex.replace('#', '').trim();
  if (normalized.length !== 6) return `rgba(56, 189, 248, ${alpha})`;
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return `rgba(56, 189, 248, ${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getTeamColourMeta(hex) {
  if (!hex) return null;
  const upper = hex.toUpperCase();
  return TEAM_COLOURS.find((colour) => colour.hex.toUpperCase() === upper) || null;
}

export function getFranchiseCardStyle(colourHex) {
  if (!colourHex) return undefined;
  return {
    borderColor: hexToRgba(colourHex, 0.30),
    borderLeftWidth: '3px',
    borderLeftColor: colourHex,
    backgroundColor: '#121B2E',
    backgroundImage: `radial-gradient(110% 90% at 0% 0%, ${hexToRgba(colourHex, 0.11)} 0%, transparent 58%)`,
  };
}

export function generateAbbreviation(name) {
  const words = (name || '')
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words.length >= 2) {
    return words
      .slice(0, 4)
      .map((word) => word[0])
      .join('')
      .toUpperCase();
  }
  return words[0].slice(0, 3).toUpperCase();
}

export function getInitials(name, fallback = '--') {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return fallback;
}

export function getReadinessStats(participants = []) {
  const active = participants.filter((p) => p.membershipStatus !== 'REMOVED' && p.membershipStatus !== 'LEFT');
  const ready = active.filter((p) => Boolean(p.franchise) && Boolean(p.isReady));
  const pendingSetup = active.filter((p) => !p.franchise || !p.isReady);
  const meetsMinimum = active.length >= AUCTION_RULES.capacityMin;
  const allReady = active.length > 0 && pendingSetup.length === 0;
  const canStart = meetsMinimum && allReady;

  return {
    totalActive: active.length,
    readyCount: ready.length,
    pendingSetup,
    meetsMinimum,
    allReady,
    canStart,
    progressPercent: active.length > 0 ? Math.round((ready.length / active.length) * 100) : 0,
  };
}

export function getStartGateReason(stats) {
  if (!stats.meetsMinimum) {
    return `At least ${AUCTION_RULES.capacityMin} franchises are required to start the auction.`;
  }
  if (stats.pendingSetup.length === 1) {
    const waitingOn = stats.pendingSetup[0];
    return waitingOn.franchise
      ? `Waiting for @${waitingOn.username} to mark Ready.`
      : `Waiting for @${waitingOn.username} to finish franchise setup & mark Ready.`;
  }
  if (stats.pendingSetup.length > 1) {
    return `Waiting for ${stats.pendingSetup.length} participants to finish setup & mark Ready.`;
  }
  return 'All admitted franchises are locked in and ready to begin.';
}

/**
 * Resolves the active lobby role from authenticated room data.
 * Hiding UI controls is only for UX; backend endpoints must enforce authorization.
 */
export function resolveLobbyRole({ room, currentUserId, staticRoleOverride }) {
  if (staticRoleOverride === ROOM_ROLES.HOST || staticRoleOverride === ROOM_ROLES.PARTICIPANT) {
    return staticRoleOverride;
  }
  if (room?.hostUserId && currentUserId && room.hostUserId === currentUserId) {
    return ROOM_ROLES.HOST;
  }
  return ROOM_ROLES.PARTICIPANT;
}

export function getClaimedColoursMap(participants = [], excludeUserId = null) {
  const claimed = new Map();
  participants.forEach((participant) => {
    const hex = participant?.franchise?.teamColour;
    if (!hex || participant.userId === excludeUserId) return;
    claimed.set(hex.toUpperCase(), {
      abbreviation: participant.franchise.abbreviation,
      teamName: participant.franchise.teamName,
      username: participant.username,
    });
  });
  return claimed;
}
