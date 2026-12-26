import { AppError } from '../../utils/AppError.js';
import { isUuid } from '../rooms/rooms.validation.js';

export function validateLockPlayingXiInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a valid JSON object.', 'VALIDATION_ERROR');
  }

  const rawSlots = body.slots;
  if (!Array.isArray(rawSlots) || rawSlots.length !== 11) {
    throw new AppError(
      400,
      'Playing XI must contain exactly 11 players in slot order.',
      'INVALID_XI_COUNT'
    );
  }

  const seen = new Set();
  const slots = rawSlots.map((id, idx) => {
    if (!isUuid(id)) {
      throw new AppError(
        400,
        `Invalid player ID in slot ${idx + 1}.`,
        'VALIDATION_ERROR'
      );
    }
    const clean = id.trim();
    if (seen.has(clean)) {
      throw new AppError(
        400,
        'Duplicate players are not allowed in the Playing XI.',
        'DUPLICATE_PLAYER'
      );
    }
    seen.add(clean);
    return clean;
  });

  const captainId = typeof body.captainSquadPlayerId === 'string' ? body.captainSquadPlayerId.trim() : '';
  const viceCaptainId = typeof body.viceCaptainSquadPlayerId === 'string' ? body.viceCaptainSquadPlayerId.trim() : '';
  const wicketkeeperId = typeof body.wicketkeeperSquadPlayerId === 'string' ? body.wicketkeeperSquadPlayerId.trim() : '';

  if (!isUuid(captainId) || !seen.has(captainId)) {
    throw new AppError(400, 'Please assign a Captain from your 11 selected players.', 'CAPTAIN_REQUIRED');
  }
  if (!isUuid(viceCaptainId) || !seen.has(viceCaptainId)) {
    throw new AppError(400, 'Please assign a Vice-Captain from your 11 selected players.', 'VICE_CAPTAIN_REQUIRED');
  }
  if (captainId === viceCaptainId) {
    throw new AppError(400, 'Captain and Vice-Captain must be different players.', 'SAME_C_AND_VC');
  }
  if (!isUuid(wicketkeeperId) || !seen.has(wicketkeeperId)) {
    throw new AppError(400, 'Please assign a Wicketkeeper from your 11 selected players.', 'WK_REQUIRED');
  }

  return {
    slots,
    captainSquadPlayerId: captainId,
    viceCaptainSquadPlayerId: viceCaptainId,
    wicketkeeperSquadPlayerId: wicketkeeperId,
  };
}

export function validateSaveDraftInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a valid JSON object.', 'VALIDATION_ERROR');
  }
  const rawSlots = Array.isArray(body.slots) ? body.slots.slice(0, 11) : [];
  const slots = rawSlots.map((id) => (typeof id === 'string' && isUuid(id) ? id.trim() : null));
  const sanitizeId = (val) => (typeof val === 'string' && isUuid(val) ? val.trim() : null);
  return {
    slots,
    captainSquadPlayerId: sanitizeId(body.captainSquadPlayerId),
    viceCaptainSquadPlayerId: sanitizeId(body.viceCaptainSquadPlayerId),
    wicketkeeperSquadPlayerId: sanitizeId(body.wicketkeeperSquadPlayerId),
  };
}
