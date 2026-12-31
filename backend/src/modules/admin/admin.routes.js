import express, { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import {
  bulkImportPlayersController,
  createPlayerController,
  forceCloseRoomController,
  getAiMetricsController,
  getAnalyticsOverviewController,
  getSystemHealthController,
  kickParticipantController,
  listPlayersController,
  listRoomsController,
  listUsersController,
  recoverRoomTimerController,
  togglePlayerActiveController,
  updatePlayerController,
  updateUserStatusController,
  uploadPlayerPhotoController,
} from './admin.controller.js';

const router = Router();

// Parse larger JSON bodies ONLY on photo upload and bulk import routes
const photoJsonParser = express.json({ limit: '8mb' });
const importJsonParser = express.json({ limit: '4mb' });

router.use(authenticate, requireAdmin);

// Analytics
router.get('/analytics/overview', getAnalyticsOverviewController);

// Users
router.get('/users', listUsersController);
router.patch('/users/:userId/status', updateUserStatusController);

// Players
router.get('/players', listPlayersController);
router.post('/players', createPlayerController);
router.post('/players/photo', photoJsonParser, uploadPlayerPhotoController);
router.post('/players/import', importJsonParser, bulkImportPlayersController);
router.patch('/players/:playerId', updatePlayerController);
router.patch('/players/:playerId/active', togglePlayerActiveController);

// Rooms & Live Auction Emergency Controls
router.get('/rooms', listRoomsController);
router.post('/rooms/:roomId/force-close', forceCloseRoomController);
router.post('/rooms/:roomId/participants/:userId/kick', kickParticipantController);
router.post('/rooms/:roomId/recover', recoverRoomTimerController);

// AI Monitoring (read-only)
router.get('/ai/metrics', getAiMetricsController);

// System Health
router.get('/system/health', getSystemHealthController);

export default router;
