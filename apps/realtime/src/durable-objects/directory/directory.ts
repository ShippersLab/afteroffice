import { DurableObject } from "cloudflare:workers";
import {
  FLOOR_CAPACITY,
  type FloorsResponse,
  floorNumber,
  floorRoomId,
  MIN_VISIBLE_FLOORS,
  type RoomId,
} from "@afteroffice/core";
import { busiestFloor, floorSummaries, hasCapacity, pickFloor } from "../../services/floors";
import { FloorCounts, HandleRooms } from "./storage";

export type Stats = { online: number; floors: number };

export type HandleChanges = {
  released: readonly string[];
  held: readonly string[];
};

export class Directory extends DurableObject {
  private readonly floors: FloorCounts;
  private readonly handles: HandleRooms;

  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    this.floors = new FloorCounts(ctx.storage.kv);
    this.handles = new HandleRooms(ctx.storage.kv);
  }

  assign(handle: string): RoomId {
    const known = this.handles.get(handle);
    if (known !== null) {
      return known;
    }
    const floor = pickFloor(this.floors.list(), FLOOR_CAPACITY);
    this.floors.increment(floor);
    const roomId = floorRoomId(floor);
    this.handles.set(handle, roomId);
    return roomId;
  }

  report(
    roomId: RoomId,
    count: number,
    changes: HandleChanges = { released: [], held: [] },
  ): number {
    this.floors.setForRoom(roomId, count);
    for (const handle of changes.released) {
      this.handles.release(handle);
    }
    for (const handle of changes.held) {
      this.handles.set(handle, roomId);
    }
    return this.online();
  }

  online(): number {
    return this.floors.list().reduce((total, entry) => total + entry.count, 0);
  }

  stats(): Stats {
    const rows = this.floors.list();
    return {
      online: rows.reduce((total, entry) => total + entry.count, 0),
      floors: Math.max(1, rows.length),
    };
  }

  summary(): FloorsResponse {
    return {
      online: this.online(),
      floors: floorSummaries(this.floors.list(), FLOOR_CAPACITY),
    };
  }

  busiest(): RoomId {
    return floorRoomId(busiestFloor(this.floors.list()));
  }

  hasFloor(roomId: RoomId): boolean {
    const floor = floorNumber(roomId);
    return floor <= MIN_VISIBLE_FLOORS || this.floors.list().some((entry) => entry.floor === floor);
  }

  hasRoom(roomId: RoomId): boolean {
    return hasCapacity(this.floors.list(), floorNumber(roomId), FLOOR_CAPACITY);
  }

  roomOf(handle: string): RoomId | null {
    return this.handles.get(handle);
  }
}
