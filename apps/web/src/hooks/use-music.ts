import { useCallback, useEffect, useState } from "react";
import { startMusicLoop } from "../library/audio/music-player";

export const useMusic = () => {
  const [on, setOn] = useState(true);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (armed) {
      return undefined;
    }
    const arm = () => setArmed(true);
    window.addEventListener("pointerdown", arm, { once: true });
    window.addEventListener("keydown", arm, { once: true });
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, [armed]);

  useEffect(() => (on && armed ? startMusicLoop() : undefined), [on, armed]);

  const toggle = useCallback(() => setOn((value) => !value), []);

  return { on, toggle };
};
