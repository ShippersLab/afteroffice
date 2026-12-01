import {
  type ClubEvent,
  ClubEventSchema,
  type EnterResponse,
  EnterResponseSchema,
  type FloorsResponse,
  FloorsResponseSchema,
  HandleSchema,
  type WhereResponse,
  WhereResponseSchema,
} from "@afteroffice/core";
import { z } from "zod";
import { withIdentityLock } from "../storage/identity-lock";
import { type Identity, readIdentity, writeIdentity } from "../storage/identity-store";
import { apiUrl } from "../storage/paths";
import { isAllowedClubUrl } from "../storage/url-policy";

export const REQUEST_TIMEOUT_MS = 1500;

export const COMMAND_TIMEOUT_MS = 10_000;

export type FailureReason =
  | "network"
  | "http"
  | "no-identity"
  | "invalid-response"
  | "invalid-event"
  | "invalid-handle"
  | "handle-taken"
  | "insecure-url"
  | "locked";

export type Failure = { ok: false; reason: FailureReason; status: number | null };

export type JoinResult = { ok: true; identity: Identity } | Failure;

export type RenameResult = { ok: true; identity: Identity } | Failure;

export type SendResult = { ok: true; enter: EnterResponse | null } | Failure;

export type VipResult = { ok: true } | Failure;

const VipResponseSchema = z.object({ vip: z.literal(true) });

const JoinResponseSchema = z.object({
  handle: HandleSchema,
  token: z.string().min(16).max(256),
});

const RenameResponseSchema = z.object({ handle: HandleSchema });

type PostResult = { ok: true; status: number; body: unknown } | Failure;

async function post(
  url: string,
  path: string,
  body: unknown,
  token?: string,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<PostResult> {
  if (!isAllowedClubUrl(url)) {
    return { ok: false, reason: "insecure-url", status: null };
  }
  try {
    const response = await fetch(`${url}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return { ok: false, reason: "http", status: response.status };
    }
    const text = await response.text();
    const parsed: unknown = text.length > 0 ? JSON.parse(text) : null;
    return { ok: true, status: response.status, body: parsed };
  } catch {
    return { ok: false, reason: "network", status: null };
  }
}

export async function fetchFloors(url: string = apiUrl()): Promise<FloorsResponse | undefined> {
  if (!isAllowedClubUrl(url)) {
    return undefined;
  }
  try {
    const response = await fetch(`${url}/v1/floors`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      return undefined;
    }
    const body: unknown = await response.json();
    const parsed = FloorsResponseSchema.safeParse(body);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export async function requestJoin(url: string = apiUrl()): Promise<JoinResult> {
  const result = await post(url, "/v1/join", {}, undefined, COMMAND_TIMEOUT_MS);
  if (!result.ok) {
    return result;
  }
  const parsed = JoinResponseSchema.safeParse(result.body);
  if (!parsed.success) {
    return { ok: false, reason: "invalid-response", status: result.status };
  }
  return { ok: true, identity: { ...parsed.data, url } };
}

async function joinLocked(): Promise<JoinResult> {
  const locked = await withIdentityLock(async (): Promise<JoinResult> => {
    const current = await readIdentity();
    if (current !== undefined) {
      return { ok: true, identity: current };
    }
    const result = await requestJoin();
    if (result.ok) {
      await writeIdentity(result.identity);
    }
    return result;
  });
  return locked ?? { ok: false, reason: "locked", status: null };
}

export async function join(): Promise<JoinResult> {
  return joinLocked();
}

let pendingJoin: Promise<Identity | undefined> | null = null;

export async function ensureIdentity(): Promise<Identity | undefined> {
  const existing = await readIdentity();
  if (existing !== undefined) {
    return existing;
  }
  pendingJoin ??= join()
    .then((result) => (result.ok ? result.identity : undefined))
    .finally(() => {
      pendingJoin = null;
    });
  return pendingJoin;
}

export async function renameHandle(identity: Identity, handle: string): Promise<RenameResult> {
  const checked = HandleSchema.safeParse(handle);
  if (!checked.success) {
    return { ok: false, reason: "invalid-handle", status: null };
  }
  const result = await post(
    identity.url,
    "/v1/name",
    { handle: checked.data },
    identity.token,
    COMMAND_TIMEOUT_MS,
  );
  if (!result.ok) {
    return result.status === 409 ? { ok: false, reason: "handle-taken", status: 409 } : result;
  }
  const parsed = RenameResponseSchema.safeParse(result.body);
  if (!parsed.success) {
    return { ok: false, reason: "invalid-response", status: result.status };
  }
  const updated: Identity = { ...identity, handle: parsed.data.handle };
  await writeIdentity(updated);
  return { ok: true, identity: updated };
}

export async function sendEventAs(identity: Identity, event: ClubEvent): Promise<SendResult> {
  const checked = ClubEventSchema.safeParse(event);
  if (!checked.success) {
    return { ok: false, reason: "invalid-event", status: null };
  }
  const result = await post(identity.url, "/v1/events", checked.data, identity.token);
  if (!result.ok) {
    return result;
  }
  if (checked.data.type !== "enter") {
    return { ok: true, enter: null };
  }
  const enter = EnterResponseSchema.safeParse(result.body);
  if (!enter.success) {
    return { ok: false, reason: "invalid-response", status: result.status };
  }
  return { ok: true, enter: enter.data };
}

export async function redeemVip(identity: Identity, code: string): Promise<VipResult> {
  const result = await post(
    identity.url,
    "/v1/vip/redeem",
    { code },
    identity.token,
    COMMAND_TIMEOUT_MS,
  );
  if (!result.ok) {
    return result;
  }
  const parsed = VipResponseSchema.safeParse(result.body);
  return parsed.success
    ? { ok: true }
    : { ok: false, reason: "invalid-response", status: result.status };
}

export async function sendEvent(event: ClubEvent): Promise<SendResult> {
  const identity = await readIdentity();
  if (identity === undefined) {
    return { ok: false, reason: "no-identity", status: null };
  }
  return sendEventAs(identity, event);
}

export async function fetchWhere(
  handle: string,
  url: string = apiUrl(),
): Promise<WhereResponse | undefined> {
  if (!isAllowedClubUrl(url)) {
    return undefined;
  }
  try {
    const response = await fetch(`${url}/v1/where/${encodeURIComponent(handle)}`, {
      signal: AbortSignal.timeout(COMMAND_TIMEOUT_MS),
    });
    if (!response.ok) {
      return undefined;
    }
    const body: unknown = await response.json();
    const parsed = WhereResponseSchema.safeParse(body);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
