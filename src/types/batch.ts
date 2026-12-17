import { z } from "zod";

export const feedstockCategorySchema = z.preprocess((val) => {
  if (typeof val === 'string') {
    const lower = val.toLowerCase();
    if (lower.startsWith('green')) return 'green';
    if (lower.startsWith('brown')) return 'brown';
  }
  return val;
}, z.enum(["green", "brown"]));
export type FeedstockCategory = z.infer<typeof feedstockCategorySchema>;


export const feedstockSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: feedstockCategorySchema,
  description: z.string().nullable().optional(),
  status: z.enum(["active", "inactive"]).default("active"),
});
export type Feedstock = z.infer<typeof feedstockSchema>;

// Embedded feedstock item within compost batch
export const batchFeedstockSchema = z.object({
  id: z.string(),
  feedstockId: z.string().optional(),
  name: z.string(),
  category: feedstockCategorySchema,
  weightKg: z.number().positive(),
});
export type BatchFeedstock = z.infer<typeof batchFeedstockSchema>;

// Backend-aligned domain model: CompostBatch with embedded feedstocks
export const batchPredictionSchema = z.object({
  predictedPhase: z.enum(["mesophilic", "thermophilic", "cooling"]).nullable(),
  confidenceScore: z.number().nullable(),
  status: z.string(),
  reason: z.string(),
  estimatedCoolingDaysRemaining: z.number().nullable(),
  isStabilized: z.boolean(),
  createdAt: z.string(),
});
export type BatchPrediction = z.infer<typeof batchPredictionSchema>;

export const compostBatchSchema = z.object({
  id: z.string(),
  machineId: z.string(),
  batchCode: z.string().optional(),
  status: z
    .enum(["active", "completed", "failed", "cancelled"])
    .default("active"),
  startDate: z.string(),
  completionDate: z.string().nullable().optional(),
  totalWeight: z.number().nonnegative(),
  finalWeight: z.number().nonnegative().nullable().optional(),
  machineName: z.string().optional(),
  feedstocks: z.array(batchFeedstockSchema),
  compostingPhases: z
    .array(
      z.object({
        phaseName: z.string(),
        status: z.string(),
        timestamp: z.string().optional(),
      }),
    )
    .optional(),
  latestPrediction: batchPredictionSchema.nullable().optional(),
});
export type CompostBatch = z.infer<typeof compostBatchSchema>;

export const completedBatchSchema = compostBatchSchema.extend({
  status: z.literal("completed"),
  completionDate: z.string(),
  finalWeight: z.number().nonnegative().nullable(),
  machineName: z.string(),
});
export type CompletedBatch = z.infer<typeof completedBatchSchema>;

export const finishBatchInputSchema = z.object({
  id: z.string(),
  finalWeight: z.number().nonnegative().optional(),
});
export type FinishBatchInput = z.infer<typeof finishBatchInputSchema>;

// Form validation schemas for batch creation wizard
export const MIN_BATCH_WEIGHT_KG = 40;
export const MAX_BATCH_WEIGHT_KG = 70;

export const createBatchItemInputSchema = z.object({
  id: z.string(),
  weight: z.number().positive("Weight must be greater than 0"),
});
export type CreateBatchItemInput = z.infer<typeof createBatchItemInputSchema>;

export const createBatchInputSchema = z
  .object({
    machineId: z.string().min(1, "Please select a machine"),
    feedstocks: z
      .array(createBatchItemInputSchema)
      .min(1, "Please select at least one feedstock"),
  })
  .superRefine((data, ctx) => {
    const totalWeight = data.feedstocks.reduce((sum, item) => sum + item.weight, 0);
    if (totalWeight < MIN_BATCH_WEIGHT_KG) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["feedstocks"],
        message: `Minimum total feedstock weight is ${MIN_BATCH_WEIGHT_KG} kg`,
      });
    } else if (totalWeight > MAX_BATCH_WEIGHT_KG) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["feedstocks"],
        message: `Maximum capacity reached (${MAX_BATCH_WEIGHT_KG} kg max)`,
      });
    }
  });
export type CreateBatchInput = z.infer<typeof createBatchInputSchema>;

export const dashboardMetricsSchema = z.object({
  totalCompost: z.object({ value: z.number().nullable(), unit: z.string().default("kg") }),
  totalFeedstock: z.object({
    value: z.number(),
    unit: z.string().default("kg"),
  }),
  completedBatches: z.number().int().nonnegative(),
  ongoingBatches: z.number().int().nonnegative(),
  ownedMachines: z.number().int().nonnegative(),
});
export type DashboardMetrics = z.infer<typeof dashboardMetricsSchema>;
