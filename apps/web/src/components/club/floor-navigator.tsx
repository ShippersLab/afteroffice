import { floorName } from "@afteroffice/club-engine/floors";
import { floorNumber, type RoomId } from "@afteroffice/core";
import { useState } from "react";
import { FLOORS } from "../../content/floors";
import { useCurrentRoom } from "../../hooks/use-current-room";
import { useFloors } from "../../hooks/use-floors";
import { selectFloor } from "../../library/realtime/floor-param";
import { adjacentFloor, isFull, withCurrentFloor } from "../../library/realtime/floors";
import type { MessageSink } from "../../library/realtime/message-sink";

const ARROW =
  "grid size-9 cursor-pointer place-items-center rounded-sm border border-line bg-velvet text-ivory transition-colors duration-200 ease-out hover:border-cyan hover:text-cyan disabled:cursor-default disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ivory pointer-coarse:size-11";

const Chevron = ({ up }: { up: boolean }) => (
  <svg
    aria-hidden="true"
    className="size-4"
    fill="none"
    shapeRendering="crispEdges"
    stroke="currentColor"
    strokeWidth="3"
    viewBox="0 0 16 16"
  >
    <path d={up ? "M3 10l5-5 5 5" : "M3 6l5 5 5-5"} />
  </svg>
);

const go = (roomId: RoomId | undefined) => {
  if (roomId) selectFloor(roomId);
};

export const FloorNavigator = ({ sink, online }: { sink: MessageSink; online: number }) => {
  const current = useCurrentRoom(sink);
  const floors = withCurrentFloor(useFloors(current), current, online);
  const [open, setOpen] = useState(false);
  const up = adjacentFloor(floors, current, 1);
  const down = adjacentFloor(floors, current, -1);

  if (!current) return null;

  return (
    <nav
      aria-label={FLOORS.panel}
      className="pointer-events-auto absolute right-3 z-10 flex animate-rise flex-col items-end gap-1 max-sm:top-14 sm:right-4 sm:bottom-4"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      {open ? (
        <ul className="max-h-60 w-52 overflow-y-auto rounded-md border border-line bg-panel/95 p-1 backdrop-blur-md max-sm:order-2">
          {floors.toReversed().map((floor) => {
            const number = floorNumber(floor.roomId);
            const { short } = floorName(number);
            const active = floor.roomId === current;
            return (
              <li key={floor.roomId}>
                <button
                  aria-current={active ? "true" : undefined}
                  aria-label={FLOORS.enter(number, short)}
                  className={`flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 text-left font-mono text-xs transition-colors duration-200 ease-out hover:bg-velvet pointer-coarse:min-h-11 ${
                    active
                      ? "bg-velvet text-magenta"
                      : isFull(floor)
                        ? "text-muted/60"
                        : "text-ivory"
                  }`}
                  onClick={() => {
                    go(floor.roomId);
                    setOpen(false);
                  }}
                  type="button"
                >
                  <span>{FLOORS.named(number, short)}</span>
                  <span title={FLOORS.online(floor.online, floor.capacity)}>
                    {isFull(floor) ? FLOORS.full : `${floor.online}/${floor.capacity}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="flex items-center gap-1 rounded-md border border-line bg-panel/85 p-1 backdrop-blur-md">
        <button
          aria-label={FLOORS.down}
          className={ARROW}
          disabled={!down}
          onClick={() => go(down)}
          type="button"
        >
          <Chevron up={false} />
        </button>
        <button
          aria-expanded={open}
          aria-label={open ? FLOORS.hideList : FLOORS.list}
          className="min-h-9 min-w-24 cursor-pointer rounded-sm px-2 font-mono text-xs text-ivory transition-colors duration-200 ease-out hover:text-cyan pointer-coarse:min-h-11"
          onClick={() => setOpen((value) => !value)}
          type="button"
        >
          {FLOORS.named(floorNumber(current), floorName(floorNumber(current)).short)}
        </button>
        <button
          aria-label={FLOORS.up}
          className={ARROW}
          disabled={!up}
          onClick={() => go(up)}
          type="button"
        >
          <Chevron up />
        </button>
      </div>
    </nav>
  );
};
