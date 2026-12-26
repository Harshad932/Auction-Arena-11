import {
  acceptJoinRequest,
  cancelJoinRequest,
  closeRoom,
  createJoinRequest,
  createRoom,
  deleteAuctionRoom,
  getCurrentActiveRoom,
  getMyPendingJoinRequest,
  getRoomByIdentifier,
  leaveRoom,
  rejectJoinRequest,
  removeParticipant,
  saveParticipantFranchise,
  setParticipantReady,
  startAuction,
  transferHost,
} from './rooms.service.js';
import {
  validateCreateRoomInput,
  validateFranchiseInput,
  validateJoinRequestInput,
  validateReadyInput,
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

export async function createJoinRequestController(req, res, next) {
  try {
    const validatedData = validateJoinRequestInput(req.body);
    const request = await createJoinRequest(req.user.id, validatedData);

    return res.status(201).json({
      success: true,
      message: `Join request sent for #${request.roomCode}. Waiting for host approval.`,
      data: { request },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyPendingJoinRequestController(req, res, next) {
  try {
    const request = await getMyPendingJoinRequest(req.user.id);

    return res.status(200).json({
      success: true,
      message: request ? 'Pending join request fetched.' : 'No pending join request.',
      data: { request },
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelJoinRequestController(req, res, next) {
  try {
    const requestId = validateUuidParam(req.params.requestId, 'request ID');
    const result = await cancelJoinRequest(req.user.id, requestId);

    return res.status(200).json({
      success: true,
      message: 'Join request cancelled.',
      data: { request: result },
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

export async function leaveRoomController(req, res, next) {
  try {
    const result = await leaveRoom(req.user.id, req.params.roomIdentifier);

    return res.status(200).json({
      success: true,
      message: 'You have left the room.',
      data: { room: result },
    });
  } catch (err) {
    return next(err);
  }
}

export async function saveFranchiseController(req, res, next) {
  try {
    const validatedData = validateFranchiseInput(req.body);
    const room = await saveParticipantFranchise(
      req.user.id,
      req.params.roomIdentifier,
      validatedData
    );

    return res.status(200).json({
      success: true,
      message: validatedData.ready ? 'Franchise locked and marked ready.' : 'Franchise saved.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function setReadyController(req, res, next) {
  try {
    const validatedData = validateReadyInput(req.body);
    const room = await setParticipantReady(
      req.user.id,
      req.params.roomIdentifier,
      validatedData
    );

    return res.status(200).json({
      success: true,
      message: validatedData.ready ? 'Marked ready.' : 'Marked not ready.',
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

export async function deleteRoomController(req, res, next) {
  try {
    const room = await deleteAuctionRoom(req.user.id, req.params.roomIdentifier);

    return res.status(200).json({
      success: true,
      message: 'Auction deleted and all participants removed.',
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
      message: 'Auction starting in 3 seconds.',
      data: { room },
    });
  } catch (err) {
    return next(err);
  }
}

export async function transferHostController(req, res, next) {
  try {
    const targetUserId = validateUuidParam(req.body?.targetUserId, 'target user ID');
    const result = await transferHost(req.user.id, req.params.roomIdentifier, targetUserId);

    return res.status(200).json({
      success: true,
      message: `Host transferred to @${result.newHost.username}.`,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
