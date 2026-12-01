import type { RoomId } from "@afteroffice/core";
import { useSyncExternalStore } from "react";
import type { MessageSink } from "../library/realtime/message-sink";

export const useCurrentRoom = (sink: MessageSink): RoomId | undefined =>
  useSyncExternalStore(sink.subscribe, sink.room, () => undefined);
