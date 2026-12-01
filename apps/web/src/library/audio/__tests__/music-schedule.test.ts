import { describe, expect, it } from "vitest";
import { buildLoopSchedule, LOOP_SECONDS, STEP_SECONDS, STEPS_PER_LOOP } from "../music-schedule";

describe("buildLoopSchedule", () => {
  const notes = buildLoopSchedule();
  const voice = (name: string) => notes.filter((note) => note.voice === name);

  it("keeps every note inside one loop", () => {
    for (const note of notes) {
      expect(note.time).toBeGreaterThanOrEqual(0);
      expect(note.time).toBeLessThan(LOOP_SECONDS);
      expect(note.frequency).toBeGreaterThan(0);
      expect(note.duration).toBeGreaterThan(0);
    }
  });

  it("plays a kick on every quarter note", () => {
    expect(voice("kick").map((note) => note.time)).toEqual(
      [0, 1, 2, 3].map((beat) => beat * 4 * STEP_SECONDS),
    );
  });

  it("plays the bass on every second step with the bar root", () => {
    const bass = voice("bass");
    expect(bass).toHaveLength(STEPS_PER_LOOP / 2);
    expect(bass[0]).toEqual({
      voice: "bass",
      time: 0,
      frequency: 110,
      duration: STEP_SECONDS * 1.6,
    });
    expect(bass.at(-1)?.frequency).toBe(98);
  });

  it("plays one arpeggio note per step", () => {
    expect(voice("arp")).toHaveLength(STEPS_PER_LOOP);
  });

  it("returns the same schedule on every call", () => {
    expect(buildLoopSchedule()).toEqual(notes);
  });
});
