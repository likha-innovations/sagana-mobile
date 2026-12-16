import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { guardRouter } from '@/lib/navigation-guard';
import { deviceApi } from '@/api/device.api';
import {
  getCachedAerationConfig,
  setAerationConfig,
  setMoistureConfig,
} from '@/lib/aeration-storage';
import type { Machine } from '@/types';
import type { NotificationItem } from '@/types/notification';
import { createLogger } from '@/lib/logger';

const logger = createLogger('Notifications');
const MANUAL_OVERRIDE_CATEGORY = 'manual_override';
const TURN_OFF_MANUAL_ACTION = 'TURN_OFF_MANUAL';
const activeManualOsNotifications = new Set<string>();
let categoryRegistered = false;

async function ensureManualOverrideCategory(): Promise<void> {
  if (categoryRegistered) return;
  try {
    await Notifications.setNotificationCategoryAsync(MANUAL_OVERRIDE_CATEGORY, [
      {
        identifier: TURN_OFF_MANUAL_ACTION,
        buttonTitle: 'Turn off',
        options: {
          opensAppToForeground: true,
        },
      },
    ]);
    categoryRegistered = true;
  } catch (err) {
    logger.warn('Failed to register manual override notification category', err);
  }
}

// Configure foreground presentation handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Request notification permissions from OS.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    logger.info(`Notification permission status: ${finalStatus}`);
    return finalStatus === 'granted';
  } catch (err) {
    logger.warn('Failed to request notification permissions', err);
    return false;
  }
}

/**
 * Fires an immediate foreground local OS notification banner.
 */
export async function scheduleLocalNotification(
  item: NotificationItem,
): Promise<void> {
  if (item.type === 'manual_override') {
    return;
  }
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: item.title,
        body: item.message,
        data: {
          id: item.id,
          machineId: item.machineId,
          batchId: item.batchId,
          route: (item.metadata as Record<string, unknown> | undefined)?.route,
          type: item.type,
          severity: item.severity,
        },
      },
      trigger: null,
    });
  } catch (err) {
    logger.warn('Failed to schedule local notification', err);
  }
}

export async function syncManualOverrideOsNotifications(
  machines: Machine[],
): Promise<void> {
  await ensureManualOverrideCategory();
  const desired = new Map<
    string,
    { machine: Machine; kind: 'aeration' | 'moisture' }
  >();

  for (const machine of machines) {
    if (machine.removedAt) continue;
    const aerationMode = (
      machine.configuration?.aeration as { mode?: unknown } | undefined
    )?.mode;
    const moistureMode = (
      machine.configuration?.moisture as { mode?: unknown } | undefined
    )?.mode;

    if (aerationMode === 'manual') {
      desired.set(`manual-override-${machine.id}-aeration`, {
        machine,
        kind: 'aeration',
      });
    }
    if (moistureMode === 'manual') {
      desired.set(`manual-override-${machine.id}-moisture`, {
        machine,
        kind: 'moisture',
      });
    }
  }

  for (const existingId of Array.from(activeManualOsNotifications)) {
    if (!desired.has(existingId)) {
      activeManualOsNotifications.delete(existingId);
      try {
        await Notifications.dismissNotificationAsync(existingId);
      } catch (err) {
        logger.warn('Failed to dismiss manual override OS notification', err);
      }
    }
  }

  for (const [identifier, { machine, kind }] of desired.entries()) {
    if (activeManualOsNotifications.has(identifier)) continue;
    activeManualOsNotifications.add(identifier);
    const label = kind === 'moisture' ? 'Moisture management' : 'Aeration';
    try {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: `${machine.name}: ${label} in manual mode`,
          body: `${label} is running in manual mode. Tap Turn off to return to default mode.`,
          sticky: true,
          autoDismiss: false,
          categoryIdentifier: MANUAL_OVERRIDE_CATEGORY,
          data: {
            type: 'manual_override',
            machineId: machine.id,
            macAddress: machine.macAddress,
            kind,
            route: `/machines/${machine.id}/${kind === 'moisture' ? 'moisture-settings' : 'aeration-settings'}`,
          },
        },
        trigger: null,
      });
    } catch (err) {
      activeManualOsNotifications.delete(identifier);
      logger.warn('Failed to schedule sticky manual override OS notification', err);
    }
  }
}

/**
 * Route user on banner tap or handle Turn off action.
 */
export function handleNotificationResponse(
  response: Notifications.NotificationResponse,
) {
  const data = response?.notification?.request?.content?.data as
    | {
        route?: string;
        batchId?: string;
        machineId?: string;
        macAddress?: string;
        kind?: 'aeration' | 'moisture';
        type?: string;
      }
    | undefined;

  if (
    response.actionIdentifier === TURN_OFF_MANUAL_ACTION &&
    data?.macAddress
  ) {
    const kind = data.kind === 'moisture' ? 'moisture' : 'aeration';
    const action = kind === 'moisture' ? 'MOISTURE_CONFIG' : 'AERATION_CONFIG';
    const notifId = response.notification.request.identifier;
    void deviceApi
      .sendCommand(data.macAddress, { action, payload: { mode: 'default' } })
      .then(async () => {
        if (data.machineId) {
          if (kind === 'moisture') {
            await setMoistureConfig(data.machineId, { mode: 'default' });
          } else {
            const prev = getCachedAerationConfig(data.machineId);
            await setAerationConfig(data.machineId, {
              ...prev,
              mode: 'default',
            });
          }
        }
        activeManualOsNotifications.delete(notifId);
        await Notifications.dismissNotificationAsync(notifId);
      })
      .catch((err) => {
        logger.warn('Failed to turn off manual mode from OS notification', err);
      });
    return;
  }

  logger.info('User responded to notification banner', data);
  const safeRouter = guardRouter(router);

  if (data?.route && typeof data.route === 'string') {
    safeRouter.push(data.route as any);
  } else if (data?.batchId) {
    safeRouter.push(`/history/${data.batchId}` as any);
  } else if (data?.machineId) {
    safeRouter.push(`/machines/${data.machineId}` as any);
  } else {
    safeRouter.push('/notifications' as any);
  }
}

/**
 * Subscribes to notification response events (taps on banners)
 * and processes any stored initial notification response from cold launch.
 */
export function setupNotificationListeners(): () => void {
  // Retrieve and handle stored initial response (cold launch) once setup is invoked
  void (async () => {
    try {
      const initialResponse =
        typeof Notifications.getLastNotificationResponse === 'function'
          ? Notifications.getLastNotificationResponse()
          : await Notifications.getLastNotificationResponseAsync?.();

      if (initialResponse) {
        handleNotificationResponse(initialResponse);
        if (typeof Notifications.clearLastNotificationResponse === 'function') {
          Notifications.clearLastNotificationResponse();
        } else if (
          typeof Notifications.clearLastNotificationResponseAsync === 'function'
        ) {
          await Notifications.clearLastNotificationResponseAsync();
        }
      }
    } catch (err) {
      logger.warn('Failed to retrieve initial notification response', err);
    }
  })();

  // Keep listener registered for subsequent taps while app is running
  const subscription =
    Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse,
    );

  return () => {
    subscription.remove();
  };
}
