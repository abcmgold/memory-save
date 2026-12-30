// 006-journal-albums US3 — data-model.md › Trạng thái trình chiếu
import { describe, expect, it } from "vitest";
import { cardTilt, initPlayer, playerReducer, visibleCards, type PlayerAction, type PlayerState } from "@/lib/album-player";

const run = (s: PlayerState, ...actions: PlayerAction[]) => actions.reduce(playerReducer, s);
const ready = (index: number): PlayerAction => ({ type: "ready", index });
const elapsed = (index: number): PlayerAction => ({ type: "elapsed", index });

describe("album player", () => {
  it("plays every entry in order, then ends", () => {
    let s = initPlayer(3);
    const shown: number[] = [];
    for (let i = 0; i < 3; i++) {
      s = run(s, ready(i));
      shown.push(visibleCards(s).at(-1)!);
      s = run(s, elapsed(i));
    }
    expect(shown).toEqual([0, 1, 2]);
    expect(s.phase).toBe("ended");
  });

  it("waits for the photo: no new card and no countdown before it is ready", () => {
    const s = run(initPlayer(3), ready(0), elapsed(0));
    expect(s).toMatchObject({ index: 1, phase: "loading" });
    expect(visibleCards(s)).toEqual([0]);
    expect(run(s, elapsed(1))).toEqual(s);
    expect(visibleCards(run(s, ready(1)))).toEqual([0, 1]);
  });

  it("ignores late events of a card that is no longer current", () => {
    const s = run(initPlayer(3), ready(0), { type: "next" });
    expect(run(s, elapsed(0), ready(0))).toEqual(s);
  });

  it("pauses, also while waiting for a photo, and resumes", () => {
    const paused = run(initPlayer(2), { type: "pause" }, ready(0));
    expect(paused).toMatchObject({ paused: true, phase: "playing", index: 0 });
    expect(run(paused, elapsed(0))).toEqual(paused);
    expect(run(paused, { type: "pause" })).toEqual(paused);
    expect(run(paused, { type: "toggle" }, elapsed(0)).index).toBe(1);
  });

  it("next and previous keep the paused state", () => {
    const s = run(initPlayer(3), ready(0), { type: "pause" }, { type: "next" }, ready(1));
    expect(s).toMatchObject({ index: 1, paused: true });
    expect(run(s, { type: "prev" })).toMatchObject({ index: 0, paused: true });
  });

  it("previous on the first card stays, next on the last card ends", () => {
    const first = run(initPlayer(2), ready(0));
    expect(run(first, { type: "prev" })).toEqual(first);
    const end = run(first, { type: "next" }, ready(1), { type: "next" });
    expect(end.phase).toBe("ended");
    expect(run(end, { type: "next" }, { type: "toggle" })).toEqual(end);
    expect(run(end, { type: "prev" })).toMatchObject({ index: 1, phase: "playing" });
  });

  it("going back lifts the top card: the one below is shown at once and does not drop again", () => {
    const s = run(initPlayer(3), ready(0), elapsed(0), ready(1));
    expect(s.dropping).toBe(true);
    const back = run(s, { type: "prev" });
    expect(back).toMatchObject({ index: 0, phase: "playing", dropping: false });
    expect(visibleCards(back)).toEqual([0]);
  });

  it("restarts from the first card, running", () => {
    const end = run(initPlayer(1), ready(0), { type: "pause" }, { type: "next" });
    expect(end.phase).toBe("ended");
    expect(run(end, { type: "restart" })).toEqual(initPlayer(1));
  });

  it("keeps only the top five cards", () => {
    let s = initPlayer(10);
    for (let i = 0; i < 8; i++) s = run(s, ready(i), elapsed(i));
    s = run(s, ready(8));
    expect(visibleCards(s)).toEqual([4, 5, 6, 7, 8]);
  });

  it("tilts each entry by a fixed small angle", () => {
    const ids = Array.from({ length: 50 }, (_, i) => `entry-${i}`);
    for (const id of ids) {
      expect(cardTilt(id)).toBe(cardTilt(id));
      expect(Math.abs(cardTilt(id))).toBeLessThanOrEqual(6);
    }
    expect(new Set(ids.map(cardTilt)).size).toBeGreaterThan(4);
  });
});
