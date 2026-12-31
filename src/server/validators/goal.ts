import { z } from "zod";
import { isValidDateRange, parseCalendarDate } from "@/lib/dates";
import { idSchema } from "@/lib/validations/common";
import { platformSlugSchema } from "@/server/validators/social-account";

export const GOAL_CATEGORIES = [
  "FOLLOWERS",
  "VIEWS",
  "POSTS",
  "ENGAGEMENT",
  "REVENUE",
  "CUSTOM",
] as const;
export type GoalCategory = (typeof GOAL_CATEGORIES)[number];
export const goalCategorySchema = z.enum(GOAL_CATEGORIES);

export const GOAL_STATUSES = ["ACTIVE", "COMPLETED", "PAUSED", "MISSED"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

/** MISSED is never written: overdue is derived on read (src/lib/goal-tracking.ts). */
export const GOAL_SELECTABLE_STATUSES = ["ACTIVE", "PAUSED", "COMPLETED"] as const;
export const goalSelectableStatusSchema = z.enum(GOAL_SELECTABLE_STATUSES);

const MAX_AMOUNT = 1_000_000_000_000;

function numberFromFormInput(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : Number(trimmed);
  }
  return value;
}

const calendarDateSchema = z.string().transform((value, ctx) => {
  try {
    return parseCalendarDate(value);
  } catch {
    ctx.addIssue({ code: "custom", message: "Enter a valid date." });
    return z.NEVER;
  }
});

export const goalInputSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(120),
    platformSlug: platformSlugSchema
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    category: goalCategorySchema,
    targetValue: z.preprocess(
      numberFromFormInput,
      z.number().finite().positive().max(MAX_AMOUNT)
    ),
    currentValue: z.preprocess(
      numberFromFormInput,
      z.number().finite().min(0).max(MAX_AMOUNT).default(0)
    ),
    startDate: calendarDateSchema,
    deadline: calendarDateSchema,
    status: goalSelectableStatusSchema.default("ACTIVE"),
    /** Follow the saved follower counts; ignored for other categories. */
    autoUpdate: z.boolean().default(false),
  })
  .refine((data) => isValidDateRange(data.startDate, data.deadline), {
    path: ["deadline"],
    message: "Deadline must be on or after the start date.",
  })
  .refine((data) => data.category !== "ENGAGEMENT" || data.targetValue <= 100, {
    path: ["targetValue"],
    message: "Engagement target must be between 0 and 100.",
  })
  .refine((data) => data.category !== "ENGAGEMENT" || data.currentValue <= 100, {
    path: ["currentValue"],
    message: "Engagement current value must be between 0 and 100.",
  });

export const goalUpdateSchema = goalInputSchema.extend({ id: idSchema });
export const goalDeleteSchema = z.object({ id: idSchema });

export const goalProgressSchema = z.object({
  id: idSchema,
  currentValue: z.preprocess(
    numberFromFormInput,
    z.number().finite().min(0).max(MAX_AMOUNT)
  ),
});

const milestoneFields = {
  title: z.string().trim().min(1, "Title is required").max(120),
  targetValue: z.preprocess(
    numberFromFormInput,
    z.number().finite().positive().max(MAX_AMOUNT)
  ),
};
export const milestoneInputSchema = z.object({
  goalId: idSchema,
  ...milestoneFields,
});
export const milestoneUpdateSchema = z.object({
  id: idSchema,
  ...milestoneFields,
});
export const milestoneDeleteSchema = z.object({ id: idSchema });

export type GoalInput = z.infer<typeof goalInputSchema>;
export type GoalUpdate = z.infer<typeof goalUpdateSchema>;
