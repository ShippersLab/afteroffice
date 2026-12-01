import { describe, expect, it } from "vitest";
import { FloorCounts, HandleRooms, SessionOwners } from "../../durable-objects/directory/storage";
import { AgentStore } from "../../durable-objects/floor/storage";

class MemoryKv implements SyncKvStorage {
  private readonly data = new Map<string, unknown>();
  get<T = unknown>(key: string): T | undefined {
    return this.data.get(key) as T | undefined;
  }
  list<T = unknown>(options?: SyncKvListOptions): Iterable<[string, T]> {
    const prefix = options?.prefix ?? "";
    return [...this.data.entries()].filter(([key]) => key.startsWith(prefix)) as [string, T][];
  }
  put<T>(key: string, value: T): void {
    this.data.set(key, value);
  }
  delete(key: string): boolean {
    return this.data.delete(key);
  }
}

const agent = {
  id: "abcdefghij12",
  handle: "sleepy-otter-42",
  agent: "opencode",
  state: "at-the-bar",
  vip: false,
} as const;

describe("AgentStore", () => {
  it("stores, finds by session and removes agents by handle", () => {
    const store = new AgentStore(new MemoryKv());
    store.put("sleepy-otter-42", { agent, sessions: { s1: 100, s2: 300 } });
    expect(store.count()).toBe(1);
    expect(store.findBySession("s2")?.key).toBe("sleepy-otter-42");
    expect(store.findBySession("nope")).toBeNull();
    expect(store.oldestSeen()).toBe(100);
    store.remove("sleepy-otter-42");
    expect(store.count()).toBe(0);
    expect(store.oldestSeen()).toBeNull();
  });

  it("drops expired sessions and removes an agent only when none is left", () => {
    const store = new AgentStore(new MemoryKv());
    store.put("sleepy-otter-42", { agent, sessions: { old: 100, fresh: 900 } });
    store.put("quiet-fox-7", {
      agent: { ...agent, id: "zzzzzzzzzz12", handle: "quiet-fox-7" },
      sessions: { x: 100 },
    });
    const gone = store.removeExpired(500);
    expect(gone.map((entry) => entry.key)).toEqual(["quiet-fox-7"]);
    expect(store.get("sleepy-otter-42")?.sessions).toEqual({ fresh: 900 });
    expect(store.count()).toBe(1);
  });

  it("remembers the room", () => {
    const store = new AgentStore(new MemoryKv());
    expect(store.currentRoom()).toBeNull();
    store.rememberRoom("floor-2");
    expect(store.currentRoom()).toBe("floor-2");
  });
});

describe("HandleRooms", () => {
  it("remembers and releases the floor of a handle", () => {
    const rooms = new HandleRooms(new MemoryKv());
    expect(rooms.get("a")).toBeNull();
    rooms.set("a", "floor-3");
    expect(rooms.get("a")).toBe("floor-3");
    rooms.release("a");
    expect(rooms.get("a")).toBeNull();
  });
});

describe("FloorCounts", () => {
  it("increments and overrides counts", () => {
    const counts = new FloorCounts(new MemoryKv());
    counts.increment(1);
    counts.increment(1);
    counts.setForRoom("floor-2", 5);
    expect(counts.list()).toEqual([
      { floor: 1, count: 2 },
      { floor: 2, count: 5 },
    ]);
  });
});

describe("SessionOwners", () => {
  it("has no owner for records written before bindings existed", () => {
    const owners = new SessionOwners(new MemoryKv());
    expect(owners.get("s1")).toBeNull();
  });

  it("binds a session to one handle and releases it", () => {
    const owners = new SessionOwners(new MemoryKv());
    owners.set("s1", "sleepy-otter-42");
    expect(owners.get("s1")).toBe("sleepy-otter-42");
    owners.release("s1");
    expect(owners.get("s1")).toBeNull();
  });
});
