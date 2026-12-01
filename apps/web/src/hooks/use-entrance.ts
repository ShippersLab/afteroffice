import { useEffect, useState } from "react";
import { prefersReducedMotion } from "../utilities/reduced-motion";
import { hasFlag, setFlag } from "../utilities/session-flag";

export const ENTRANCE_MS = 2200;
export const ENTRANCE_REDUCED_MS = 900;
const FLAG = "afteroffice:entered";

export const useEntrance = (): boolean => {
  const [visible, setVisible] = useState(() => !hasFlag(FLAG));

  useEffect(() => {
    if (!visible) return;
    setFlag(FLAG);
    const skip = () => setVisible(false);
    const hold = prefersReducedMotion() ? ENTRANCE_REDUCED_MS : ENTRANCE_MS;
    const timer = window.setTimeout(skip, hold);
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, [visible]);

  return visible;
};
