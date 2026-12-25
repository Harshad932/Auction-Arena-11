import { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import {
  beginAiEvaluationController,
  getSquadStateController,
  leavePostAuctionRoomController,
  lockPlayingXiController,
} from './squad.controller.js';

const router = Router();

router.use(authenticate);

router.get('/:roomIdentifier', getSquadStateController);
router.post('/:roomIdentifier/playing-xi', lockPlayingXiController);
router.post('/:roomIdentifier/begin-evaluation', beginAiEvaluationController);
router.post('/:roomIdentifier/leave', leavePostAuctionRoomController);

export default router;
