import { HandleSchema } from "@afteroffice/core";

export const AGENT_PARAM = "agent";

export const parseAgentParam = (search: string): string | undefined => {
  const parsed = HandleSchema.safeParse(new URLSearchParams(search).get(AGENT_PARAM));
  return parsed.success ? parsed.data : undefined;
};
