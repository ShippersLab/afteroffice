import type { LiveMessage } from "@afteroffice/core";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { environment } from "../configuration/environment";
import { backoffDelay } from "../library/realtime/backoff";
import {
  parseFloorParam,
  readFloorSearch,
  selectFloor,
  subscribeToFloor,
} from "../library/realtime/floor-param";
import { onlineCountOf, parseLiveMessage } from "../library/realtime/parse-message";
import { buildLiveUrl } from "../library/realtime/realtime-url";
import { useDeepLinkReady } from "./use-deep-link";

export type ConnectionStatus = "connecting" | "live" | "offline";

export type LiveConnection = { status: ConnectionStatus; online: number | undefined };

const MAX_UNKNOWN_ROOM_ATTEMPTS = 2;

export const useLiveConnection = (onMessage: (message: LiveMessage) => void): LiveConnection => {
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [online, setOnline] = useState<number | undefined>(undefined);
  const handler = useRef(onMessage);
  const search = useSyncExternalStore(subscribeToFloor, readFloorSearch, () => "");
  const roomId = parseFloorParam(search);
  const ready = useDeepLinkReady(search);

  useEffect(() => {
    handler.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!ready) return;
    const url = buildLiveUrl(environment.VITE_REALTIME_URL, roomId);
    let socket: WebSocket | undefined;
    let timer: number | undefined;
    let attempt = 0;
    let opened = false;
    let stopped = false;

    if (roomId) {
      setOnline(undefined);
      handler.current({ type: "snapshot", roomId, online: 0, agents: [] });
    }

    const connect = () => {
      setStatus("connecting");

      const ws = new WebSocket(url);
      socket = ws;
      ws.addEventListener("open", () => {
        opened = true;
        attempt = 0;
        setStatus("live");
      });
      ws.addEventListener("message", (event: MessageEvent<unknown>) => {
        if (stopped) return;
        const message = parseLiveMessage(event.data);
        if (!message) return;

        const count = onlineCountOf(message);
        if (count !== undefined) setOnline(count);
        handler.current(message);
      });
      ws.addEventListener("close", () => {
        if (stopped) return;

        setStatus("offline");
        if (roomId && !opened && attempt + 1 >= MAX_UNKNOWN_ROOM_ATTEMPTS) {
          selectFloor(undefined, true);
          return;
        }
        timer = window.setTimeout(connect, backoffDelay(attempt, Math.random()));
        attempt += 1;
      });
    };

    connect();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      socket?.close();
    };
  }, [roomId, ready]);

  return { status, online };
};
