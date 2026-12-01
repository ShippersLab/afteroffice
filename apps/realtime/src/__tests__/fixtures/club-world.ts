import { DIRECTORY_NAME } from "../../configuration/constants";
import type { Env } from "../../configuration/env";
import { Directory } from "../../durable-objects/directory/directory";
import { Floor } from "../../durable-objects/floor/floor";

export type Message = {
  type: string;
  id?: string;
  online?: number;
  agent?: { id: string; handle: string; agent: string; state: string; vip: boolean };
};

export class MemoryKv implements SyncKvStorage {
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

export function namespace<T>(make: (name: string) => T) {
  const instances = new Map<string, T>();
  return {
    getByName(name: string): T {
      const existing = instances.get(name);
      if (existing !== undefined) {
        return existing;
      }
      const created = make(name);
      instances.set(name, created);
      return created;
    },
  };
}

export function makeWorld(vipHash?: string) {
  const messages: Message[] = [];
  const socket = {
    send: (payload: string) => messages.push(JSON.parse(payload) as Message),
    close: () => undefined,
  };
  const state = () =>
    ({
      storage: {
        kv: new MemoryKv(),
        getAlarm: async () => null,
        setAlarm: async () => undefined,
      },
      getWebSockets: () => [socket],
      setWebSocketAutoResponse: () => undefined,
    }) as never;

  const directory = namespace(() => new Directory(state(), {} as never));
  const floors = namespace(() => new Floor(state(), { DIRECTORY: directory } as never));

  const env = {
    HYPERDRIVE: { connectionString: "postgresql://x:x@127.0.0.1:1/x" },
    EVENTS_LIMITER: { limit: async () => ({ success: true }) },
    VIP_LIMITER: { limit: async () => ({ success: true }) },
    VIP_INVITE_HASH: vipHash,
    DIRECTORY: directory,
    FLOOR: floors,
  } as unknown as Env;

  return { env, messages, directory: directory.getByName(DIRECTORY_NAME) };
}

export const executionCtx = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
};
