import { buildLoopSchedule, LOOP_SECONDS, type ScheduledNote, type Voice } from "./music-schedule";

const VOLUME = 0.18;
const LOOKAHEAD_SECONDS = 0.3;
const TICK_MS = 100;
const START_DELAY_SECONDS = 0.05;

type AudioContextConstructor = typeof AudioContext;

const audioContextConstructor = (): AudioContextConstructor | undefined =>
  window.AudioContext ??
  (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;

const PEAKS: Record<Voice, number> = {
  kick: 0.9,
  clap: 0.25,
  hat: 0.08,
  bass: 0.4,
  stab: 0.12,
  lead: 0.2,
};

const WAVES: Record<Voice, OscillatorType> = {
  kick: "sine",
  clap: "square",
  hat: "square",
  bass: "sawtooth",
  stab: "square",
  lead: "square",
};

const sweep = (context: AudioContext, when: number, duration: number): BiquadFilterNode => {
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 8;
  filter.frequency.setValueAtTime(350, when);
  filter.frequency.exponentialRampToValueAtTime(2200, when + duration * 0.7);
  return filter;
};

const playNote = (
  context: AudioContext,
  destination: AudioNode,
  note: ScheduledNote,
  when: number,
): void => {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const filter = note.voice === "bass" ? sweep(context, when, note.duration) : undefined;
  oscillator.type = WAVES[note.voice];
  oscillator.frequency.setValueAtTime(note.frequency, when);
  if (note.voice === "kick") {
    oscillator.frequency.exponentialRampToValueAtTime(45, when + note.duration);
  }
  gain.gain.setValueAtTime(PEAKS[note.voice], when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + note.duration);
  oscillator.connect(filter ?? gain);
  filter?.connect(gain);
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
