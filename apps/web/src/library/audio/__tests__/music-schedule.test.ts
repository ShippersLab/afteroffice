import { describe, expect, it } from "vitest";
import {
  BARS_PER_LOOP,
  BPM,
  buildLoopSchedule,
  LOOP_SECONDS,
  type ScheduledNote,
  STEP_SECONDS,
  STEPS_PER_BAR,
} from "../music-schedule";

const BAR_SECONDS = STEP_SECONDS * STEPS_PER_BAR;
const BREAK_BAR = 7;
const BUILD_BAR = 15;

const barOf = (time: number) => Math.floor(time / BAR_SECONDS + 1e-9);
const stepOf = (time: number) => Math.round((time - barOf(time) * BAR_SECONDS) / STEP_SECONDS);

const inBar = (notes: ScheduledNote[], bar: number) =>
  notes.filter((note) => barOf(note.time) === bar);

const leadFrequencies = (notes: ScheduledNote[], bar: number) =>
  inBar(notes, bar)
    .filter((note) => note.voice === "lead")
    .map((note) => note.frequency);

describe("buildLoopSchedule", () => {
  const notes = buildLoopSchedule();
  const voice = (name: ScheduledNote["voice"]) => notes.filter((note) => note.voice === name);

  it("runs at 124 to 128 BPM over 16 bars", () => {
    expect(BPM).toBeGreaterThanOrEqual(124);
    expect(BPM).toBeLessThanOrEqual(128);
    expect(LOOP_SECONDS).toBeCloseTo(BARS_PER_LOOP * BAR_SECONDS);
  });

  it("keeps every note inside one loop with positive pitch and length", () => {
    for (const note of notes) {
      expect(note.time).toBeGreaterThanOrEqual(0);
      expect(note.time).toBeLessThan(LOOP_SECONDS);
      expect(note.frequency).toBeGreaterThan(0);
      expect(note.duration).toBeGreaterThan(0);
    }
  });

  it("plays a four on the floor kick in every bar except the break", () => {
    expect(voice("kick")).toHaveLength(4 * (BARS_PER_LOOP - 1));
    expect(
      inBar(notes, 0)
        .filter((note) => note.voice === "kick")
        .map((note) => stepOf(note.time)),
    ).toEqual([0, 4, 8, 12]);
  });

  it("puts claps on beats 2 and 4", () => {
    const claps = inBar(notes, 0).filter((note) => note.voice === "clap");
    expect(claps.map((note) => stepOf(note.time))).toEqual([4, 12]);
  });

  it("puts closed and open hi-hats on the offbeats", () => {
    const hats = inBar(notes, 0).filter((note) => note.voice === "hat");
    expect(hats.map((note) => stepOf(note.time)).toSorted((a, b) => a - b)).toEqual([2, 6, 10, 14]);
    const open = hats.filter((note) => note.duration > STEP_SECONDS);
    expect(open.map((note) => stepOf(note.time))).toEqual([6, 14]);
  });

  it("varies the bassline octaves and note lengths", () => {
    const bass = inBar(notes, 0).filter((note) => note.voice === "bass");
    expect(bass).toHaveLength(6);
    expect(new Set(bass.map((note) => note.frequency)).size).toBe(2);
    expect(new Set(bass.map((note) => note.duration)).size).toBe(2);
  });

  it("plays a three note stab chord on the offbeats", () => {
    const stabs = inBar(notes, 0).filter((note) => note.voice === "stab");
    expect(stabs).toHaveLength(6);
    expect(new Set(stabs.map((note) => stepOf(note.time)))).toEqual(new Set([2, 10]));
  });

  it("changes the lead melody every 8 bars", () => {
    expect(leadFrequencies(notes, 0)).toHaveLength(4);
    expect(leadFrequencies(notes, 0)).not.toEqual(leadFrequencies(notes, 8));
    expect(leadFrequencies(notes, 0)).toEqual(leadFrequencies(notes, 2));
  });

  it("drops the drums and bass in the break", () => {
    const breakNotes = inBar(notes, BREAK_BAR).map((note) => note.voice);
    expect(breakNotes).not.toContain("kick");
    expect(breakNotes).not.toContain("bass");
    expect(breakNotes).not.toContain("hat");
    expect(breakNotes).toContain("lead");
  });

  it("builds up with a clap roll in the last bar", () => {
    const rolls = inBar(notes, BUILD_BAR)
      .filter((note) => note.voice === "clap" && note.frequency !== 1200)
      .map((note) => note.frequency);
    expect(rolls).toEqual([800, 970, 1140, 1310, 1480, 1650, 1820, 1990]);
  });

  it("returns the same schedule on every call", () => {
    expect(buildLoopSchedule()).toEqual(notes);
  });
});
