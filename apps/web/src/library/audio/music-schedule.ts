export type Voice = "kick" | "clap" | "hat" | "bass" | "stab" | "lead";

export type ScheduledNote = {
  voice: Voice;
  time: number;
  frequency: number;
  duration: number;
};

export const BPM = 126;
export const STEP_SECONDS = 60 / BPM / 4;
export const STEPS_PER_BAR = 16;
export const BARS_PER_LOOP = 16;
export const LOOP_SECONDS = STEP_SECONDS * STEPS_PER_BAR * BARS_PER_LOOP;

type Chord = { root: number; intervals: readonly number[] };

const DEFAULT_CHORD: Chord = { root: 110, intervals: [0, 3, 7] };
const CHORDS: Chord[] = [
  DEFAULT_CHORD,
  { root: 87.31, intervals: [0, 4, 7] },
  { root: 130.81, intervals: [0, 4, 7] },
  { root: 98, intervals: [0, 4, 7] },
];
const BARS_PER_CHORD = 4;
const BARS_PER_PHRASE = 8;
const BREAK_BAR = 7;
const BUILD_BAR = 15;

const KICK_STEPS = [0, 4, 8, 12];
const CLAP_STEPS = [4, 12];
const BUILD_STEPS = [8, 9, 10, 11, 12, 13, 14, 15];
const CLOSED_HAT_STEPS = [2, 10];
const OPEN_HAT_STEPS = [6, 14];
const STAB_STEPS = [2, 10];
const LEAD_STEPS = [3, 6, 11, 14];
const BASS_PATTERN = [
  { step: 0, length: 2, octave: 0 },
  { step: 3, length: 1, octave: 1 },
  { step: 6, length: 2, octave: 0 },
  { step: 8, length: 1, octave: 0 },
  { step: 10, length: 2, octave: 1 },
  { step: 14, length: 1, octave: 0 },
];
const LEAD_PHRASES = [
  [0, 3, 7, 10, 7, 3, 12, 10],
  [12, 10, 7, 5, 7, 10, 12, 15],
];

const ratio = (semitones: number): number => 2 ** (semitones / 12);

const chordAt = (bar: number): Chord =>
  CHORDS[Math.floor(bar / BARS_PER_CHORD) % CHORDS.length] ?? DEFAULT_CHORD;

const leadSemitone = (bar: number, index: number): number => {
  const phrase = LEAD_PHRASES[Math.floor(bar / BARS_PER_PHRASE) % LEAD_PHRASES.length] ?? [];
  const position = ((bar % BARS_PER_PHRASE) * LEAD_STEPS.length + index) % phrase.length;
  return phrase[position] ?? 0;
};

const barNotes = (bar: number): ScheduledNote[] => {
  const chord = chordAt(bar);
  const at = (step: number) => (bar * STEPS_PER_BAR + step) * STEP_SECONDS;
  const isBreak = bar === BREAK_BAR;
  const notes: ScheduledNote[] = [];

  if (!isBreak) {
    for (const step of KICK_STEPS) {
      notes.push({ voice: "kick", time: at(step), frequency: 150, duration: 0.2 });
    }
    for (const step of CLAP_STEPS) {
      notes.push({ voice: "clap", time: at(step), frequency: 1200, duration: 0.08 });
    }
    for (const step of CLOSED_HAT_STEPS) {
      notes.push({ voice: "hat", time: at(step), frequency: 9000, duration: STEP_SECONDS * 0.4 });
    }
    for (const step of OPEN_HAT_STEPS) {
      notes.push({ voice: "hat", time: at(step), frequency: 9000, duration: STEP_SECONDS * 1.8 });
    }
    for (const { step, length, octave } of BASS_PATTERN) {
      notes.push({
        voice: "bass",
        time: at(step),
        frequency: chord.root * 2 ** octave,
        duration: STEP_SECONDS * length * 0.9,
      });
    }
    for (const step of STAB_STEPS) {
      for (const interval of chord.intervals) {
        notes.push({
          voice: "stab",
          time: at(step),
          frequency: chord.root * 2 * ratio(interval),
          duration: STEP_SECONDS * 1.2,
        });
      }
    }
  }

  LEAD_STEPS.forEach((step, index) => {
    notes.push({
      voice: "lead",
      time: at(step),
      frequency: chord.root * 4 * ratio(leadSemitone(bar, index)),
      duration: STEP_SECONDS * 1.6,
    });
  });

  if (bar === BUILD_BAR) {
    BUILD_STEPS.forEach((step, index) => {
      notes.push({
        voice: "clap",
        time: at(step),
        frequency: 800 + index * 170,
        duration: STEP_SECONDS * 0.8,
      });
    });
  }

  return notes;
};

export const buildLoopSchedule = (): ScheduledNote[] =>
  Array.from({ length: BARS_PER_LOOP }, (_, bar) => barNotes(bar)).flat();
