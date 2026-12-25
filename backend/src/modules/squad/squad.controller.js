import {
  beginAiEvaluation,
  getSquadState,
  leavePostAuctionRoom,
  lockPlayingXi,
} from './squad.service.js';
import { validateLockPlayingXiInput } from './squad.validation.js';

export async function getSquadStateController(req, res, next) {
  try {
    const state = await getSquadState(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Playing XI state loaded.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function lockPlayingXiController(req, res, next) {
  try {
    const validated = validateLockPlayingXiInput(req.body);
    const state = await lockPlayingXi(req.user.id, req.params.roomIdentifier, validated);
    res.status(200).json({
      success: true,
      message: 'Playing XI locked successfully.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function beginAiEvaluationController(req, res, next) {
  try {
    const state = await beginAiEvaluation(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'AI evaluation started.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function leavePostAuctionRoomController(req, res, next) {
  try {
    const result = await leavePostAuctionRoom(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: result.deleted
        ? 'All players left — completed auction data cleaned up.'
        : 'Returned to dashboard.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
