import { AppError } from '../../utils/AppError.js';
import { ALLOWED_COLOUR_HEX_SET } from './rooms.constants.js';

const ABBR_REGEX = /^[A-Z0-9]{2,4}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ensureBodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a valid JSON object.', 'VALIDATION_ERROR');
  }
}

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function normalizeRoomIdentifier(rawValue) {
  if (typeof rawValue !== 'string') return '';
  return rawValue.trim().replace(/^#/, '');
}

export function validateUuidParam(value, label = 'ID') {
  if (!isUuid(value)) {
    throw new AppError(400, `Invalid ${label} format.`, 'VALIDATION_ERROR');
  }
  return value.trim();
}

export function validateCreateRoomInput(body) {
  ensureBodyObject(body);

  const details = [];

  const roomName = typeof body.roomName === 'string' ? body.roomName.trim() : '';
  const franchiseName = typeof body.franchiseName === 'string'
    ? body.franchiseName.trim()
    : typeof body.teamName === 'string'
      ? body.teamName.trim()
      : '';
  const abbreviation = typeof body.abbreviation === 'string'
    ? body.abbreviation.trim().toUpperCase()
    : '';
  const teamColour = typeof body.teamColour === 'string'
    ? body.teamColour.trim().toUpperCase()
    : '';

  if (!roomName) {
    details.push({ field: 'roomName', message: 'Please enter a room name.' });
  } else if (roomName.length < 2 || roomName.length > 60) {
    details.push({ field: 'roomName', message: 'Room name must be between 2 and 60 characters.' });
  }

  if (!franchiseName) {
    details.push({ field: 'franchiseName', message: 'Please enter your franchise name.' });
  } else if (franchiseName.length < 2 || franchiseName.length > 40) {
    details.push({
      field: 'franchiseName',
      message: 'Franchise name must be between 2 and 40 characters.',
    });
  }

  if (!abbreviation) {
    details.push({ field: 'abbreviation', message: 'Please enter a team abbreviation.' });
  } else if (!ABBR_REGEX.test(abbreviation)) {
    details.push({
      field: 'abbreviation',
      message: 'Abbreviation must be 2 to 4 uppercase letters or numbers.',
    });
  }

  if (!teamColour) {
    details.push({ field: 'teamColour', message: 'Please select a team colour.' });
  } else if (!ALLOWED_COLOUR_HEX_SET.has(teamColour)) {
    details.push({
      field: 'teamColour',
      message: 'Selected team colour is not in the allowed palette.',
    });
  }

  if (details.length > 0) {
    throw new AppError(400, details[0].message, 'VALIDATION_ERROR', details);
  }

  return {
    roomName,
    franchiseName,
    abbreviation,
    teamColour,
  };
}

export function validateJoinRequestInput(body) {
  ensureBodyObject(body);
  const rawCode = typeof body.roomCode === 'string' ? body.roomCode : '';
  const roomCode = normalizeRoomIdentifier(rawCode).toUpperCase();

  if (!roomCode || roomCode.length < 3 || roomCode.length > 12) {
    throw new AppError(
      400,
      'Please enter a valid room code (e.g. AX-718).',
      'VALIDATION_ERROR',
      [{ field: 'roomCode', message: 'Please enter a valid room code (e.g. AX-718).' }]
    );
  }

  return { roomCode };
}

export function validateFranchiseInput(body) {
  ensureBodyObject(body);

  const details = [];
  const teamName = typeof body.teamName === 'string'
    ? body.teamName.trim()
    : typeof body.franchiseName === 'string'
      ? body.franchiseName.trim()
      : '';
  const abbreviation = typeof body.abbreviation === 'string'
    ? body.abbreviation.trim().toUpperCase()
    : '';
  const teamColour = typeof body.teamColour === 'string'
    ? body.teamColour.trim().toUpperCase()
    : '';
  const ready = typeof body.ready === 'boolean' ? body.ready : true;

  if (!teamName) {
    details.push({ field: 'teamName', message: 'Please enter your franchise name.' });
  } else if (teamName.length < 2 || teamName.length > 40) {
    details.push({
      field: 'teamName',
      message: 'Franchise name must be between 2 and 40 characters.',
    });
  }

  if (!abbreviation) {
    details.push({ field: 'abbreviation', message: 'Please enter a team abbreviation.' });
  } else if (!ABBR_REGEX.test(abbreviation)) {
    details.push({
      field: 'abbreviation',
      message: 'Abbreviation must be 2 to 4 uppercase letters or numbers.',
    });
  }

  if (!teamColour) {
    details.push({ field: 'teamColour', message: 'Please select a team colour.' });
  } else if (!ALLOWED_COLOUR_HEX_SET.has(teamColour)) {
    details.push({
      field: 'teamColour',
      message: 'Selected team colour is not in the allowed palette.',
    });
  }

  if (details.length > 0) {
    throw new AppError(400, details[0].message, 'VALIDATION_ERROR', details);
  }

  return { teamName, abbreviation, teamColour, ready };
}

export function validateReadyInput(body) {
  ensureBodyObject(body);
  if (typeof body.ready !== 'boolean') {
    throw new AppError(400, 'Ready status must be true or false.', 'VALIDATION_ERROR', [
      { field: 'ready', message: 'Ready status must be true or false.' },
    ]);
  }
  return { ready: body.ready };
}
