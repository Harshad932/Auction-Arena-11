import { AppError } from '../../utils/AppError.js';
import { validateUuidParam } from '../rooms/rooms.validation.js';
import {
  castCloseVote,
  castHostTransferVote,
  confirmHostHere,
  getAuctionState,
  getMySquad,
  initiateCloseVote,
  initiateHostTransferVote,
  pauseAuction,
  placeBid,
  removeLiveParticipant,
  resumeAuction,
  skipCategory,
  toggleSkipVote,
  withdrawFromLot,
} from './auction.service.js';
import { validateSquadQuery } from './auction.validation.js';

export async function getAuctionStateController(req, res, next) {
  try {
    const state = await getAuctionState(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Live auction state loaded.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function placeBidController(req, res, next) {
  try {
    const state = await placeBid(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Bid placed successfully.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function withdrawFromLotController(req, res, next) {
  try {
    const state = await withdrawFromLot(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Withdrawn from this player.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleSkipVoteController(req, res, next) {
  try {
    const state = await toggleSkipVote(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Category skip status updated.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMySquadController(req, res, next) {
  try {
    const query = validateSquadQuery(req.query);
    const result = await getMySquad(req.user.id, req.params.roomIdentifier, query);
    res.status(200).json({
      success: true,
      message: 'Squad loaded.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function pauseAuctionController(req, res, next) {
  try {
    const state = await pauseAuction(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Auction paused.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function resumeAuctionController(req, res, next) {
  try {
    const state = await resumeAuction(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Auction resumed.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function skipCategoryController(req, res, next) {
  try {
    const state = await skipCategory(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Category skipped.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function removeLiveParticipantController(req, res, next) {
  try {
    const targetUserId = validateUuidParam(req.params.participantUserId, 'participant user ID');
    const state = await removeLiveParticipant(req.user.id, req.params.roomIdentifier, targetUserId);
    res.status(200).json({
      success: true,
      message: state?.soloClosed
        ? 'Only one player remained — room closed.'
        : 'Participant removed from the auction.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function initiateCloseVoteController(req, res, next) {
  try {
    const state = await initiateCloseVote(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: state?.closed ? 'Room closed by vote.' : 'Close-room vote started (30s).',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function castCloseVoteController(req, res, next) {
  try {
    if (typeof req.body?.approve !== 'boolean') {
      throw new AppError(400, 'Vote value "approve" must be a boolean (true or false).', 'VALIDATION_ERROR');
    }
    const approve = req.body.approve;
    const state = await castCloseVote(req.user.id, req.params.roomIdentifier, approve);
    res.status(200).json({
      success: true,
      message: state?.closed ? 'Majority reached — room closed.' : 'Vote recorded.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function initiateHostTransferVoteController(req, res, next) {
  try {
    const state = await initiateHostTransferVote(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Host transfer vote started (30s).',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function castHostTransferVoteController(req, res, next) {
  try {
    if (typeof req.body?.approve !== 'boolean') {
      throw new AppError(400, 'Vote value "approve" must be a boolean (true or false).', 'VALIDATION_ERROR');
    }
    const approve = req.body.approve;
    const state = await castHostTransferVote(req.user.id, req.params.roomIdentifier, approve);
    res.status(200).json({
      success: true,
      message: 'Host transfer vote recorded.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}

export async function confirmHostHereController(req, res, next) {
  try {
    const state = await confirmHostHere(req.user.id, req.params.roomIdentifier);
    res.status(200).json({
      success: true,
      message: 'Host confirmed presence — transfer vote cancelled.',
      data: state,
    });
  } catch (err) {
    next(err);
  }
}
