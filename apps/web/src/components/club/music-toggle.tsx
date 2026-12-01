import { MUSIC } from "../../content/club";
import { useMusic } from "../../hooks/use-music";

export const MusicToggle = () => {
  const { on, toggle } = useMusic();
  return (
    <button
      aria-label={on ? MUSIC.on : MUSIC.off}
      className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-line bg-panel/80 px-2.5 font-mono text-[11px] text-muted backdrop-blur-sm transition-colors duration-200 ease-out hover:border-cyan hover:text-cyan pointer-coarse:h-11 pointer-coarse:text-xs"
      onClick={toggle}
      type="button"
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${on ? "bg-magenta shadow-glow-magenta" : "bg-muted"}`}
      />
      {on ? MUSIC.on : MUSIC.off}
    </button>
  );
};
