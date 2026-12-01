export type Voice = "bass" | "arp" | "kick";

export type ScheduledNote = {
  voice: Voice;
  time: number;
  frequency: number;
  duration: number;
};

export const STEP_SECONDS = 0.25;
export const STEPS_PER_LOOP = 16;
export const LOOP_SECONDS = STEP_SECONDS * STEPS_PER_LOOP;

const BASS_ROOTS = [110, 87.31, 130.81, 98];
const ARP_SEMITONES = [0, 7, 12, 16];
const KICK_FREQUENCY = 120;

const ratio = (semitones: number): number => 2 ** (semitones / 12);

export const buildLoopSchedule = (): ScheduledNote[] => {
  const notes: ScheduledNote[] = [];
  for (let step = 0; step < STEPS_PER_LOOP; step++) {
    const time = step * STEP_SECONDS;
    const root = BASS_ROOTS[Math.floor(step / 4)] ?? BASS_ROOTS[0] ?? 110;
    const arp = ARP_SEMITONES[step % ARP_SEMITONES.length] ?? 0;
    if (step % 2 === 0) {
      notes.push({ voice: "bass", time, frequency: root, duration: STEP_SECONDS * 1.6 });
    }
    notes.push({
      voice: "arp",
      time,
      frequency: root * 2 * ratio(arp),
      duration: STEP_SECONDS * 0.9,
    });
    if (step % 4 === 0) {
      notes.push({ voice: "kick", time, frequency: KICK_FREQUENCY, duration: 0.2 });
    }
  }
  return notes;
};
