import { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import {
  getMyNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
} from './notifications.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', getMyNotificationsController);
router.patch('/read-all', markAllNotificationsReadController);
router.patch('/:notificationId/read', markNotificationReadController);

export default router;
