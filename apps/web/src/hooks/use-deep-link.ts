import type { RoomId } from "@afteroffice/core";
import { WhereResponseSchema } from "@afteroffice/core";
import { useEffect, useState, useSyncExternalStore } from "react";
import { environment } from "../configuration/environment";
import { parseAgentParam } from "../library/realtime/agent-param";
import { readFloorSearch, selectFloor, subscribeToFloor } from "../library/realtime/floor-param";
import { buildWhereUrl } from "../library/realtime/realtime-url";

const fetchFloorOf = async (url: string, signal: AbortSignal): Promise<RoomId | undefined> => {
  const response = await fetch(url, { signal });
  if (!response.ok) return undefined;
  const parsed = WhereResponseSchema.safeParse(await response.json());
  return parsed.success ? parsed.data.roomId : undefined;
};

export const useDeepLinkReady = (search: string): boolean => {
  const handle = parseAgentParam(search);
  const [resolved, setResolved] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!handle) return;
    const controller = new AbortController();
    const resolve = async () => {
      const roomId = await fetchFloorOf(
        buildWhereUrl(environment.VITE_REALTIME_URL, handle),
        controller.signal,
      ).catch(() => undefined);
      if (controller.signal.aborted) return;
      if (roomId) selectFloor(roomId, true);
      setResolved(handle);
    };
    void resolve();
    return () => controller.abort();
  }, [handle]);

  return !handle || resolved === handle;
};

export const useDeepLinkHandle = (): string | undefined =>
  parseAgentParam(useSyncExternalStore(subscribeToFloor, readFloorSearch, () => ""));
