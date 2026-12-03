# Real-time WebSocket & Socket.IO

Sagana Mobile uses `socket.io-client` in `src/lib/socket.ts` and `src/hooks/use-socket.ts` to talk to the backend telemetry gateway. MQTT stays on the backend and firmware.

::: tip Global Gateway Subscription
`useSocket()` is mounted in `app/(app)/_layout.tsx`. While the operator is signed in, the client keeps one WebSocket connection open and updates TanStack Query caches on incoming events.
:::

---

## 2-Way Real-time Architecture

```
[Firmware / ESP32] ──(MQTT: sagana/devices/:mac/telemetry)──> [HiveMQ Cloud] ──> [NestJS Backend] ──(Socket.IO: 'telemetry')──> [Sagana Mobile]
[Sagana Mobile] ──(Socket.IO: 'command')──> [NestJS Backend] ──> [HiveMQ Cloud] ──(MQTT: sagana/devices/:mac/commands)──> [Firmware / ESP32]
```

---

## Gateway Architecture & Namespace

- **Namespace**: `/telemetry`
- **Full Endpoint**: `${API_BASE_URL}/telemetry` (e.g. `http://localhost:3000/telemetry`)
- **Transports**: `['websocket']` (pure WebSocket transport for React Native stability)

---

## Event Matrix

### 1. Server -> Client Events

| Event Name | Payload Shape | Description & TanStack Cache Sync |
| :--- | :--- | :--- |
| **`telemetry`** | `TelemetryData \| Record<string, unknown>` | Live sensor readings, including nested `details` (`temperature.left/middle/right`, `ambient.temperature/humidity`, `moisture.left/right`). Updates `latestReadings` in machine caches. |
| **`status`** | `{ machineId?: string; macAddress?: string; status?: string }` | Machine connectivity changes (`online`/`active` vs `offline`). Updates `machine.status` in the `['machines']` list cache. |
| **`automation_log`** | `{ id: string; machineId: string; batchId?: string \| null; type: string; message: string; metadata?: Record<string, unknown>; createdAt: string }` | Live actuator/automation event (blower, sprinkler, emergency stop). Updates automation log queries for the machine. |
| **`machine_added`** | `{ machineId: string; name: string; macAddress: string; barangayId?: string; wifiSsid?: string \| null; status?: string; createdAt?: string }` | Emitted when a machine is registered or re-provisioned. Updates `['machines']` list cache and invalidates query. |
| **`machine_updated`** | `{ machineId: string; name?: string; barangayId?: string }` | Emitted on rename or config update. Patches name in list and detail query caches. |
| **`machine_removed`** | `{ machineId: string; barangayId?: string }` | Emitted on soft-delete. Removes machine from `['machines']` list cache. |
| **`notification`** | `{ id: string; title: string; message: string; type: string; isRead: boolean; createdAt: string; metadata?: any }` | In-app alert. Prepends to `['notifications', userId, 'list']`, invalidates `unread-count`, and triggers a foreground `expo-notifications` alert. |

### 2. Client -> Server Events

| Event Name | Payload Shape | Description |
| :--- | :--- | :--- |
| **`join_barangay`** | `{ barangayId?: string }` | Emitted on connect/reconnect when `user?.barangayId` is set. Joins the user's barangay room. |
| **`command`** | `string \| object` | Actuator command forwarded to the machine's MQTT command topic. |

---

## Socket Instance Management (`src/lib/socket.ts`)

The socket client is managed as a lazy singleton with auto-reconnection and centralized lifecycle logging:

```typescript
import { io, Socket } from 'socket.io-client';
import { getApiBaseUrl } from '@/api/client';

export function getSocket(): Socket {
  // Configured with pure websocket transport:
  // transports: ['websocket']
}

export function disconnectSocket(): void {
  // Tears down active connection on logout or app reset
}
```

---

## 🎣 React Hook (`useSocket`)

The `useSocket` hook manages subscription lifecycles, incoming telemetry state, TanStack cache patching, and command dispatching:

```typescript
import { useSocket } from '@/hooks';

export function Dashboard() {
  const {
    isConnected,
    socketId,
    latestTelemetry,
    logs,
    sendCommand,
    clearLogs,
  } = useSocket();

  // Send an actuator command to firmware
  const onToggleRelay = () => {
    sendCommand({ action: 'RELAY_ON' });
  };
}
```
