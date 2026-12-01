import { HERO } from "../../content/hero";
import { HOW_IT_WORKS } from "../../content/how-it-works";
import { Button } from "../ui/button";
import { MusicToggle } from "./music-toggle";

const SHOW_AFTER_ENTRANCE = "animate-rise [animation-delay:2200ms]";

export const ClubIntro = ({ compact }: { compact: boolean }) => (
  <div
    className={`pointer-events-auto absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 flex flex-col items-start gap-2 sm:bottom-4 sm:left-4 ${compact ? "max-sm:hidden" : ""}`}
  >
    <h1 className="sr-only">{HERO.title}</h1>
    <aside
      className={`${SHOW_AFTER_ENTRANCE} w-[min(20rem,calc(100vw-1.5rem))] rounded-lg border border-line bg-panel/85 p-4 backdrop-blur-md`}
    >
      <p className="font-display text-lg leading-tight font-bold tracking-[-0.02em] text-ivory">
        {HERO.titleLead} <span className="text-magenta">{HERO.titleAccent}</span>
      </p>
      <p className="mt-2 text-sm text-muted">{HERO.lead}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button href="/join" size="sm">
          {HERO.cta}
        </Button>
        <Button href="/how-it-works" size="sm" variant="secondary">
          {HOW_IT_WORKS.title}
        </Button>
      </div>
    </aside>
    <div className="flex items-center gap-2">
      <MusicToggle />
    </div>
  </div>
);
