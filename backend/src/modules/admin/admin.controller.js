import {
  bulkImportPlayers,
  createAdminPlayer,
  forceCloseRoomAsAdmin,
  getAiMonitoringMetrics,
  getAnalyticsOverview,
  getSystemHealth,
  kickParticipantAsAdmin,
  listActiveRoomsForAdmin,
  listAdminPlayers,
  listUsers,
  recoverRoomTimerAsAdmin,
  toggleAdminPlayerActive,
  updateAdminPlayer,
  updateUserStatus,
  uploadPlayerPhoto,
} from './admin.service.js';

export async function getAnalyticsOverviewController(req, res, next) {
  try {
    const data = await getAnalyticsOverview(req.query?.days);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function listUsersController(req, res, next) {
  try {
    const data = await listUsers(req.query);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserStatusController(req, res, next) {
  try {
    const data = await updateUserStatus(req.user.id, req.params.userId, req.body?.accountStatus);
    return res.status(200).json({
      success: true,
      message: `User account status updated to ${data.accountStatus}.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listPlayersController(req, res, next) {
  try {
    const data = await listAdminPlayers(req.query);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function createPlayerController(req, res, next) {
  try {
    const data = await createAdminPlayer(req.body || {});
    return res.status(201).json({
      success: true,
      message: `Player "${data.fullName}" created.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updatePlayerController(req, res, next) {
  try {
    const data = await updateAdminPlayer(req.params.playerId, req.body || {});
    return res.status(200).json({
      success: true,
      message: `Player "${data.fullName}" updated.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function togglePlayerActiveController(req, res, next) {
  try {
    const data = await toggleAdminPlayerActive(req.params.playerId, req.body?.isActive);
    return res.status(200).json({
      success: true,
      message: `Player "${data.fullName}" ${data.isActive ? 'activated' : 'deactivated'}.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadPlayerPhotoController(req, res, next) {
  try {
    const data = await uploadPlayerPhoto({
      playerName: req.body?.playerName,
      dataUrl: req.body?.dataUrl,
    });
    return res.status(201).json({
      success: true,
      message: 'Player photo uploaded.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function bulkImportPlayersController(req, res, next) {
  try {
    const data = await bulkImportPlayers({
      records: req.body?.records,
      duplicateMode: req.body?.duplicateMode,
      dryRun: Boolean(req.body?.dryRun),
    });
    return res.status(200).json({
      success: true,
      message: data.dryRun ? 'Import preview generated.' : 'Bulk player import completed.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listRoomsController(req, res, next) {
  try {
    const data = await listActiveRoomsForAdmin();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function forceCloseRoomController(req, res, next) {
  try {
    const data = await forceCloseRoomAsAdmin(req.params.roomId);
    return res.status(200).json({
      success: true,
      message: `Room #${data.roomCode} force-closed.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function kickParticipantController(req, res, next) {
  try {
    const data = await kickParticipantAsAdmin(req.params.roomId, req.params.userId);
    return res.status(200).json({
      success: true,
      message: 'Participant removed from room.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function recoverRoomTimerController(req, res, next) {
  try {
    const data = await recoverRoomTimerAsAdmin(req.params.roomId);
    return res.status(200).json({
      success: true,
      message: `Recovered timer for room #${data.roomCode}.`,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAiMetricsController(req, res, next) {
  try {
    const data = await getAiMonitoringMetrics();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getSystemHealthController(req, res, next) {
  try {
    const data = await getSystemHealth();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}
