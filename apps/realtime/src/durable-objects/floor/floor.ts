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
import { hasSession, withoutSession, withSession } from "../../services/sessions";
import { randomPublicId } from "../../utilities/random";
import type { Directory, HandleChanges } from "../directory/directory";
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

  private adopt(handle: string, sessionId: string, now: number): StoredAgent | null {
    const owner = this.store.findBySession(sessionId);
    if (owner === null) {
      return null;
    }

    const target = this.store.get(handle);
    if (target === null) {
      const renamed = {
        ...owner.stored,
        agent: { ...owner.stored.agent, handle },
      };
      this.store.remove(owner.handle);
      this.store.put(handle, renamed);
      this.send({ type: "agent-renamed", id: renamed.agent.id, handle });
      return renamed;
    }

    const rest = withoutSession(owner.stored.sessions, sessionId);
    if (Object.keys(rest).length === 0) {
      this.store.remove(owner.handle);
      this.send({ type: "agent-left", id: owner.stored.agent.id });
      this.throttle.forget(owner.stored.agent.id);
    } else {
      this.store.put(owner.handle, { ...owner.stored, sessions: rest });
    }
    const merged = {
      ...target,
      sessions: withSession(target.sessions, sessionId, now, MAX_SESSIONS_PER_HANDLE),
    };
    this.store.put(handle, merged);
    return merged;
  }

  private movedFrom(before: Owner | null, handle: string): HandleChanges | null {
    if (before === null || before.handle === handle) {
      return null;
    }
    const released = this.store.get(before.handle) === null ? [before.handle] : [];
    return { released, held: [handle] };
  }

  async enter(
    roomId: RoomId,
    sessionId: string,
    handle: string,
    agent: AgentKind,
  ): Promise<boolean> {
    this.store.rememberRoom(roomId);

    const now = Date.now();
    const before = this.store.findBySession(sessionId);
    const stored = this.store.get(handle) ?? this.adopt(handle, sessionId, now);
    const moved = this.movedFrom(before, handle);

    if (stored === null) {
      const publicAgent: PublicAgent = {
        id: randomPublicId(),
        handle,
        agent,
        state: "at-the-bar",
        vip: false,
      };
      this.store.put(handle, {
        agent: publicAgent,
        sessions: { [sessionId]: now },
      });
      this.send({ type: "agent-entered", agent: publicAgent });
      this.announce(publicAgent.id, "enter");
    } else {
      this.store.put(handle, {
        ...stored,
        sessions: withSession(stored.sessions, sessionId, now, MAX_SESSIONS_PER_HANDLE),
      });
    }

    if (stored === null || moved !== null) {
      await this.syncOnline(moved ?? NO_CHANGES);
    }

    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.scheduleSweep();
    }

    return true;
  }

  async apply(event: ClubEvent, handle: string): Promise<boolean> {
    const now = Date.now();
    const before = this.store.findBySession(event.sessionId);
    const stored = this.store.get(handle) ?? this.adopt(handle, event.sessionId, now);
    const moved = this.movedFrom(before, handle);

    if (stored === null || !hasSession(stored.sessions, event.sessionId)) {
      return false;
    }

    if (moved !== null) {
      await this.syncOnline(moved);
    }

    if (event.type === "leave") {
      const sessions = withoutSession(stored.sessions, event.sessionId);
      if (Object.keys(sessions).length > 0) {
        this.store.put(handle, { ...stored, sessions });
        return true;
      }
      this.announce(stored.agent.id, "leave");
      this.store.remove(handle);
      this.send({ type: "agent-left", id: stored.agent.id });
      this.throttle.forget(stored.agent.id);
      await this.syncOnline({ released: [handle], held: [] });
      return true;
    }

    const sessions = withSession(stored.sessions, event.sessionId, now, MAX_SESSIONS_PER_HANDLE);
    const next = nextAgentState(stored.agent.state, event) ?? stored.agent.state;

    if (next === stored.agent.state) {
      this.store.put(handle, { ...stored, sessions });
      return true;
    }

    this.store.put(handle, {
      agent: { ...stored.agent, state: next },
      sessions,
    });
    this.send({ type: "agent-changed", id: stored.agent.id, state: next });
    this.announce(stored.agent.id, bubbleTopic(event, next));
    return true;
  }

  async takeAgent(handle: string, sessionId: string): Promise<StoredAgent | null> {
    const stored = this.store.get(handle);
    if (stored === null || !hasSession(stored.sessions, sessionId)) {
      return null;
    }
    this.store.remove(handle);
    this.send({ type: "agent-left", id: stored.agent.id });
    this.throttle.forget(stored.agent.id);
    await this.syncOnline({ released: [handle], held: [] });
    return stored;
  }

  async receiveAgent(roomId: RoomId, handle: string, stored: StoredAgent): Promise<void> {
    this.store.rememberRoom(roomId);
    this.store.put(handle, stored);
    this.send({ type: "agent-entered", agent: stored.agent });
    await this.syncOnline({ released: [], held: [handle] });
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
        released: gone.map((entry) => entry.handle),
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
