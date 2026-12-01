import type { RoomId } from "@afteroffice/core";

export const DEFAULT_REALTIME_URL = "http://localhost:8787";

const toSocketProtocol = (protocol: string): string => (protocol === "https:" ? "wss:" : "ws:");

export const buildLiveUrl = (base: string | undefined, roomId?: RoomId): string => {
  const url = new URL(base?.trim() ? base.trim() : DEFAULT_REALTIME_URL);
  url.protocol = toSocketProtocol(url.protocol);
  url.pathname = "/v1/live";
  url.search = roomId ? `?roomId=${roomId}` : "";
  url.hash = "";
  return url.toString();
};

export const buildFloorsUrl = (base: string | undefined): string => {
  const url = new URL(base?.trim() ? base.trim() : DEFAULT_REALTIME_URL);
  url.pathname = "/v1/floors";
  url.search = "";
  url.hash = "";
  return url.toString();
};

export const realtimeOrigins = (base: string | undefined): string[] => {
  const live = new URL(buildLiveUrl(base));
  const http = new URL(live.toString());
  http.protocol = live.protocol === "wss:" ? "https:" : "http:";
  return [http.origin, live.origin];
};

export const buildWhereUrl = (base: string | undefined, handle: string): string => {
  const url = new URL(base?.trim() ? base.trim() : DEFAULT_REALTIME_URL);
  url.pathname = `/v1/where/${encodeURIComponent(handle)}`;
  url.search = "";
  url.hash = "";
  return url.toString();
};
