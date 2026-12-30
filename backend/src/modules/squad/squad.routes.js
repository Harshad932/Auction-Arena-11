import { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import {
  beginAiEvaluationController,
  getAiEvaluationController,
  getSquadStateController,
  leavePostAuctionRoomController,
  lockPlayingXiController,
  savePlayingXiDraftController,
} from './squad.controller.js';

const router = Router();

router.use(authenticate);

router.get('/:roomIdentifier', getSquadStateController);
router.get('/:roomIdentifier/evaluation', getAiEvaluationController);
router.put('/:roomIdentifier/draft', savePlayingXiDraftController);
router.post('/:roomIdentifier/playing-xi', lockPlayingXiController);
router.post('/:roomIdentifier/begin-evaluation', beginAiEvaluationController);
router.post('/:roomIdentifier/leave', leavePostAuctionRoomController);

export default router;
