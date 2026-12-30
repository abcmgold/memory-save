// Pure state of the album slideshow — 006 data-model.md › Trạng thái trình chiếu, research R7.

/** How long a card stays on top, counted from the moment it starts to drop (FR-A10). */
export const CARD_MS = 3_000;
/** A photo slower than this is shown as a text card so the show goes on. */
export const PHOTO_TIMEOUT_MS = 8_000;
const STACK = 5;

export type PlayerState = {
  total: number;
  index: number;
  /** loading: the photo of `index` is not ready yet, so the stack still ends at the previous card */
  phase: "loading" | "playing" | "ended";
  paused: boolean;
  /** the top card has just been dealt (not reached by going back), so it drops in */
  dropping: boolean;
};

export type PlayerAction =
  | { type: "ready"; index: number }
  | { type: "elapsed"; index: number }
  | { type: "next" | "prev" | "toggle" | "pause" | "restart" };

export function initPlayer(total: number): PlayerState {
  return { total, index: 0, phase: "loading", paused: false, dropping: false };
}

function advance(s: PlayerState): PlayerState {
  return s.index + 1 >= s.total ? { ...s, phase: "ended", paused: false, dropping: false } : { ...s, index: s.index + 1, phase: "loading" };
}

export function playerReducer(s: PlayerState, a: PlayerAction): PlayerState {
  switch (a.type) {
    case "ready":
      return s.phase === "loading" && a.index === s.index ? { ...s, phase: "playing", dropping: true } : s;
    case "elapsed":
      return s.phase === "playing" && !s.paused && a.index === s.index ? advance(s) : s;
    case "next":
      return s.phase === "ended" ? s : advance(s);
    case "prev":
      if (s.phase === "ended") return { ...s, phase: "playing", dropping: false };
      return s.index === 0 ? s : { ...s, index: s.index - 1, phase: "playing", dropping: false };
    case "toggle":
      return s.phase === "ended" ? s : { ...s, paused: !s.paused };
    case "pause":
      return s.phase === "ended" || s.paused ? s : { ...s, paused: true };
    case "restart":
      return initPlayer(s.total);
  }
}

/** Indexes of the cards on the table, bottom to top. */
export function visibleCards(s: PlayerState): number[] {
  const top = s.phase === "loading" ? s.index - 1 : s.index;
  const from = Math.max(0, top - STACK + 1);
  return Array.from({ length: Math.max(0, top - from + 1) }, (_, i) => from + i);
}

/** Small tilt in degrees (-6…6), fixed per entry so a card never jumps when going back. */
export function cardTilt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 13) - 6;
}
