import { i18n, type Language } from './index';
import type { NotificationItem } from '@/types/notification';
import en from './en/alerts';

const events = {
  top_lid_opened: ['topLidOpened', 'feedstockTopLidOpened'],
  top_lid_closed: ['topLidClosed', 'feedstockTopLidClosed'],
  middle_door_opened: ['middleDoorOpened', 'compostMiddleDoorOpened'],
  middle_door_closed: ['middleDoorClosed', 'compostMiddleDoorClosed'],
  actuator_extending: ['floorRaising', 'linearActuatorRaisingFloor'],
  actuator_extended: ['floorRaised', 'linearActuatorFloorRaised'],
  actuator_retracting: ['floorLowering', 'linearActuatorDroppingFloor'],
  actuator_retracted: ['floorLowered', 'linearActuatorFloorLowered'],
} as const;

export function automationMessage(type: string, message: string, language: Language) {
  if (language !== 'tl') return message;
  const t = i18n.getFixedT(language, 'translation', 'alerts');
  if (Object.hasOwn(events, type)) {
    const [, key] = events[type as keyof typeof events];
    if (message === en[key]) return t(key);
  }
  if (['emergency_stop', 'e_stop', 'estop_activated'].includes(type)) {
    if (message === en.theSprinklerHasBeenStoppedDueToAn) return t('theSprinklerHasBeenStoppedDueToAn');
    if (message === en.theAirBlowerHasBeenStoppedDueTo) return t('theAirBlowerHasBeenStoppedDueTo');
  }
  return message;
}

export function localizedNotification(item: NotificationItem, language: Language) {
  if (language !== 'tl' || !item.metadata) return item;
  const { status, eventType, temperature } = item.metadata;
  const t = i18n.getFixedT(language, 'translation', 'alerts');
  const original = i18n.getFixedT('en', 'translation', 'alerts');

  if (item.type === 'machine' && (status === 'offline' || status === 'active')) {
    const [title, body] = status === 'offline'
      ? ['offline', 'hasDisconnectedOrGoneOffline']
      : ['backOnline', 'hasReconnectedAndResumedTelemetryStreaming'];
    const suffix = original(title, { machine: '' });
    const machine = item.title.slice(0, -suffix.length);
    if (machine && item.title.endsWith(suffix) && item.message === original(body, { machine })) {
      return { ...item, title: t(title, { machine }), message: t(body, { machine }) };
    }
  }

  if (item.type === 'sensor' && item.title === en.highTemperatureAlert &&
      typeof temperature === 'number' && Number.isFinite(temperature)) {
    const key = 'recordedCoreTemperatureOfCExceedingThreshold';
    const suffix = original(key, { machine: '', temp: temperature });
    const machine = item.message.slice(0, -suffix.length);
    if (machine && item.message.endsWith(suffix)) {
      return { ...item, title: t('highTemperatureAlert'), message: t(key, { machine, temp: temperature }) };
    }
  }

  if (typeof eventType !== 'string') return item;
  const separator = item.message.lastIndexOf(': ');
  const prefix = item.message.slice(0, separator < 0 ? 0 : separator + 2);
  const body = item.message.slice(prefix.length);
  const translated = automationMessage(eventType, body, language);
  if (translated === body) return item;
  let title = item.title;
  if (Object.hasOwn(events, eventType)) {
    const [key] = events[eventType as keyof typeof events];
    const machine = prefix.slice(0, -2);
    if (machine && title === original(key, { machine })) title = t(key, { machine });
    else if (title.endsWith(en[key])) title = title.slice(0, -en[key].length) + t(key);
  } else if (title === en.emergencyStopTriggered) title = t('emergencyStopTriggered');
  return { ...item, title, message: prefix + translated };
}
