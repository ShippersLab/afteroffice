import { useState } from "react";
import { HOW_TO_JOIN } from "../../content/club";
import { HERO } from "../../content/hero";
import { HOW_IT_WORKS } from "../../content/how-it-works";
import { Button } from "../ui/button";
import { MusicToggle } from "./music-toggle";

const SHOW_AFTER_ENTRANCE = "animate-rise [animation-delay:2200ms]";

export const ClubIntro = ({ compact }: { compact: boolean }) => {
  const [open, setOpen] = useState(true);

  return (
    <div
      className={`pointer-events-auto absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 flex flex-col items-start gap-2 sm:bottom-4 sm:left-4 ${compact ? "max-sm:hidden" : ""}`}
    >
      <h1 className="sr-only">{HERO.title}</h1>
      {open ? (
        <aside
          className={`${SHOW_AFTER_ENTRANCE} w-[min(20rem,calc(100vw-1.5rem))] rounded-lg border border-line bg-panel/85 p-4 backdrop-blur-md`}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="font-display text-lg leading-tight font-bold tracking-[-0.02em] text-ivory">
              {HERO.titleLead} <span className="text-magenta">{HERO.titleAccent}</span>
            </p>
            <button
              aria-label={HOW_TO_JOIN.close}
              className="cursor-pointer rounded-sm px-1.5 font-mono text-xs text-muted transition-colors duration-200 ease-out hover:text-cyan pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              onClick={() => setOpen(false)}
              type="button"
            >
              X
            </button>
          </div>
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
      ) : null}
      <div className="flex items-center gap-2">
        <MusicToggle />
        {open ? null : (
          <button
            className="inline-flex h-8 cursor-pointer items-center rounded-md border border-line bg-panel/80 px-2.5 font-mono text-[11px] text-muted backdrop-blur-sm transition-colors duration-200 ease-out hover:border-cyan hover:text-cyan pointer-coarse:h-11 pointer-coarse:text-xs"
            onClick={() => setOpen(true)}
            type="button"
          >
            {HOW_TO_JOIN.open}
          </button>
        )}
      </div>
    </div>
  );
};
