import { DurableObject } from "cloudflare:workers";
import {
  FLOOR_CAPACITY,
  type FloorsResponse,
  floorNumber,
  floorRoomId,
  MIN_VISIBLE_FLOORS,
  type RoomId,
  VIP_CAPACITY_PER_FLOOR,
} from "@afteroffice/core";
import {
  busiestFloor,
  countVipsByFloor,
  floorSummaries,
  hasCapacity,
  pickFloor,
  pickVipFloor,
} from "../../services/floors";
import { isLocked, recordFailure } from "../../services/vip";
import {
  FloorCounts,
  HandleRooms,
  SessionOwners,
  type TokenPlacement,
  TokenRooms,
  VipGrants,
} from "./storage";

export type Stats = { online: number; floors: number };

export type PlacementChange = { tokenHash: string; handle: string; vip: boolean };

export type HandleChanges = {
  released: readonly PlacementChange[];
  held: readonly PlacementChange[];
};

export type Placement = { roomId: RoomId; vip: boolean };

export type VipGrant = { roomId: RoomId; target: RoomId };

export class Directory extends DurableObject {
  private readonly floors: FloorCounts;
  private readonly tokens: TokenRooms;
  private readonly handles: HandleRooms;
  private readonly sessions: SessionOwners;
  private readonly vips: VipGrants;

  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    this.floors = new FloorCounts(ctx.storage.kv);
    this.tokens = new TokenRooms(ctx.storage.kv);
    this.handles = new HandleRooms(ctx.storage.kv);
    this.sessions = new SessionOwners(ctx.storage.kv);
    this.vips = new VipGrants(ctx.storage.kv);
  }

  vipLocked(tokenHash: string, now: number): boolean {
    return isLocked(this.vips.attempts(tokenHash), now);
  }

  recordVipFailure(tokenHash: string, now: number): void {
    this.vips.setAttempts(tokenHash, recordFailure(this.vips.attempts(tokenHash), now));
  }

  grantVip(tokenHash: string): VipGrant | null {
    this.vips.grant(tokenHash);
    const placement = this.tokens.get(tokenHash);
    if (placement === null) {
      return null;
    }
    const hasSpot =
      placement.vip ||
      (this.vipCounts().get(floorNumber(placement.roomId)) ?? 0) < VIP_CAPACITY_PER_FLOOR;
    const target = hasSpot
      ? placement.roomId
      : floorRoomId(
          pickVipFloor(
            this.floors.list(),
            this.vipCounts(),
            FLOOR_CAPACITY,
            VIP_CAPACITY_PER_FLOOR,
          ),
        );
    this.tokens.set(tokenHash, { ...placement, vip: true });
    return { roomId: placement.roomId, target };
  }

  claimSession(tokenHash: string, sessionId: string): boolean {
    const owner = this.sessions.get(sessionId);
    if (owner === null) {
      this.sessions.set(sessionId, tokenHash);
      return true;
    }
    return owner === tokenHash;
  }

  releaseSession(sessionId: string): void {
    this.sessions.release(sessionId);
  }

  assign(tokenHash: string, handle: string): Placement {
    const known = this.tokens.get(tokenHash);
    if (known !== null) {
      if (known.handle !== handle) {
        this.handles.release(known.handle);
        this.handles.set(handle, known.roomId);
        this.tokens.set(tokenHash, { ...known, handle });
      }
      return { roomId: known.roomId, vip: known.vip };
    }
    const vip = this.vips.has(tokenHash);
    const floor = vip
      ? pickVipFloor(this.floors.list(), this.vipCounts(), FLOOR_CAPACITY, VIP_CAPACITY_PER_FLOOR)
      : pickFloor(this.floors.list(), FLOOR_CAPACITY);
    this.floors.increment(floor);
    const roomId = floorRoomId(floor);
    this.place(tokenHash, { roomId, handle, vip });
    return { roomId, vip };
  }

  private vipCounts(): Map<number, number> {
    return countVipsByFloor(this.tokens.list());
  }

  private place(tokenHash: string, placement: TokenPlacement): void {
    this.tokens.set(tokenHash, placement);
    this.handles.set(placement.handle, placement.roomId);
  }

  report(
    roomId: RoomId,
    count: number,
    changes: HandleChanges = { released: [], held: [] },
  ): number {
    this.floors.setForRoom(roomId, count);
    for (const change of changes.released) {
      this.tokens.release(change.tokenHash);
      this.handles.release(change.handle);
    }
    for (const change of changes.held) {
      this.place(change.tokenHash, { roomId, handle: change.handle, vip: change.vip });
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

  hasRoom(roomId: RoomId, vip: boolean): boolean {
    const floor = floorNumber(roomId);
    if (!hasCapacity(this.floors.list(), floor, FLOOR_CAPACITY)) {
      return false;
    }
    return !vip || (this.vipCounts().get(floor) ?? 0) < VIP_CAPACITY_PER_FLOOR;
  }

  placementOf(tokenHash: string): TokenPlacement | null {
    return this.tokens.get(tokenHash);
  }

  roomOf(tokenHash: string): RoomId | null {
    return this.tokens.get(tokenHash)?.roomId ?? null;
  }

  roomOfHandle(handle: string): RoomId | null {
    return this.handles.get(handle);
  }
}
