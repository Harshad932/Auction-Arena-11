import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.service.js';

export async function getMyNotificationsController(req, res, next) {
  try {
    const data = await getMyNotifications(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Notifications fetched successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationReadController(req, res, next) {
  try {
    const notification = await markNotificationRead(req.user.id, req.params.notificationId);
    return res.status(200).json({
      success: true,
      message: 'Notification marked as read.',
      data: { notification },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsReadController(req, res, next) {
  try {
    const result = await markAllNotificationsRead(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
