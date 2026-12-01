import { PublicAgentSchema } from "@afteroffice/core";
import { z } from "zod";

export const StoredAgentSchema = z.object({
  agent: PublicAgentSchema,
  sessions: z.record(z.string(), z.number()),
});

export type StoredAgent = z.infer<typeof StoredAgentSchema>;
