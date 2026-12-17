import { useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket, getSocketUrl, disconnectSocket } from '@/lib/socket';
import { TelemetryData, RealtimeEventLog } from '@/types';
import type { Machine } from '@/types/machine';
import type { NotificationItem } from '@/types/notification';
import { useAuthContext } from '@/context/auth-context';
import { notificationKeys } from '@/hooks/use-notifications';
import { machineKeys } from '@/hooks/use-machines';
import { scheduleLocalNotification } from '@/lib/notifications';
import { createLogger } from '@/lib/logger';

const logger = createLogger('useSocket');

let latestTelemetryCache: TelemetryData | null = null;
const latestTelemetryByKey = new Map<string, TelemetryData>();
const doorOpenByKey = new Map<string, boolean>();

export function getCachedTelemetry(machineId?: string, macAddress?: string): TelemetryData | null {
  if (machineId && latestTelemetryByKey.has(machineId)) {
    return latestTelemetryByKey.get(machineId) ?? null;
  }
  if (macAddress && latestTelemetryByKey.has(macAddress)) {
    return latestTelemetryByKey.get(macAddress) ?? null;
  }
  return latestTelemetryCache;
}

export function getCachedDoorOpen(machineId?: string, macAddress?: string): boolean | undefined {
  if (machineId && doorOpenByKey.has(machineId)) {
    return doorOpenByKey.get(machineId);
  }
  if (macAddress && doorOpenByKey.has(macAddress)) {
    return doorOpenByKey.get(macAddress);
  }
  return undefined;
}

export function useSocket() {
  const queryClient = useQueryClient();
  const { isSignedIn, user } = useAuthContext();
  const [isConnected, setIsConnected] = useState(false);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [latestTelemetry, setLatestTelemetry] = useState<TelemetryData | null>(() => latestTelemetryCache);
  const [logs, setLogs] = useState<RealtimeEventLog[]>([]);

  const addLog = useCallback((log: Omit<RealtimeEventLog, 'id'>) => {
    logger.info(log.title, log.payload);

    const newEntry: RealtimeEventLog = {
      ...log,
      id: `${Date.now()}-${Math.random().toString(16).substring(2, 6)}`,
    };
    setLogs((prev) => [newEntry, ...prev.slice(0, 49)]);
  }, []);

  useEffect(() => {
    if (!isSignedIn) {
      disconnectSocket();
      latestTelemetryCache = null;
      latestTelemetryByKey.clear();
      doorOpenByKey.clear();
      setIsConnected(false);
      setSocketId(null);
      return;
    }

    const socket = getSocket();

    if (!socket.connected) {
      socket.connect();
    } else {
      setIsConnected(true);
      setSocketId(socket.id || null);
      if (user?.barangayId) {
        socket.emit('join_barangay', { barangayId: user.barangayId });
      }
    }

    const onConnect = () => {
      setIsConnected(true);
      setSocketId(socket.id || null);
      if (user?.barangayId) {
        socket.emit('join_barangay', { barangayId: user.barangayId });
      }
      addLog({
        type: 'connection',
        title: 'Socket.IO Connected',
        payload: { socketId: socket.id, url: getSocketUrl() },
        timestamp: new Date().toISOString(),
      });
    };

    const onDisconnect = (reason: string) => {
      setIsConnected(false);
      setSocketId(null);
      addLog({
        type: 'connection',
        title: 'Socket.IO Disconnected',
        payload: { reason },
        timestamp: new Date().toISOString(),
      });
    };

    const onConnectError = (err: Error) => {
      setIsConnected(false);
      addLog({
        type: 'error',
        title: 'Connection Error',
        payload: { message: err.message },
        timestamp: new Date().toISOString(),
      });
    };

    const onStatus = (data: unknown) => {
      const payload = data as { machineId?: string; macAddress?: string; status?: string };
      if (!payload?.status) return;

      const normalizedStatus: Machine['status'] =
        payload.status === 'online' || payload.status === 'active' ? 'active' : 'offline';

      // Instantly update machine in cached list for 0ms latency UI flip
      queryClient.setQueriesData<Machine[]>({ queryKey: ['machines'] }, (old) => {
        if (!old || !Array.isArray(old)) return old;
        return old.map((m) =>
          (payload.machineId && m.id === payload.machineId) ||
          (payload.macAddress && m.macAddress === payload.macAddress)
            ? { ...m, status: normalizedStatus }
            : m,
        );
      });

      // Update machine detail query if currently viewed
      queryClient.setQueriesData<Machine>({ queryKey: ['machines'] }, (old) => {
        if (!old || Array.isArray(old)) return old;
        if (
          (payload.machineId && old.id === payload.machineId) ||
          (payload.macAddress && old.macAddress === payload.macAddress)
        ) {
          return { ...old, status: normalizedStatus };
        }
        return old;
      });

      // Invalidate queries to ensure background consistency with DB
      queryClient.invalidateQueries({ queryKey: ['machines'] });

      addLog({
        type: 'connection',
        title: `Machine status changed: ${normalizedStatus}`,
        payload,
        timestamp: new Date().toISOString(),
      });
    };

    const onTelemetry = (data: unknown) => {
      const telemetryPayload = typeof data === 'object' && data !== null
        ? (data as TelemetryData)
        : { raw: data };

      latestTelemetryCache = telemetryPayload;
      if (telemetryPayload && typeof telemetryPayload === 'object') {
        const payloadRecord = telemetryPayload as Record<string, unknown>;
        const mId = typeof payloadRecord.machineId === 'string' ? payloadRecord.machineId : undefined;
        const mMac = typeof payloadRecord.macAddress === 'string' ? payloadRecord.macAddress : undefined;
        if (mId) latestTelemetryByKey.set(mId, telemetryPayload);
        if (mMac) latestTelemetryByKey.set(mMac, telemetryPayload);

        const doors = payloadRecord.doors as Record<string, unknown> | undefined;
        if (typeof doors?.middle_door_closed === 'boolean') {
          const isOpen = !doors.middle_door_closed;
          if (mId) doorOpenByKey.set(mId, isOpen);
          if (mMac) doorOpenByKey.set(mMac, isOpen);
        }
      }
      setLatestTelemetry(telemetryPayload);

      // If telemetry is received, device is active & update latest sensor readings
      if (telemetryPayload && typeof telemetryPayload === 'object' && 'macAddress' in telemetryPayload) {
        const payloadObj = telemetryPayload as Record<string, unknown>;
        const mac = payloadObj.macAddress as string | undefined;
        if (mac) {
          const ds = payloadObj.ds18b20 as
            | { probe1?: number | null; probe2?: number | null; probe3?: number | null }
            | undefined;
          const bme = payloadObj.bme280 as { temp?: number | null; humidity?: number | null } | undefined;
          const ambient = payloadObj.ambient as { temperature?: number | null; humidity?: number | null } | undefined;
          const tempObj =
            typeof payloadObj.temperature === 'object' && payloadObj.temperature !== null
              ? (payloadObj.temperature as { left?: number | null; middle?: number | null; right?: number | null })
              : undefined;
          const scd = payloadObj.scd41 as { co2?: number | null; co2_ppm?: number | null } | undefined;
          const moist = payloadObj.moisture as
            | { sensor1?: number | null; sensor2?: number | null; left?: number | null; right?: number | null }
            | number
            | null
            | undefined;

          const averageMetrics = (
            values: unknown[],
            rootVal: unknown,
            hasObjectKeys: boolean,
            hasRootKey: boolean,
          ): number | null | undefined => {
            const nums = values.filter(
              (v): v is number => typeof v === 'number' && !Number.isNaN(v),
            );
            if (nums.length > 0) {
              const sum = nums.reduce((acc, n) => acc + n, 0);
              return Math.round((sum / nums.length) * 10) / 10;
            }
            if (typeof rootVal === 'number' && !Number.isNaN(rootVal)) return rootVal;
            if (hasObjectKeys || hasRootKey) return null;
            return undefined;
          };

          const tempVal = averageMetrics(
            [
              ds?.probe1,
              ds?.probe2,
              ds?.probe3,
              tempObj?.left,
              tempObj?.middle,
              tempObj?.right,
            ],
            typeof payloadObj.temperature === 'number' ? payloadObj.temperature : undefined,
            Boolean(ds || tempObj),
            'temperature' in payloadObj && typeof payloadObj.temperature !== 'object',
          );

          const moistObj =
            typeof moist === 'object' && moist !== null ? moist : undefined;
          const moistVal = averageMetrics(
            [moistObj?.sensor1, moistObj?.sensor2, moistObj?.left, moistObj?.right],
            typeof moist === 'number' ? moist : undefined,
            Boolean(moistObj),
            'moisture' in payloadObj && typeof moist !== 'object',
          );

          const o2Val = averageMetrics(
            [],
            payloadObj.o2 ?? payloadObj.oxygen,
            false,
            'o2' in payloadObj || 'oxygen' in payloadObj,
          );

          const co2Val = averageMetrics(
            [scd?.co2 ?? scd?.co2_ppm],
            payloadObj.co2,
            Boolean(scd && ('co2' in scd || 'co2_ppm' in scd)),
            'co2' in payloadObj,
          );

          const asNumOrNull = (val: unknown): number | null =>
            typeof val === 'number' && !Number.isNaN(val) ? val : null;

          const hasTempDetails = Boolean(ds || tempObj);
          const hasAmbientDetails = Boolean(bme || ambient);
          const hasMoistDetails = Boolean(moistObj);

          const buildNextReadings = (prev?: Machine['latestReadings']) => ({
            temperature: tempVal !== undefined ? tempVal : (prev?.temperature ?? null),
            moisture: moistVal !== undefined ? moistVal : (prev?.moisture ?? null),
            oxygen: o2Val !== undefined ? o2Val : (prev?.oxygen ?? null),
            co2: co2Val !== undefined ? co2Val : (prev?.co2 ?? null),
            details: {
              temperature: hasTempDetails
                ? {
                    left: asNumOrNull(tempObj?.left ?? ds?.probe1),
                    middle: asNumOrNull(tempObj?.middle ?? ds?.probe2),
                    right: asNumOrNull(tempObj?.right ?? ds?.probe3),
                  }
                : (prev?.details?.temperature ?? { left: null, middle: null, right: null }),
              ambient: hasAmbientDetails
                ? {
                    temperature: asNumOrNull(ambient?.temperature ?? bme?.temp),
                    humidity: asNumOrNull(ambient?.humidity ?? bme?.humidity),
                  }
                : (prev?.details?.ambient ?? { temperature: null, humidity: null }),
              moisture: hasMoistDetails
                ? {
                    left: asNumOrNull(moistObj?.left ?? moistObj?.sensor1),
                    right: asNumOrNull(moistObj?.right ?? moistObj?.sensor2),
                  }
                : (prev?.details?.moisture ?? { left: null, right: null }),
            },
            updatedAt: new Date().toISOString(),
          });

          queryClient.setQueriesData<Machine[]>({ queryKey: ['machines'] }, (old) => {
            if (!old || !Array.isArray(old)) return old;
            return old.map((m) => {
              if (m.macAddress === mac) {
                return {
                  ...m,
                  status: 'active',
                  latestReadings: buildNextReadings(m.latestReadings),
                };
              }
              return m;
            });
          });

          queryClient.setQueriesData<Machine>({ queryKey: ['machines'] }, (old) => {
            if (!old || Array.isArray(old)) return old;
            if (old.macAddress === mac) {
              return {
                ...old,
                status: 'active',
                latestReadings: buildNextReadings(old.latestReadings),
              };
            }
            return old;
          });
        }
      }

      addLog({
        type: 'telemetry',
        title: 'Live Telemetry Received',
        payload: data,
        timestamp: new Date().toISOString(),
      });
    };

    const onMachineUpdated = (data: unknown) => {
      const payload = data as { machineId?: string; name?: string };
      if (!payload?.machineId) return;

      // Patch the machine name in the list cache without waiting for a network round-trip
      queryClient.setQueriesData<Machine[]>({ queryKey: ['machines'] }, (old) => {
        if (!old || !Array.isArray(old)) return old;
        return old.map((m) =>
          m.id === payload.machineId && payload.name !== undefined
            ? { ...m, name: payload.name! }
            : m,
        );
      });

      // Patch the detail cache if the renamed machine is currently open
      queryClient.setQueriesData<Machine>({ queryKey: ['machines'] }, (old) => {
        if (!old || Array.isArray(old)) return old;
        if (old.id === payload.machineId && payload.name !== undefined) {
          return { ...old, name: payload.name! };
        }
        return old;
      });

      // Invalidate overview and machines list so device twin / configuration changes sync immediately
      void queryClient.invalidateQueries({
        queryKey: ['machine-overview', payload.machineId],
      });
      void queryClient.invalidateQueries({ queryKey: machineKeys.all });

      addLog({
        type: 'connection',
        title: `Machine renamed: ${payload.name ?? payload.machineId}`,
        payload,
        timestamp: new Date().toISOString(),
      });
    };

    const onMachineAdded = (data: unknown) => {
      const payload = data as {
        machineId?: string;
        name?: string;
        macAddress?: string;
        barangayId?: string;
        wifiSsid?: string | null;
        status?: string;
        createdAt?: string;
      };
      if (!payload?.machineId || !payload?.macAddress || !payload?.name) return;

      const normalizedStatus: Machine['status'] =
        payload.status === 'active' || payload.status === 'offline' || payload.status === 'maintenance' || payload.status === 'available'
          ? payload.status
          : 'active';

      const newMachine: Machine = {
        id: payload.machineId,
        barangayId: payload.barangayId ?? '',
        macAddress: payload.macAddress,
        name: payload.name,
        status: normalizedStatus,
        wifiSsid: payload.wifiSsid ?? null,
        lastSeen: null,
        createdAt: payload.createdAt ?? new Date().toISOString(),
        removedAt: null,
      };

      // Instantly prepend or append new machine to list cache
      queryClient.setQueriesData<Machine[]>({ queryKey: ['machines'] }, (old) => {
        if (!old || !Array.isArray(old)) return old;
        if (old.some((m) => m.id === payload.machineId)) return old;
        return [newMachine, ...old];
      });

      // Invalidate to synchronize full server state and related queries
      void queryClient.invalidateQueries({ queryKey: ['machines'] });

      addLog({
        type: 'connection',
        title: `Machine added: ${payload.name}`,
        payload,
        timestamp: new Date().toISOString(),
      });
    };

    const onMachineRemoved = (data: unknown) => {
      const payload = data as { machineId?: string };
      if (!payload?.machineId) return;

      // Drop the deleted machine from the list cache instantly
      queryClient.setQueriesData<Machine[]>({ queryKey: ['machines'] }, (old) => {
        if (!old || !Array.isArray(old)) return old;
        return old.filter((m) => m.id !== payload.machineId);
      });

      // Invalidate so the next background fetch confirms the deletion
      void queryClient.invalidateQueries({ queryKey: ['machines'] });

      addLog({
        type: 'connection',
        title: 'Machine removed from list',
        payload,
        timestamp: new Date().toISOString(),
      });
    };

    const onAutomationLog = (data: unknown) => {
      const payload = data as { machineId?: string; macAddress?: string; type?: string };
      if (!payload?.machineId) return;

      if (payload.type === 'middle_door_opened' || payload.type === 'middle_door_closed') {
        const isOpen = payload.type === 'middle_door_opened';
        doorOpenByKey.set(payload.machineId, isOpen);
        if (payload.macAddress) {
          doorOpenByKey.set(payload.macAddress, isOpen);
        }
      }

      // Drop stale cache so the query refetches and the new log appears instantly
      void queryClient.invalidateQueries({ queryKey: ['automation-logs'] });

      // Invalidate overview query so automation state flips instantly with 0ms delay
      void queryClient.invalidateQueries({
        queryKey: ['machine-overview', payload.machineId],
      });

      addLog({
        type: 'telemetry',
        title: 'Automation log received',
        payload: data,
        timestamp: new Date().toISOString(),
      });
    };

    const onNotification = (data: unknown) => {
      const payload = data as NotificationItem;
      if (!payload?.id) return;

      if ((payload.type as string) === 'manual_override_cleared') {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        void queryClient.invalidateQueries({ queryKey: machineKeys.all });
        return;
      }

      // Routine automation logs should only appear in the machine settings automation logs, not notification bell
      if (payload.type === 'automation' && payload.severity !== 'critical') {
        void queryClient.invalidateQueries({ queryKey: ['automation-logs'] });
        if (payload.machineId) {
          void queryClient.invalidateQueries({
            queryKey: ['machine-overview', payload.machineId],
          });
        }
        return;
      }

      // Present foreground banner via expo-notifications
      void scheduleLocalNotification(payload);

      // Optimistically prepend or update active notification list queries in cache
      if (user?.id) {
        let updatedExisting = false;
        queryClient.setQueriesData<NotificationItem[]>(
          { queryKey: notificationKeys.lists(user.id) },
          (old) => {
            if (!old || !Array.isArray(old)) return old;
            const idx = old.findIndex((n) => n.id === payload.id);
            if (idx >= 0) {
              updatedExisting = true;
              const copy = [...old];
              copy[idx] = payload;
              return copy;
            }
            return [payload, ...old];
          },
        );
        if (updatedExisting) {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
          return;
        }
      }

      // Instantly update unread count cache for newly created notifications
      queryClient.setQueryData<number>(
        notificationKeys.unreadCount(user?.id),
        (prev) => (prev ?? 0) + 1,
      );

      // Invalidate for eventual background consistency
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });

      addLog({
        type: 'telemetry',
        title: `Notification: ${payload.title}`,
        payload: data,
        timestamp: new Date().toISOString(),
      });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('telemetry', onTelemetry);
    socket.on('status', onStatus);
    socket.on('machine_added', onMachineAdded);
    socket.on('machine_updated', onMachineUpdated);
    socket.on('machine_removed', onMachineRemoved);
    socket.on('automation_log', onAutomationLog);
    socket.on('notification', onNotification);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('telemetry', onTelemetry);
      socket.off('status', onStatus);
      socket.off('machine_added', onMachineAdded);
      socket.off('machine_updated', onMachineUpdated);
      socket.off('machine_removed', onMachineRemoved);
      socket.off('automation_log', onAutomationLog);
      socket.off('notification', onNotification);
    };
  }, [isSignedIn, user?.id, user?.barangayId, addLog, queryClient]);

  // Dispatches custom command from mobile to backend -> EMQX commands topic
  const sendCommand = useCallback(
    (commandData: string | object) => {
      const socket = getSocket();
      if (!socket.connected) {
        logger.warn('Cannot send command: Socket is disconnected');
        return false;
      }

      let payload: unknown = commandData;
      if (typeof commandData === 'string') {
        try {
          payload = JSON.parse(commandData);
        } catch {
          payload = { message: commandData };
        }
      }

      socket.emit('command', payload);
      addLog({
        type: 'command',
        title: 'Command Dispatched to Broker',
        payload,
        timestamp: new Date().toISOString(),
      });

      return true;
    },
    [addLog]
  );

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return {
    isConnected,
    socketId,
    latestTelemetry,
    logs,
    socketUrl: getSocketUrl(),
    sendCommand,
    clearLogs,
  };
}
