import { z } from "zod";

export const idSchema = z.string().min(1, "ID is required").max(128);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const dateRangeSchema = z
  .object({
    startDate: z.coerce.date(),
    deadline: z.coerce.date(),
  })
  .refine((data) => data.startDate.getTime() <= data.deadline.getTime(), {
    message: "Deadline must be on or after the start date.",
    path: ["deadline"],
  });
