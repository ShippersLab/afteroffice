import type { FloorSummary, LiveMessage } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { parseFloorParam, withFloorParam } from "../floor-param";
import { adjacentFloor, isFull, parseFloorsResponse, withCurrentFloor } from "../floors";
import { createMessageSink } from "../message-sink";
import { buildFloorsUrl, buildLiveUrl } from "../realtime-url";

const floors: FloorSummary[] = [
  { roomId: "floor-2", online: 80, capacity: 80 },
  { roomId: "floor-1", online: 10, capacity: 80 },
];

describe("floors", () => {
  it("parses a valid response and rejects junk", () => {
    expect(parseFloorsResponse({ online: 90, floors })?.floors).toHaveLength(2);
    expect(parseFloorsResponse({ online: 1, floors: [] })).toBeUndefined();
    expect(parseFloorsResponse("nope")).toBeUndefined();
  });

  it("finds neighbors and detects full floors", () => {
    expect(adjacentFloor(floors, "floor-1", 1)).toBe("floor-2");
    expect(adjacentFloor(floors, "floor-1", -1)).toBeUndefined();
    expect(adjacentFloor(floors, "floor-9", 1)).toBeUndefined();
    expect(isFull(floors[0] as FloorSummary)).toBe(true);
  });

  it("adds the current floor when the list lacks it", () => {
    expect(withCurrentFloor(floors, "floor-3", 4).map((floor) => floor.roomId)).toEqual([
      "floor-1",
      "floor-2",
      "floor-3",
    ]);
  });
});

describe("floor url", () => {
  it("reads and writes the floor param", () => {
    expect(parseFloorParam("?floor=3")).toBe("floor-3");
    expect(parseFloorParam("?floor=0")).toBeUndefined();
    expect(parseFloorParam("?floor=abc")).toBeUndefined();
    expect(withFloorParam("?a=1", "floor-4")).toBe("?a=1&floor=4");
    expect(withFloorParam("?floor=4", undefined)).toBe("");
  });

  it("builds socket and floors urls", () => {
    expect(buildLiveUrl("https://rt.example.com", "floor-2")).toBe(
      "wss://rt.example.com/v1/live?roomId=floor-2",
    );
    expect(buildFloorsUrl("https://rt.example.com/x")).toBe("https://rt.example.com/v1/floors");
  });
});

describe("floor switching in the sink", () => {
  it("notifies on room change and replaces the tracked floor", () => {
    const sink = createMessageSink();
    const seen: LiveMessage[] = [];
    let notified = 0;
    sink.subscribe(() => {
      notified += 1;
    });
    sink.push({ type: "snapshot", roomId: "floor-1", online: 1, agents: [] });
    sink.push({ type: "snapshot", roomId: "floor-2", online: 0, agents: [] });
    sink.push({ type: "online", online: 3 });
    expect(notified).toBe(2);
    expect(sink.room()).toBe("floor-2");
    sink.attach({ apply: (message) => seen.push(message) });
    expect(seen).toEqual([{ type: "snapshot", roomId: "floor-2", online: 3, agents: [] }]);
  });
});
