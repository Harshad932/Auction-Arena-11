import crypto from 'node:crypto';

export const CATEGORY_ORDER = [
  'MARQUEE',
  'BATTERS',
  'ALL_ROUNDERS',
  'WICKETKEEPERS',
  'FAST_BOWLERS',
  'SPINNERS',
];

export const CATEGORY_LABELS = {
  MARQUEE: 'Marquee',
  BATTERS: 'Batters',
  ALL_ROUNDERS: 'All-rounders',
  WICKETKEEPERS: 'Wicketkeepers',
  FAST_BOWLERS: 'Fast Bowlers',
  SPINNERS: 'Spinners',
};

export const ROLE_LABELS = {
  BATTER: 'Batter',
  WICKETKEEPER: 'Wicketkeeper',
  ALL_ROUNDER: 'All-rounder',
  FAST_BOWLER: 'Fast Bowler',
  SPINNER: 'Spinner',
};

export const BATTING_STYLE_LABELS = {
  RIGHT_HAND: 'Right-hand bat',
  LEFT_HAND: 'Left-hand bat',
};

export const BOWLING_STYLE_LABELS = {
  RIGHT_ARM_FAST: 'Right-arm fast',
  LEFT_ARM_FAST: 'Left-arm fast',
  RIGHT_ARM_FAST_MEDIUM: 'Right-arm fast-medium',
  LEFT_ARM_FAST_MEDIUM: 'Left-arm fast-medium',
  RIGHT_ARM_MEDIUM_FAST: 'Right-arm medium-fast',
  LEFT_ARM_MEDIUM_FAST: 'Left-arm medium-fast',
  RIGHT_ARM_MEDIUM: 'Right-arm medium',
  LEFT_ARM_MEDIUM: 'Left-arm medium',
  RIGHT_ARM_OFFBREAK: 'Right-arm off break',
  LEFT_ARM_OFFBREAK: 'Left-arm off break',
  RIGHT_ARM_LEG_BREAK: 'Right-arm leg break',
  LEFT_ARM_WRIST_SPIN: 'Left-arm wrist spin',
  SLOW_LEFT_ARM_ORTHODOX: 'Slow left-arm orthodox',
};

export const START_COUNTDOWN_MS = 3000;
export const CATEGORY_POOL_PREVIEW_MS = 5000;
export const FIRST_INTRO_DURATION_MS = 4500;
export const INTRO_DURATION_MS = 2800;
export const BIDDING_DURATION_MS = 15000;
export const HAMMER_DURATION_MS = 3200;
export const REVEAL_DURATION_MS = 4100;
export const PLAYING_XI_DEADLINE_MS = 10 * 60 * 1000;
export { HOST_DISCONNECT_GRACE_MS, ROOM_CLEANUP_GRACE_MS } from '../rooms/rooms.constants.js';
export const CLOSE_VOTE_DURATION_MS = 30 * 1000;
export const HOST_VOTE_DURATION_MS = 30 * 1000;
export const HOST_VOTE_COOLDOWN_MS = 2 * 60 * 1000;

export const MAX_SQUAD_SIZE = 20;
export const MAX_OVERSEAS = 8;
export const MIN_SQUAD_FOR_RESERVE = 15;
export const MIN_PLAYER_RESERVE_RUPEES = 3000000n; // ₹0.30 Cr
export const RUPEES_PER_CRORE = 10000000n; // 1e7 rupees = ₹1.00 Cr

export const AUCTION_POOL_EXTRA_PLAYERS = 40;
export const AUCTION_POOL_INDIAN_SHARE = 0.6;

/**
 * Balanced role weights (sum = 100) for sizing the auction pool:
 *   Pool size = (MAX_SQUAD_SIZE × teamCount) + AUCTION_POOL_EXTRA_PLAYERS (capped by DB supply)
 *   High share: BATTER (26%), FAST_BOWLER (26%), ALL_ROUNDER (22%)
 *   Low share:  WICKETKEEPER (13%), SPINNER (13%)
 *   IND / OS split targets 60% / 40% (matching 12 IND / 8 OS max squad caps).
 */
export const AUCTION_POOL_ROLE_WEIGHTS = {
  BATTER: 26,
  FAST_BOWLER: 26,
  ALL_ROUNDER: 22,
  WICKETKEEPER: 13,
  SPINNER: 13,
};

function allocateLargestRemainder(total, weightsObj) {
  const entries = Object.entries(weightsObj);
  const sumW = entries.reduce((sum, [, w]) => sum + w, 0);
  if (total <= 0 || sumW <= 0) {
    return Object.fromEntries(entries.map(([k]) => [k, 0]));
  }
  const raw = entries.map(([k, w]) => {
    const exact = (total * w) / sumW;
    return { k, base: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let leftover = total - raw.reduce((sum, item) => sum + item.base, 0);
  raw.sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < raw.length && leftover > 0; i += 1, leftover -= 1) {
    raw[i].base += 1;
  }
  return Object.fromEntries(raw.map((item) => [item.k, item.base]));
}

export function computeAuctionPoolTargets(allPlayers, teamCount) {
  const teams = Number(teamCount);
  const roles = Object.keys(AUCTION_POOL_ROLE_WEIGHTS);
  const availability = {};
  for (const role of roles) {
    const rolePlayers = allPlayers.filter((p) => p.primaryRole === role);
    availability[role] = {
      indian: rolePlayers.filter((p) => isIndianNationality(p.nationality)).length,
      overseas: rolePlayers.filter((p) => !isIndianNationality(p.nationality)).length,
    };
  }

  const totalAvailable = roles.reduce(
    (sum, role) => sum + availability[role].indian + availability[role].overseas,
    0
  );
  const desiredTotal = MAX_SQUAD_SIZE * teams + AUCTION_POOL_EXTRA_PLAYERS;
  const targetTotal = Math.min(totalAvailable, desiredTotal);

  const roleTargets = allocateLargestRemainder(targetTotal, AUCTION_POOL_ROLE_WEIGHTS);
  const roleCaps = Object.fromEntries(
    roles.map((role) => [role, availability[role].indian + availability[role].overseas])
  );

  let overflow = 0;
  for (const role of roles) {
    if (roleTargets[role] > roleCaps[role]) {
      overflow += roleTargets[role] - roleCaps[role];
      roleTargets[role] = roleCaps[role];
    }
  }

  while (overflow > 0) {
    const uncapped = roles.filter((role) => roleTargets[role] < roleCaps[role]);
    if (uncapped.length === 0) break;
    const subWeights = Object.fromEntries(uncapped.map((role) => [role, AUCTION_POOL_ROLE_WEIGHTS[role]]));
    const additions = allocateLargestRemainder(overflow, subWeights);
    let added = 0;
    for (const role of uncapped) {
      const canAdd = Math.min(additions[role] || 0, roleCaps[role] - roleTargets[role]);
      roleTargets[role] += canAdd;
      added += canAdd;
    }
    if (added === 0) break;
    overflow -= added;
  }

  const buckets = {};
  for (const role of roles) {
    const roleTotal = roleTargets[role];
    let indian = Math.round(roleTotal * AUCTION_POOL_INDIAN_SHARE);
    let overseas = roleTotal - indian;
    if (indian > availability[role].indian) {
      overseas += indian - availability[role].indian;
      indian = availability[role].indian;
    }
    if (overseas > availability[role].overseas) {
      indian = Math.min(availability[role].indian, indian + (overseas - availability[role].overseas));
      overseas = availability[role].overseas;
    }
    buckets[role] = { indian, overseas };
  }

  return {
    teams,
    desiredTotal,
    targetTotal,
    totalAvailable,
    buckets,
  };
}

function pickBalancedBucket(players, target) {
  if (target <= 0 || players.length === 0) return [];
  const marquee = shuffleCrypto(players.filter((p) => p.category === 'MARQUEE'));
  const fixed = shuffleCrypto(players.filter((p) => p.category !== 'MARQUEE' && Boolean(p.isFixed)));
  const others = shuffleCrypto(players.filter((p) => p.category !== 'MARQUEE' && !p.isFixed));

  const pickedMarquee = marquee.slice(0, target);
  const remainingAfterMarquee = Math.max(0, target - pickedMarquee.length);
  const pickedFixed = fixed.slice(0, remainingAfterMarquee);
  const remainingAfterFixed = Math.max(0, remainingAfterMarquee - pickedFixed.length);
  const pickedOthers = others.slice(0, remainingAfterFixed);

  return [...pickedMarquee, ...pickedFixed, ...pickedOthers];
}

/**
 * Selects a role- and nationality-balanced auction pool sized to:
 *   MAX_SQUAD_SIZE × teamCount + AUCTION_POOL_EXTRA_PLAYERS (capped by DB supply).
 *
 * Inside each (primaryRole, Indian/Overseas) bucket, priority order is:
 *   1. MARQUEE players (randomly sampled if MARQUEE alone exceeds target)
 *   2. Non-MARQUEE players marked `isFixed = true` (randomly sampled if needed)
 *   3. Remaining unfixed players to fill any leftover slots
 */
export function selectBalancedAuctionPool(allPlayers, teamCount) {
  const teams = Number(teamCount);
  if (!Number.isInteger(teams) || teams < 1) {
    return [...allPlayers];
  }

  const { buckets } = computeAuctionPoolTargets(allPlayers, teams);
  const selected = [];
  for (const [role, quota] of Object.entries(buckets)) {
    const rolePlayers = allPlayers.filter((p) => p.primaryRole === role);
    const indianPlayers = rolePlayers.filter((p) => isIndianNationality(p.nationality));
    const overseasPlayers = rolePlayers.filter((p) => !isIndianNationality(p.nationality));

    selected.push(
      ...pickBalancedBucket(indianPlayers, quota.indian),
      ...pickBalancedBucket(overseasPlayers, quota.overseas)
    );
  }

  const seenIds = new Set();
  return selected.filter((player) => {
    if (seenIds.has(player.id)) return false;
    seenIds.add(player.id);
    return true;
  });
}

/**
 * Exact bid increment rule in integer rupees (uses strict `<` so every tier
 * lands cleanly on ₹1.00, ₹2.00, ₹5.00, and ₹10.00 Cr without drifting):
 *   <  ₹1.00 Cr -> +₹0.05 Cr (5L)   e.g. 0.30 → 0.35 → ... → 0.95 → 1.00
 *   <  ₹2.00 Cr -> +₹0.10 Cr (10L)  e.g. 1.00 → 1.10 → ... → 1.90 → 2.00
 *   <  ₹5.00 Cr -> +₹0.20 Cr (20L)  e.g. 2.00 → 2.20 → ... → 4.80 → 5.00
 *   <  ₹10.00 Cr -> +₹0.25 Cr (25L) e.g. 5.00 → 5.25 → ... → 9.75 → 10.00
 *   >= ₹10.00 Cr -> +₹0.50 Cr (50L) e.g. 10.00 → 10.50 → 11.00 → 11.50
 */
export function getBidIncrementRupees(currentAmountBigInt) {
  const amount = BigInt(currentAmountBigInt);
  if (amount < 10000000n) return 500000n;
  if (amount < 20000000n) return 1000000n;
  if (amount < 50000000n) return 2000000n;
  if (amount < 100000000n) return 2500000n;
  return 5000000n;
}

export function rupeesToCrores(rupeesBigInt) {
  if (rupeesBigInt === null || rupeesBigInt === undefined) return 0;
  return Number(BigInt(rupeesBigInt)) / Number(RUPEES_PER_CRORE);
}

export function formatCrores(rupeesBigInt) {
  return `₹${rupeesToCrores(rupeesBigInt).toFixed(2)}`;
}

/**
 * Strict rule requested by user:
 * If nationality is India / Indian -> player is Indian; else Overseas.
 */
export function isIndianNationality(nationality) {
  const normalized = String(nationality || '').trim().toLowerCase();
  return normalized === 'india' || normalized === 'indian';
}

export function getPlayerType(nationality) {
  return isIndianNationality(nationality) ? 'Indian' : 'Overseas';
}

const FLAG_CODES = {
  india: 'IN',
  indian: 'IN',
  australia: 'AU',
  england: 'GB-ENG',
  'south africa': 'ZA',
  'new zealand': 'NZ',
  afghanistan: 'AF',
  'west indies': 'WI',
  'sri lanka': 'LK',
  pakistan: 'PK',
  bangladesh: 'BD',
  ireland: 'IE',
  zimbabwe: 'ZW',
  netherlands: 'NL',
  scotland: 'GB-SCT',
  usa: 'US',
  'united states': 'US',
  nepal: 'NP',
  uae: 'AE',
  namibia: 'NA',
};

export function getCountryFlagCode(nationality) {
  const normalized = String(nationality || '').trim().toLowerCase();
  return FLAG_CODES[normalized] || 'INTL';
}

export function calculateAge(dateOfBirth, referenceDate = new Date()) {
  if (!dateOfBirth) return null;
  const dob = dateOfBirth instanceof Date ? dateOfBirth : new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;

  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return Math.max(age, 0);
}

export function formatEnumLabel(value, lookup) {
  if (!value) return null;
  if (lookup[value]) return lookup[value];
  return String(value)
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function splitPlayerName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Player', lastName: '', initials: 'PL' };
  if (parts.length === 1) {
    return {
      firstName: parts[0],
      lastName: '',
      initials: parts[0].slice(0, 2).toUpperCase(),
    };
  }
  const firstName = parts[0];
  const lastName = parts.slice(1).join(' ');
  const initials = `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return { firstName, lastName, initials };
}

export function shuffleCrypto(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getPlayerStatusLabel(player) {
  if (player.uncapped) return 'Uncapped';
  if (player.emerging) return 'Emerging';
  return 'Capped';
}
