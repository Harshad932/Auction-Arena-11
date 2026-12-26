import { prisma } from '../../config/prisma.js';
import { emitToUser } from '../../sockets/index.js';
import { AppError } from '../../utils/AppError.js';
import { isUuid } from '../rooms/rooms.validation.js';

const MAX_NOTIFICATIONS_RETURNED = 30;

function serializeNotification(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    roomCode: row.roomCode || null,
    actionMeta: row.actionMeta || null,
    isRead: Boolean(row.isRead),
    readAt: row.readAt || null,
    createdAt: row.createdAt,
  };
}

/**
 * Persists a notification for a user and pushes `notification:new` over Socket.IO.
 * Safe/non-fatal: errors are logged without disrupting core room/auction transactions.
 */
export async function createNotificationSafe({
  userId,
  type,
  title,
  message,
  roomCode = null,
  actionMeta = null,
}) {
  if (!userId || !type || !title) return null;
  try {
    const created = await prisma.notification.create({
      data: {
        userId,
        type: String(type).slice(0, 40),
        title: String(title).slice(0, 160),
        message: String(message || '').slice(0, 320),
        roomCode: roomCode ? String(roomCode).slice(0, 12) : null,
        actionMeta: actionMeta || undefined,
      },
    });
    const payload = serializeNotification(created);
    emitToUser(userId, 'notification:new', payload);
    return payload;
  } catch (err) {
    console.error('[notifications] failed to create notification:', err.message);
    return null;
  }
}

export async function createNotificationsForUsersSafe(userIds, data) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return;
  await Promise.all(
    uniqueIds.map((userId) => createNotificationSafe({ ...data, userId }))
  );
}

/**
 * Resolves a join-request notification's inline actionMeta status when accepted/rejected.
 */
export async function markJoinRequestNotificationResolved(requestId, resolution) {
  if (!requestId) return;
  try {
    const rows = await prisma.notification.findMany({
      where: {
        type: 'JOIN_REQUEST',
        actionMeta: {
          path: ['requestId'],
          equals: requestId,
        },
      },
      select: { id: true, actionMeta: true, userId: true },
    });
    const now = new Date();
    for (const row of rows) {
      const nextMeta = {
        ...(row.actionMeta && typeof row.actionMeta === 'object' ? row.actionMeta : {}),
        resolved: resolution, // 'ACCEPTED' | 'REJECTED' | 'CANCELLED'
      };
      await prisma.notification.update({
        where: { id: row.id },
        data: {
          actionMeta: nextMeta,
          isRead: true,
          readAt: now,
        },
      });
    }
  } catch (err) {
    console.error('[notifications] failed to resolve join request notif:', err.message);
  }
}

export async function getMyNotifications(userId) {
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: MAX_NOTIFICATIONS_RETURNED,
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);

  return {
    notifications: rows.map(serializeNotification),
    unreadCount,
  };
}

export async function markNotificationRead(userId, notificationId) {
  if (!isUuid(notificationId)) {
    throw new AppError(400, 'Invalid notification ID.', 'VALIDATION_ERROR');
  }
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });
  if (!existing) {
    throw new AppError(404, 'Notification not found.', 'NOTIFICATION_NOT_FOUND');
  }
  if (existing.isRead) {
    return serializeNotification(existing);
  }
  const updated = await prisma.notification.update({
    where: { id: existing.id },
    data: { isRead: true, readAt: new Date() },
  });
  return serializeNotification(updated);
}

export async function markAllNotificationsRead(userId) {
  const res = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return { markedCount: res.count };
}
