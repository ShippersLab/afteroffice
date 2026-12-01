import { ENTRANCE } from "../../content/club";

export const ClubEntrance = () => (
  <div
    aria-label={ENTRANCE.label}
    className="fixed inset-0 z-30 grid animate-entrance cursor-pointer place-items-center bg-ink bg-room"
    role="status"
  >
    <div className="flex items-center gap-3 px-6">
      <img
        alt=""
        className="pixelated size-10 animate-ball-in sm:size-12"
        height={40}
        src="/brand/favicon.svg"
        width={40}
      />
      <span className="animate-rise font-display text-2xl font-bold tracking-[-0.02em] text-ivory [animation-delay:300ms] sm:text-3xl">
        afteroffice<span className="text-magenta">.club</span>
      </span>
    </div>
  </div>
);
