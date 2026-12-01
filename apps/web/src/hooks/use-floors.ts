import type { FloorSummary, RoomId } from "@afteroffice/core";
import { useEffect, useState } from "react";
import { environment } from "../configuration/environment";
import { parseFloorsResponse } from "../library/realtime/floors";
import { buildFloorsUrl } from "../library/realtime/realtime-url";

export const FLOORS_POLL_MS = 20000;

export const useFloors = (current: RoomId | undefined): readonly FloorSummary[] => {
  const [floors, setFloors] = useState<readonly FloorSummary[]>([]);

  useEffect(() => {
    const url = buildFloorsUrl(environment.VITE_REALTIME_URL);
    const controller = new AbortController();
    let timer: number | undefined;

    const load = async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        const parsed = response.ok ? parseFloorsResponse(await response.json()) : undefined;
        if (parsed && !controller.signal.aborted) setFloors(parsed.floors);
      } catch {
        if (controller.signal.aborted) return;
      }
      if (!controller.signal.aborted) timer = window.setTimeout(() => void load(), FLOORS_POLL_MS);
    };

    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [current]);

  return floors;
};
