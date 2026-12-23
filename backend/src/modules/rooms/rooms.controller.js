import {
  acceptJoinRequest,
  closeRoom,
  createRoom,
  getCurrentActiveRoom,
  getRoomByIdentifier,
  rejectJoinRequest,
  removeParticipant,
  startAuction,
} from './rooms.service.js';
import {
  validateCreateRoomInput,
  validateUuidParam,
} from './rooms.validation.js';

export async function createRoomController(req, res, next) {
  try {
    const validatedData = validateCreateRoomInput(req.body);
    const room = await createRoom(req.user.id, validatedData);

    return res.status(201).json({
      success: true,
      message: 'Room created successfully.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCurrentRoomController(req, res, next) {
  try {
    const room = await getCurrentActiveRoom(req.user.id);

    return res.status(200).json({
      success: true,
      message: room ? 'Active room fetched successfully.' : 'No active room found.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getRoomController(req, res, next) {
  try {
    const room = await getRoomByIdentifier(req.user.id, req.params.roomIdentifier);

    return res.status(200).json({
      success: true,
      message: 'Room fetched successfully.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function acceptJoinRequestController(req, res, next) {
  try {
    const requestId = validateUuidParam(req.params.requestId, 'request ID');
    const room = await acceptJoinRequest(req.user.id, req.params.roomIdentifier, requestId);

    return res.status(200).json({
      success: true,
      message: 'Join request accepted.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function rejectJoinRequestController(req, res, next) {
  try {
    const requestId = validateUuidParam(req.params.requestId, 'request ID');
    const room = await rejectJoinRequest(req.user.id, req.params.roomIdentifier, requestId);

    return res.status(200).json({
      success: true,
      message: 'Join request rejected.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function removeParticipantController(req, res, next) {
  try {
    const participantUserId = validateUuidParam(req.params.participantUserId, 'participant user ID');
    const room = await removeParticipant(
      req.user.id,
      req.params.roomIdentifier,
      participantUserId
    );

    return res.status(200).json({
      success: true,
      message: 'Participant removed from room.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function closeRoomController(req, res, next) {
  try {
    const room = await closeRoom(req.user.id, req.params.roomIdentifier);

    return res.status(200).json({
      success: true,
      message: 'Room closed successfully.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function startAuctionController(req, res, next) {
  try {
    const room = await startAuction(req.user.id, req.params.roomIdentifier);

    return res.status(200).json({
      success: true,
      message: 'Auction started.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}
