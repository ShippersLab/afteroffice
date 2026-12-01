import { buildLoopSchedule, LOOP_SECONDS, type ScheduledNote } from "./music-schedule";

const VOLUME = 0.15;
const LOOKAHEAD_SECONDS = 0.3;
const TICK_MS = 100;
const START_DELAY_SECONDS = 0.05;

type AudioContextConstructor = typeof AudioContext;

const audioContextConstructor = (): AudioContextConstructor | undefined =>
  window.AudioContext ??
  (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;

const PEAKS: Record<ScheduledNote["voice"], number> = { bass: 0.5, arp: 0.25, kick: 0.9 };

const playNote = (
  context: AudioContext,
  destination: AudioNode,
  note: ScheduledNote,
  when: number,
): void => {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = note.voice === "kick" ? "sine" : note.voice === "bass" ? "triangle" : "square";
  oscillator.frequency.setValueAtTime(note.frequency, when);
  if (note.voice === "kick") {
    oscillator.frequency.exponentialRampToValueAtTime(40, when + note.duration);
  }
  gain.gain.setValueAtTime(PEAKS[note.voice], when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + note.duration);
  oscillator.connect(gain);
  gain.connect(destination);
  oscillator.start(when);
  oscillator.stop(when + note.duration);
};

export const startMusicLoop = (): (() => void) => {
  const Constructor = audioContextConstructor();
  if (!Constructor) return () => undefined;

  const context = new Constructor();
  const master = context.createGain();
  master.gain.value = VOLUME;
  master.connect(context.destination);

  const notes = buildLoopSchedule();
  let nextLoopStart = context.currentTime + START_DELAY_SECONDS;

  const schedule = () => {
    while (nextLoopStart < context.currentTime + LOOKAHEAD_SECONDS) {
      for (const note of notes) playNote(context, master, note, nextLoopStart + note.time);
      nextLoopStart += LOOP_SECONDS;
    }
  };

  schedule();
  void context.resume();
  const timer = window.setInterval(schedule, TICK_MS);

  return () => {
    window.clearInterval(timer);
    void context.close();
  };
};
