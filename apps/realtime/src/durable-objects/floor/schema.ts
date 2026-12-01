import { PublicAgentSchema } from "@afteroffice/core";
import { z } from "zod";

export const StoredAgentSchema = z.object({
  agent: PublicAgentSchema,
  owner: z.string().min(1).optional(),
  sessions: z.record(z.string(), z.number()),
});

export type StoredAgent = z.infer<typeof StoredAgentSchema>;
