import { describe, expect, it } from "vitest";
import {
  busiestFloor,
  floorSummaries,
  hasCapacity,
  nextAlarmAt,
  pickFloor,
} from "../../services/floors";

describe("pickFloor", () => {
  it("opens floor 1 when nothing exists", () => {
    expect(pickFloor([], 80)).toBe(1);
  });

  it("picks the lowest floor with space", () => {
    const floors = [
      { floor: 1, count: 80 },
      { floor: 2, count: 10 },
      { floor: 3, count: 79 },
    ];
    expect(pickFloor(floors, 80)).toBe(2);
  });

  it("returns floor 1 again once it has space", () => {
    expect(pickFloor([{ floor: 1, count: 79 }], 80)).toBe(1);
  });

  it("skips full floors and opens the next one when all are full", () => {
    expect(
      pickFloor(
        [
          { floor: 1, count: 80 },
          { floor: 2, count: 80 },
        ],
        80,
      ),
    ).toBe(3);
  });
});

describe("hasCapacity", () => {
  it("treats unlisted floors as empty", () => {
    expect(hasCapacity([], 4, 80)).toBe(true);
  });

  it("refuses floors at capacity", () => {
    const floors = [{ floor: 2, count: 80 }];
    expect(hasCapacity(floors, 2, 80)).toBe(false);
    expect(hasCapacity(floors, 1, 80)).toBe(true);
  });
});

describe("busiestFloor", () => {
  it("defaults to floor 1 when empty", () => {
    expect(busiestFloor([])).toBe(1);
    expect(busiestFloor([{ floor: 2, count: 0 }])).toBe(1);
  });

  it("picks the highest count and the lowest floor on ties", () => {
    expect(
      busiestFloor([
        { floor: 1, count: 3 },
        { floor: 2, count: 9 },
        { floor: 3, count: 9 },
      ]),
    ).toBe(2);
  });
});

describe("nextAlarmAt", () => {
  it("waits for the timeout after the oldest heartbeat", () => {
    expect(nextAlarmAt(1_000, 2_000, 120_000)).toBe(121_000);
  });

  it("never schedules in the past", () => {
    expect(nextAlarmAt(0, 500_000, 120_000)).toBe(501_000);
  });
});

describe("floorSummaries", () => {
  it("always lists the first three floors and sorts by floor", () => {
    expect(floorSummaries([], 80).map((entry) => entry.roomId)).toEqual([
      "floor-1",
      "floor-2",
      "floor-3",
    ]);
    expect(
      floorSummaries(
        [
          { floor: 3, count: 7 },
          { floor: 2, count: 80 },
        ],
        80,
      ).map((entry) => [entry.roomId, entry.online]),
    ).toEqual([
      ["floor-1", 0],
      ["floor-2", 80],
      ["floor-3", 7],
    ]);
  });
});
