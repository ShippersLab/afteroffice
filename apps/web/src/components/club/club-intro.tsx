import { HERO } from "../../content/hero";
import { MusicToggle } from "./music-toggle";

export const ClubIntro = ({ compact }: { compact: boolean }) => (
  <div
    className={`pointer-events-auto absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 sm:bottom-4 sm:left-4 ${compact ? "max-sm:hidden" : ""}`}
  >
    <h1 className="sr-only">{HERO.title}</h1>
    <MusicToggle />
  </div>
);
