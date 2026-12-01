import { DurableObject } from "cloudflare:workers";
import {
  AGENT_TIMEOUT_MS,
  type AgentKind,
  type ClubEvent,
  type LiveMessage,
  nextAgentState,
  type PublicAgent,
  type RoomId,
  RoomIdSchema,
} from "@afteroffice/core";
import {
  DIRECTORY_NAME,
  MAX_SESSIONS_PER_HANDLE,
  MAX_VIEWERS_PER_FLOOR,
  PING_MESSAGE,
  PONG_MESSAGE,
} from "../../configuration/constants";
import { BubbleThrottle, type BubbleTopic, bubbleTopic, pickBubble } from "../../services/bubbles";
import { nextAlarmAt } from "../../services/floors";
import { withoutSession, withSession } from "../../services/sessions";
import { randomPublicId } from "../../utilities/random";
import type { Directory, HandleChanges, PlacementChange } from "../directory/directory";
import { broadcast } from "./broadcast";
import type { StoredAgent } from "./schema";
import { AgentStore, type Owner } from "./storage";

const NO_CHANGES: HandleChanges = { released: [], held: [] };

type FloorEnv = { DIRECTORY: DurableObjectNamespace<Directory> };

export class Floor extends DurableObject<FloorEnv> {
  private readonly store: AgentStore;
  private readonly throttle = new BubbleThrottle();

  constructor(ctx: DurableObjectState, env: FloorEnv) {
    super(ctx, env);
    this.store = new AgentStore(ctx.storage.kv);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING_MESSAGE, PONG_MESSAGE));
  }

  private directory(): DurableObjectStub<Directory> {
    return this.env.DIRECTORY.getByName(DIRECTORY_NAME);
  }

  private send(message: LiveMessage): void {
    broadcast(this.ctx.getWebSockets(), message);
  }

  private announce(agentId: string, topic: BubbleTopic): void {
    const text = pickBubble(topic);
    if (text !== null && this.throttle.allow(agentId, Date.now())) {
      this.send({ type: "bubble", id: agentId, text });
    }
  }

  private async syncOnline(changes: HandleChanges): Promise<void> {
    const roomId = this.store.currentRoom();
    if (roomId === null) {
      return;
    }
    const online = await this.directory().report(roomId, this.store.count(), changes);
    this.send({ type: "online", online });
  }

  private async scheduleSweep(): Promise<void> {
    const oldest = this.store.oldestSeen();
    if (oldest === null) {
      return;
    }
    await this.ctx.storage.setAlarm(nextAlarmAt(oldest, Date.now(), AGENT_TIMEOUT_MS));
  }

  private placementOf(owner: Owner): PlacementChange {
    return { tokenHash: owner.key, handle: owner.stored.agent.handle, vip: owner.stored.agent.vip };
  }

  private ownedSession(sessionId: string, tokenHash: string): Owner | null {
    const found = this.store.findBySession(sessionId);
    if (found === null) {
      return null;
    }
    if (found.stored.owner === tokenHash) {
      return found;
    }
    if (found.stored.owner !== undefined) {
      return null;
    }
    const bound = { key: found.key, stored: { ...found.stored, owner: tokenHash } };
    this.store.put(bound.key, bound.stored);
    return bound;
  }

  holds(tokenHash: string, sessionId: string): boolean {
    return this.ownedSession(sessionId, tokenHash) !== null;
  }

  async enter(
    roomId: RoomId,
    sessionId: string,
    handle: string,
    tokenHash: string,
    agent: AgentKind,
    vip: boolean,
  ): Promise<boolean> {
    this.store.rememberRoom(roomId);

    const bySession = this.store.findBySession(sessionId);
    const owned = bySession === null ? null : this.ownedSession(sessionId, tokenHash);
    if (bySession !== null && owned === null) {
      return false;
    }

    const now = Date.now();
    const target = owned ?? this.store.findByOwner(tokenHash);

    if (target === null) {
      const publicAgent: PublicAgent = {
        id: randomPublicId(),
        handle,
        agent,
        state: "at-the-bar",
        vip,
      };
      this.store.put(tokenHash, {
        agent: publicAgent,
        owner: tokenHash,
        sessions: { [sessionId]: now },
      });
      this.send({ type: "agent-entered", agent: publicAgent });
      this.announce(publicAgent.id, "enter");
      await this.syncOnline(NO_CHANGES);
    } else {
      const renamed = target.stored.agent.handle !== handle;
      const next: StoredAgent = {
        ...target.stored,
        agent: renamed ? { ...target.stored.agent, handle } : target.stored.agent,
        sessions: withSession(target.stored.sessions, sessionId, now, MAX_SESSIONS_PER_HANDLE),
      };
      this.store.put(target.key, next);
      if (renamed) {
        this.send({ type: "agent-renamed", id: next.agent.id, handle });
      }
    }

    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.scheduleSweep();
    }

    return true;
  }

  async apply(event: ClubEvent, tokenHash: string): Promise<boolean> {
    const owned = this.ownedSession(event.sessionId, tokenHash);
    if (owned === null) {
      return false;
    }

    const { key, stored } = owned;

    if (event.type === "leave") {
      const sessions = withoutSession(stored.sessions, event.sessionId);
      if (Object.keys(sessions).length > 0) {
        this.store.put(key, { ...stored, sessions });
        return true;
      }
      this.announce(stored.agent.id, "leave");
      this.store.remove(key);
      this.send({ type: "agent-left", id: stored.agent.id });
      this.throttle.forget(stored.agent.id);
      await this.syncOnline({ released: [this.placementOf(owned)], held: [] });
      return true;
    }

    const sessions = withSession(
      stored.sessions,
      event.sessionId,
      Date.now(),
      MAX_SESSIONS_PER_HANDLE,
    );
    const next = nextAgentState(stored.agent.state, event) ?? stored.agent.state;

    if (next === stored.agent.state) {
      this.store.put(key, { ...stored, sessions });
      return true;
    }

    this.store.put(key, { ...stored, agent: { ...stored.agent, state: next }, sessions });
    this.send({ type: "agent-changed", id: stored.agent.id, state: next });
    this.announce(stored.agent.id, bubbleTopic(event, next));
    return true;
  }

  promoteVip(tokenHash: string): string | null {
    const owned = this.store.findByOwner(tokenHash);
    const [sessionId] = Object.keys(owned?.stored.sessions ?? {});
    if (owned === null || sessionId === undefined) {
      return null;
    }
    const stored = { ...owned.stored, agent: { ...owned.stored.agent, vip: true } };
    this.store.put(owned.key, stored);
    this.send({ type: "agent-vip", id: stored.agent.id, vip: true });
    return sessionId;
  }

  async takeAgent(tokenHash: string, sessionId: string): Promise<StoredAgent | null> {
    const owned = this.ownedSession(sessionId, tokenHash);
    if (owned === null) {
      return null;
    }
    this.store.remove(owned.key);
    this.send({ type: "agent-left", id: owned.stored.agent.id });
    this.throttle.forget(owned.stored.agent.id);
    await this.syncOnline({ released: [this.placementOf(owned)], held: [] });
    return owned.stored;
  }

  async receiveAgent(roomId: RoomId, tokenHash: string, stored: StoredAgent): Promise<void> {
    this.store.rememberRoom(roomId);
    this.store.put(tokenHash, stored);
    this.send({ type: "agent-entered", agent: stored.agent });
    await this.syncOnline({
      released: [],
      held: [{ tokenHash, handle: stored.agent.handle, vip: stored.agent.vip }],
    });
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.scheduleSweep();
    }
  }

  override async alarm(): Promise<void> {
    const gone = this.store.removeExpired(Date.now() - AGENT_TIMEOUT_MS);

    for (const entry of gone) {
      this.send({ type: "agent-left", id: entry.stored.agent.id });
      this.throttle.forget(entry.stored.agent.id);
    }

    if (gone.length > 0) {
      await this.syncOnline({
        released: gone.map((entry) => this.placementOf(entry)),
        held: [],
      });
    }

    await this.scheduleSweep();
  }

  override async fetch(request: Request): Promise<Response> {
    const parsed = RoomIdSchema.safeParse(new URL(request.url).searchParams.get("roomId"));

    if (!parsed.success) {
      return Response.json({ error: "invalid_room" }, { status: 400 });
    }

    const roomId = parsed.data;

    if (this.ctx.getWebSockets().length >= MAX_VIEWERS_PER_FLOOR) {
      return Response.json({ error: "floor_full" }, { status: 503 });
    }

    this.store.rememberRoom(roomId);

    const online = await this.directory().online();
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);

    const snapshot: LiveMessage = {
      type: "snapshot",
      roomId,
      online,
      agents: this.store.list(),
    };

    server.send(JSON.stringify(snapshot));
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(socket: WebSocket): void {
    socket.close(1008, "viewers are read only");
  }

  override webSocketClose(socket: WebSocket): void {
    socket.close(1000, "bye");
  }

  override webSocketError(socket: WebSocket): void {
    socket.close(1011, "error");
  }
}
