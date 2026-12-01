import { useCallback, useEffect, useState } from "react";
import { startMusicLoop } from "../library/audio/music-player";

export const useMusic = () => {
  const [on, setOn] = useState(false);

  useEffect(() => (on ? startMusicLoop() : undefined), [on]);

  const toggle = useCallback(() => setOn((value) => !value), []);

  return { on, toggle };
};
