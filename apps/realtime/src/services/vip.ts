import { z } from "zod";
import { VIP_ATTEMPT_WINDOW_MS, VIP_MAX_FAILED_ATTEMPTS } from "../configuration/constants";

export const AttemptStateSchema = z.object({
  count: z.number().int().nonnegative(),
  since: z.number(),
});

export type AttemptState = z.infer<typeof AttemptStateSchema>;

export function isLocked(state: AttemptState | null, now: number): boolean {
  return (
    state !== null &&
    now - state.since < VIP_ATTEMPT_WINDOW_MS &&
    state.count >= VIP_MAX_FAILED_ATTEMPTS
  );
}

export function recordFailure(state: AttemptState | null, now: number): AttemptState {
  if (state === null || now - state.since >= VIP_ATTEMPT_WINDOW_MS) {
    return { count: 1, since: now };
  }
  return { count: state.count + 1, since: state.since };
}

export function sameText(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}
