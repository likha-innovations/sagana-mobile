import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { guardRouter } from '@/lib/navigation-guard';
import { deviceApi } from '@/api/device.api';
import { machineApi } from '@/api/machine.api';
import {
  getCachedAerationConfig,
  setAerationConfig,
  setMoistureConfig,
} from '@/lib/aeration-storage';
import type { Machine } from '@/types';
import type { NotificationItem } from '@/types/notification';
import { createLogger } from '@/lib/logger';

const logger = createLogger('Notifications');
const MANUAL_OVERRIDE_CATEGORY_ON = 'manual_override_on';
const MANUAL_OVERRIDE_CATEGORY_OFF = 'manual_override_off';
const TOGGLE_MANUAL_ACTION = 'TOGGLE_MANUAL_OVERRIDE';
const activeManualOsNotifications = new Map<string, boolean>();
let categoryRegistered = false;

async function ensureManualOverrideCategory(): Promise<void> {
  if (categoryRegistered) return;
  try {
    await Notifications.setNotificationCategoryAsync(MANUAL_OVERRIDE_CATEGORY_ON, [
      {
        identifier: TOGGLE_MANUAL_ACTION,
        buttonTitle: 'Turn off',
        options: {
          opensAppToForeground: true,
        },
      },
    ]);
    await Notifications.setNotificationCategoryAsync(MANUAL_OVERRIDE_CATEGORY_OFF, [
      {
        identifier: TOGGLE_MANUAL_ACTION,
        buttonTitle: 'Turn on',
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
    { machine: Machine; kind: 'aeration' | 'moisture'; manualOn: boolean }
  >();

  for (const machine of machines) {
    if (machine.removedAt) continue;
    const aerationCfg = machine.configuration?.aeration as
      | { mode?: unknown; manualOn?: unknown }
      | undefined;
    const moistureCfg = machine.configuration?.moisture as
      | { mode?: unknown; manualOn?: unknown }
      | undefined;

    if (aerationCfg?.mode === 'manual') {
      desired.set(`manual-override-${machine.id}-aeration`, {
        machine,
        kind: 'aeration',
        manualOn: aerationCfg.manualOn === true,
      });
    }
    if (moistureCfg?.mode === 'manual') {
      desired.set(`manual-override-${machine.id}-moisture`, {
        machine,
        kind: 'moisture',
        manualOn: moistureCfg.manualOn === true,
      });
    }
  }

  for (const existingId of Array.from(activeManualOsNotifications.keys())) {
    if (!desired.has(existingId)) {
      activeManualOsNotifications.delete(existingId);
      try {
        await Notifications.dismissNotificationAsync(existingId);
      } catch (err) {
        logger.warn('Failed to dismiss manual override OS notification', err);
      }
    }
  }

  for (const [identifier, { machine, kind, manualOn }] of desired.entries()) {
    if (activeManualOsNotifications.get(identifier) === manualOn) continue;
    activeManualOsNotifications.set(identifier, manualOn);
    const label = kind === 'moisture' ? 'Moisture management' : 'Aeration';
    const stateText = manualOn ? 'ON' : 'OFF';
    const actionText = manualOn ? 'Turn off' : 'Turn on';
    try {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: `${machine.name}: ${label} in manual mode`,
          body: `${label} is in manual mode (${stateText}). Tap ${actionText} to toggle.`,
          sticky: true,
          autoDismiss: false,
          categoryIdentifier: manualOn
            ? MANUAL_OVERRIDE_CATEGORY_ON
            : MANUAL_OVERRIDE_CATEGORY_OFF,
          data: {
            type: 'manual_override',
            machineId: machine.id,
            macAddress: machine.macAddress,
            kind,
            manualOn,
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
 * Route user on banner tap or handle Turn on/off action.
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
        manualOn?: boolean;
        type?: string;
      }
    | undefined;

  if (
    response.actionIdentifier === TOGGLE_MANUAL_ACTION &&
    data?.macAddress
  ) {
    const kind = data.kind === 'moisture' ? 'moisture' : 'aeration';
    const action = kind === 'moisture' ? 'MOISTURE_CONFIG' : 'AERATION_CONFIG';
    const notifId = response.notification.request.identifier;
    const macAddress = data.macAddress;

    void (async () => {
      try {
        let currentManualOn = data.manualOn === true;
        if (data.machineId) {
          const liveMachine = await machineApi.getMachine(data.machineId);
          const section = liveMachine.configuration?.[kind] as
            | { mode?: unknown; manualOn?: unknown }
            | undefined;

          if (section?.mode !== 'manual') {
            if (kind === 'moisture') {
              await setMoistureConfig(data.machineId, {
                mode: 'default',
                manualOn: false,
              });
            } else {
              const prev = getCachedAerationConfig(data.machineId);
              await setAerationConfig(data.machineId, {
                ...prev,
                mode: section?.mode === 'custom' ? 'custom' : 'default',
                manualOn: false,
              });
            }
            activeManualOsNotifications.delete(notifId);
            await Notifications.dismissNotificationAsync(notifId);
            return;
          }

          if (liveMachine.status === 'offline') {
            logger.warn('Skipped manual toggle from OS notification: machine is offline', {
              machineId: data.machineId,
            });
            return;
          }

          currentManualOn = section.manualOn === true;
        }

        const nextOn = !currentManualOn;
        await deviceApi.sendCommand(macAddress, {
          action,
          payload: { mode: 'manual', manualOn: nextOn },
        });

        if (data.machineId) {
          if (kind === 'moisture') {
            await setMoistureConfig(data.machineId, {
              mode: 'manual',
              manualOn: nextOn,
            });
          } else {
            const prev = getCachedAerationConfig(data.machineId);
            await setAerationConfig(data.machineId, {
              ...prev,
              mode: 'manual',
              manualOn: nextOn,
            });
          }
        }
      } catch (err) {
        logger.warn('Failed to toggle manual mode from OS notification', err);
      }
    })();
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
