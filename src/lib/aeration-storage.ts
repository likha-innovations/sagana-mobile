import * as SecureStore from 'expo-secure-store';

export interface AerationConfig {
  mode: 'default' | 'custom' | 'manual';
  onMinutes: number;
  offMinutes: number;
  manualOn?: boolean;
}

export interface MoistureConfig {
  mode: 'default' | 'manual';
  manualOn?: boolean;
}

const DEFAULT_CONFIG: AerationConfig = {
  mode: 'default',
  onMinutes: 10,
  offMinutes: 5,
  manualOn: false,
};

const DEFAULT_MOISTURE_CONFIG: MoistureConfig = {
  mode: 'default',
  manualOn: false,
};

const aerationMemory = new Map<string, AerationConfig>();
const moistureMemory = new Map<string, MoistureConfig>();

function parseAerationMode(value: unknown): AerationConfig['mode'] {
  if (value === 'custom' || value === 'manual') {
    return value;
  }
  return 'default';
}

export function getCachedAerationConfig(machineId: string): AerationConfig {
  return aerationMemory.get(machineId) ?? { ...DEFAULT_CONFIG };
}

export async function getAerationConfig(machineId: string): Promise<AerationConfig> {
  if (aerationMemory.has(machineId)) {
    return aerationMemory.get(machineId)!;
  }
  try {
    const raw = await SecureStore.getItemAsync(`sagana_aeration_${machineId}`);
    if (aerationMemory.has(machineId)) {
      return aerationMemory.get(machineId)!;
    }
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AerationConfig>;
      const config: AerationConfig = {
        mode: parseAerationMode(parsed.mode),
        onMinutes: typeof parsed.onMinutes === 'number' && parsed.onMinutes > 0 ? parsed.onMinutes : 10,
        offMinutes: typeof parsed.offMinutes === 'number' && parsed.offMinutes > 0 ? parsed.offMinutes : 5,
        manualOn: parsed.manualOn === true,
      };
      aerationMemory.set(machineId, config);
      return config;
    }
  } catch {
    // fallback to default config
  }
  return { ...DEFAULT_CONFIG };
}

export async function setAerationConfig(
  machineId: string,
  config: AerationConfig,
): Promise<void> {
  aerationMemory.set(machineId, config);
  try {
    await SecureStore.setItemAsync(
      `sagana_aeration_${machineId}`,
      JSON.stringify(config),
    );
  } catch {
    // fallback
  }
}

export function getCachedMoistureConfig(machineId: string): MoistureConfig {
  return moistureMemory.get(machineId) ?? { ...DEFAULT_MOISTURE_CONFIG };
}

export async function getMoistureConfig(machineId: string): Promise<MoistureConfig> {
  if (moistureMemory.has(machineId)) {
    return moistureMemory.get(machineId)!;
  }
  try {
    const raw = await SecureStore.getItemAsync(`sagana_moisture_${machineId}`);
    if (moistureMemory.has(machineId)) {
      return moistureMemory.get(machineId)!;
    }
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MoistureConfig>;
      const config: MoistureConfig = {
        mode: parsed.mode === 'manual' ? 'manual' : 'default',
        manualOn: parsed.manualOn === true,
      };
      moistureMemory.set(machineId, config);
      return config;
    }
  } catch {
    // fallback to default config
  }
  return { ...DEFAULT_MOISTURE_CONFIG };
}

export async function setMoistureConfig(
  machineId: string,
  config: MoistureConfig,
): Promise<void> {
  moistureMemory.set(machineId, config);
  try {
    await SecureStore.setItemAsync(
      `sagana_moisture_${machineId}`,
      JSON.stringify(config),
    );
  } catch {
    // fallback
  }
}
