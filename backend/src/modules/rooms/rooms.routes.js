import { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import {
  acceptJoinRequestController,
  closeRoomController,
  createRoomController,
  getCurrentRoomController,
  getRoomController,
  rejectJoinRequestController,
  removeParticipantController,
  startAuctionController,
} from './rooms.controller.js';

const router = Router();

const createRoomLimiter = createRateLimiter({
  name: 'rooms-create',
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many room creation attempts. Please try again shortly.',
});

router.use(authenticate);

router.post('/', createRoomLimiter, createRoomController);
router.get('/current', getCurrentRoomController);
router.get('/:roomIdentifier', getRoomController);
router.patch('/:roomIdentifier/join-requests/:requestId/accept', acceptJoinRequestController);
router.patch('/:roomIdentifier/join-requests/:requestId/reject', rejectJoinRequestController);
router.delete('/:roomIdentifier/participants/:participantUserId', removeParticipantController);
router.post('/:roomIdentifier/close', closeRoomController);
router.post('/:roomIdentifier/start', startAuctionController);

export default router;
