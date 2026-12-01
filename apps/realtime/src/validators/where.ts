import { HandleSchema } from "@afteroffice/core";
import { z } from "zod";

export const WhereParamsSchema = z.object({
  handle: HandleSchema,
});

export type WhereParams = z.infer<typeof WhereParamsSchema>;
