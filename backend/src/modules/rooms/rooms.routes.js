import { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import {
  acceptJoinRequestController,
  cancelJoinRequestController,
  closeRoomController,
  createJoinRequestController,
  createRoomController,
  deleteRoomController,
  getCurrentRoomController,
  getMyPendingJoinRequestController,
  getRoomController,
  leaveRoomController,
  rejectJoinRequestController,
  removeParticipantController,
  saveFranchiseController,
  setReadyController,
  startAuctionController,
  transferHostController,
} from './rooms.controller.js';

const router = Router();

const createRoomLimiter = createRateLimiter({
  name: 'rooms-create',
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many room creation attempts. Please try again shortly.',
});

const joinRequestLimiter = createRateLimiter({
  name: 'rooms-join-request',
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many join requests. Please try again shortly.',
});

router.use(authenticate);

router.post('/', createRoomLimiter, createRoomController);
router.get('/current', getCurrentRoomController);

// Join requests (code-based, host-approved)
router.post('/join-requests', joinRequestLimiter, createJoinRequestController);
router.get('/join-requests/mine', getMyPendingJoinRequestController);
router.delete('/join-requests/:requestId', cancelJoinRequestController);

router.get('/:roomIdentifier', getRoomController);
router.patch('/:roomIdentifier/join-requests/:requestId/accept', acceptJoinRequestController);
router.patch('/:roomIdentifier/join-requests/:requestId/reject', rejectJoinRequestController);
router.delete('/:roomIdentifier/participants/:participantUserId', removeParticipantController);
router.post('/:roomIdentifier/leave', leaveRoomController);
router.put('/:roomIdentifier/franchise', saveFranchiseController);
router.patch('/:roomIdentifier/ready', setReadyController);
router.post('/:roomIdentifier/close', closeRoomController);
router.delete('/:roomIdentifier', deleteRoomController);
router.post('/:roomIdentifier/start', startAuctionController);
router.post('/:roomIdentifier/transfer-host', transferHostController);

export default router;
