import { AppError } from '../../utils/AppError.js';

export const PLAYER_ROLES = new Set([
  'BATTER',
  'WICKETKEEPER',
  'ALL_ROUNDER',
  'FAST_BOWLER',
  'SPINNER',
]);

export const PLAYER_CATEGORIES = new Set([
  'MARQUEE',
  'BATTERS',
  'ALL_ROUNDERS',
  'WICKETKEEPERS',
  'FAST_BOWLERS',
  'SPINNERS',
]);

export function parsePagination(query, defaultLimit = 25, maxLimit = 100) {
  const page = Math.max(1, Number.parseInt(query?.page, 10) || 1);
  const rawLimit = Number.parseInt(query?.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function normalizeBasePriceRupees(rawValue) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    throw new AppError(400, 'Base price is required.', 'VALIDATION_ERROR');
  }
  const str = String(rawValue).trim();
  if (!/^\d+$/.test(str)) {
    throw new AppError(400, 'Base price must be a positive integer in rupees.', 'VALIDATION_ERROR');
  }
  const val = BigInt(str);
  if (val < 1000000n || val > 500000000n) {
    throw new AppError(
      400,
      'Base price must be between ₹10 L (1000000) and ₹50 Cr (500000000).',
      'VALIDATION_ERROR'
    );
  }
  return val;
}

export function validatePlayerPayload(body, { partial = false } = {}) {
  const data = {};

  if (!partial || body.fullName !== undefined) {
    const fullName = String(body.fullName ?? '').trim().replace(/\s+/g, ' ');
    if (fullName.length < 2 || fullName.length > 150) {
      throw new AppError(400, 'Player full name must be between 2 and 150 characters.', 'VALIDATION_ERROR');
    }
    data.fullName = fullName;
  }

  if (!partial || body.nationality !== undefined) {
    const nationality = String(body.nationality ?? '').trim();
    if (nationality.length < 2 || nationality.length > 80) {
      throw new AppError(400, 'Nationality must be between 2 and 80 characters.', 'VALIDATION_ERROR');
    }
    data.nationality = nationality;
  }

  if (!partial || body.dateOfBirth !== undefined) {
    const dobText = String(body.dateOfBirth ?? '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dobText)) {
      throw new AppError(400, 'Date of birth must be formatted as YYYY-MM-DD.', 'VALIDATION_ERROR');
    }
    const parsed = new Date(`${dobText}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError(400, 'Invalid date of birth.', 'VALIDATION_ERROR');
    }
    data.dateOfBirth = parsed;
  }

  if (!partial || body.primaryRole !== undefined) {
    const role = String(body.primaryRole ?? '').trim().toUpperCase();
    if (!PLAYER_ROLES.has(role)) {
      throw new AppError(400, `Invalid primaryRole: ${role}`, 'VALIDATION_ERROR');
    }
    data.primaryRole = role;
  }

  if (body.secondaryRole !== undefined) {
    if (body.secondaryRole === null || body.secondaryRole === '') {
      data.secondaryRole = null;
    } else {
      const sec = String(body.secondaryRole).trim().toUpperCase();
      if (!PLAYER_ROLES.has(sec)) {
        throw new AppError(400, `Invalid secondaryRole: ${sec}`, 'VALIDATION_ERROR');
      }
      data.secondaryRole = sec;
    }
  }

  if (body.battingStyle !== undefined) {
    const bat = body.battingStyle === null ? '' : String(body.battingStyle).trim().toUpperCase();
    data.battingStyle = bat ? bat.slice(0, 50) : null;
  }

  if (body.bowlingStyle !== undefined) {
    const bowl = body.bowlingStyle === null ? '' : String(body.bowlingStyle).trim().toUpperCase();
    data.bowlingStyle = bowl ? bowl.slice(0, 100) : null;
  }

  if (!partial || body.category !== undefined) {
    const category = String(body.category ?? '').trim().toUpperCase();
    if (!PLAYER_CATEGORIES.has(category)) {
      throw new AppError(400, `Invalid category: ${category}`, 'VALIDATION_ERROR');
    }
    data.category = category;
  }

  if (!partial || body.basePrice !== undefined) {
    data.basePrice = normalizeBasePriceRupees(body.basePrice);
  }

  for (const flag of ['emerging', 'uncapped', 'isActive', 'isFixed']) {
    if (body[flag] !== undefined) {
      if (typeof body[flag] === 'boolean') {
        data[flag] = body[flag];
      } else if (typeof body[flag] === 'string') {
        const lower = body[flag].trim().toLowerCase();
        if (lower === 'true' || lower === '1' || lower === 'yes') data[flag] = true;
        else if (lower === 'false' || lower === '0' || lower === 'no') data[flag] = false;
        else throw new AppError(400, `${flag} must be a boolean.`, 'VALIDATION_ERROR');
      } else {
        throw new AppError(400, `${flag} must be a boolean.`, 'VALIDATION_ERROR');
      }
    } else if (!partial) {
      data[flag] = flag === 'isActive';
    }
  }

  if (body.photographKey !== undefined) {
    const rawKey = body.photographKey === null ? '' : String(body.photographKey).trim();
    if (!rawKey) {
      data.photographKey = null;
    } else {
      const cleaned = rawKey.replace(/^\/+/, '');
      if (cleaned.includes('..') || cleaned.length > 300) {
        throw new AppError(400, 'Invalid photograph key.', 'VALIDATION_ERROR');
      }
      data.photographKey = cleaned;
    }
  }

  return data;
}

export function normalizePlayerName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function slugifyFilename(name) {
  return (
    String(name || 'player')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'player'
  );
}
