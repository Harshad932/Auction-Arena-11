import { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import {
  castCloseVoteController,
  castHostTransferVoteController,
  confirmHostHereController,
  getAuctionStateController,
  getMySquadController,
  initiateCloseVoteController,
  initiateHostTransferVoteController,
  pauseAuctionController,
  placeBidController,
  removeLiveParticipantController,
  resumeAuctionController,
  skipCategoryController,
  toggleSkipVoteController,
  withdrawFromLotController,
} from './auction.controller.js';

const router = Router();

const bidLimiter = createRateLimiter({
  name: 'auction-bid',
  windowMs: 10 * 1000,
  maxRequests: 60,
  message: 'Bidding too fast. Please wait a moment.',
});

router.use(authenticate);

router.get('/:roomIdentifier/state', getAuctionStateController);
router.post('/:roomIdentifier/bid', bidLimiter, placeBidController);
router.post('/:roomIdentifier/withdraw', withdrawFromLotController);
router.post('/:roomIdentifier/skip-vote', toggleSkipVoteController);
router.get('/:roomIdentifier/squad', getMySquadController);

// Majority close-room vote (active owners during LIVE/PAUSED)
router.post('/:roomIdentifier/close-vote', initiateCloseVoteController);
router.post('/:roomIdentifier/close-vote/respond', castCloseVoteController);

// Majority AFK host-transfer vote (active owners during LIVE/PAUSED, 30s, 2m cooldown)
router.post('/:roomIdentifier/host-transfer-vote', initiateHostTransferVoteController);
router.post('/:roomIdentifier/host-transfer-vote/respond', castHostTransferVoteController);
router.post('/:roomIdentifier/host-transfer-vote/im-here', confirmHostHereController);

// Host-only controls (strictly enforced in service layer)
router.post('/:roomIdentifier/pause', pauseAuctionController);
router.post('/:roomIdentifier/resume', resumeAuctionController);
router.post('/:roomIdentifier/skip-category', skipCategoryController);
router.delete('/:roomIdentifier/participants/:participantUserId', removeLiveParticipantController);

export default router;
