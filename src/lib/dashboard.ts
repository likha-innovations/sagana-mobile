import type {
  CompletedBatch,
  CompostBatch,
  DashboardMetrics,
} from "../types/batch";
import type { Machine } from "../types/machine";

export function getDashboardMetrics(
  completed: CompletedBatch[],
  batches: CompostBatch[],
  machines: Machine[],
): DashboardMetrics {
  const withWeight = completed.filter((batch) => batch.finalWeight != null);
  const totalCompostValue =
    completed.length === 0
      ? 0
      : withWeight.length === 0
        ? null
        : Number(
            withWeight
              .reduce((sum, batch) => sum + (batch.finalWeight ?? 0), 0)
              .toFixed(2),
          );

  return {
    totalCompost: {
      value: totalCompostValue,
      unit: "kg",
    },
    totalFeedstock: {
      value: Number(
        completed
          .reduce((sum, batch) => sum + batch.totalWeight, 0)
          .toFixed(2),
      ),
      unit: "kg",
    },
    completedBatches: completed.length,
    ongoingBatches: batches.filter((batch) => batch.status === "active").length,
    ownedMachines: machines.filter((machine) => !machine.removedAt).length,
  };
}

function parseTime(value?: string | null): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}

export function getRecentCompletedBatches(batches: CompletedBatch[]) {
  return [...batches]
    .sort(
      (a, b) => parseTime(b.completionDate) - parseTime(a.completionDate),
    )
    .slice(0, 3);
}

export function getActiveDashboardMachines(
  machines: Machine[],
  batches: CompostBatch[] = [],
): Machine[] {
  const activeBatchByMachine = new Map<string, CompostBatch>();
  for (const batch of batches) {
    if (batch.status !== "active") continue;
    const prev = activeBatchByMachine.get(batch.machineId);
    if (!prev || parseTime(batch.startDate) > parseTime(prev.startDate)) {
      activeBatchByMachine.set(batch.machineId, batch);
    }
  }

  const latestActivity = (machine: Machine) =>
    Math.max(
      parseTime(machine.latestReadings?.updatedAt),
      parseTime(machine.lastSeen),
      parseTime(activeBatchByMachine.get(machine.id)?.startDate),
      parseTime(machine.createdAt),
    );

  return machines
    .filter(
      (machine) => !machine.removedAt && machine.status === "active",
    )
    .sort((a, b) => latestActivity(b) - latestActivity(a));
}
