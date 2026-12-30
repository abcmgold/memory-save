"use client";
/* eslint-disable @next/next/no-img-element -- private photos use signed URLs */

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, IconButton } from "@/components/ui/Button";
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon, XIcon } from "@/components/ui/icons";
import { CARD_MS, cardTilt, initPlayer, PHOTO_TIMEOUT_MS, playerReducer, visibleCards } from "@/lib/album-player";
import { formatEventAt } from "@/lib/format-date";
import type { AlbumItem } from "@/lib/types";

const PRELOAD = 2;
/** Neighbouring cards never sit exactly on top of each other, so the ones below stay partly visible. */
const OFFSETS = ["0px, 0px", "14px, -12px", "-14px, 10px", "10px, 14px", "-12px, -12px"];

const TEXT_TONES = ["bg-butter", "bg-mint", "bg-sky", "bg-pink", "bg-lavender"];

async function decode(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return src;
}

/** Direct URL first; then the access-checked route, which also covers a page left open past the URL's lifetime. */
async function loadPhoto(item: AlbumItem): Promise<string | null> {
  if (!item.photo) return null;
  try {
    return await decode(item.photo.displayUrl);
  } catch {
    return decode(`/api/photos/${item.photo.id}/display`).catch(() => null);
  }
}

function PlayerCard({
  item,
  src,
  tone,
  className = "",
  style,
}: {
  item: AlbumItem;
  src: string | null;
  tone: string;
  className?: string;
  style: React.CSSProperties;
}) {
  const text = item.title ?? item.excerpt;
  return (
    <article
      style={style}
      className={`absolute flex aspect-[4/5] max-h-full w-[min(78%,44dvh)] flex-col rounded-2xl border-[2.5px] border-ink bg-white p-2.5 shadow-brutal-lg ${className}`}
    >
      {src ? (
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border-2 border-ink bg-[#ebe4d6]">
          <img src={src} alt={text ?? "Ảnh trong album"} className="h-full w-full object-cover" />
          {item.photoCount > 1 && (
            <span className="absolute top-2 right-2 rounded-md border-2 border-ink bg-white px-1.5 text-xs font-extrabold">
              {item.photoCount} ảnh
            </span>
          )}
        </div>
      ) : (
        <div className={`flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden rounded-xl border-2 border-ink p-4 ${tone}`}>
          <p className="line-clamp-4 text-xl leading-snug font-black wrap-anywhere">
            {text ?? "Khoảnh khắc"}
          </p>
          {item.title && item.excerpt && (
            <p className="line-clamp-5 text-sm leading-relaxed font-medium wrap-anywhere text-body">{item.excerpt}</p>
          )}
        </div>
      )}
      <div className="flex shrink-0 flex-col items-center gap-0.5 pt-2 text-center">
        <span className="text-xs font-extrabold text-muted">{formatEventAt(item.eventAt)}</span>
        {src && text && <span className="line-clamp-2 text-[15px] leading-snug font-bold wrap-anywhere">{text}</span>}
      </div>
    </article>
  );
}

/** Full-screen slideshow: entries drop onto the pile one after another (006 US3). */
export function AlbumPlayer({ albumId, title, items }: { albumId: string; title: string; items: AlbumItem[] }) {
  const router = useRouter();
  const [state, dispatch] = useReducer(playerReducer, items.length, initPlayer);
  const [srcs, setSrcs] = useState<Record<string, string | null>>({});
  const [lifted, setLifted] = useState<number | null>(null); // card being taken off after "previous"
  const cache = useRef(new Map<string, Promise<string | null>>());
  const { index, phase, paused } = state;
  const running = phase !== "ended" && !paused;

  const load = useCallback((item: AlbumItem) => {
    let p = cache.current.get(item.id);
    if (!p) {
      p = loadPhoto(item).then((src) => {
        setSrcs((s) => ({ ...s, [item.id]: src }));
        return src;
      });
      cache.current.set(item.id, p);
    }
    return p;
  }, []);

  // The next card drops only when its photo can be painted, or after the time limit as a text card.
  useEffect(() => {
    if (phase !== "loading") return;
    let live = true;
    const ready = () => live && dispatch({ type: "ready", index });
    const timer = setTimeout(ready, PHOTO_TIMEOUT_MS);
    load(items[index]).then(ready);
    items.slice(index + 1, index + 1 + PRELOAD).forEach(load);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [index, phase, items, load]);

  useEffect(() => {
    if (phase !== "playing" || paused) return;
    const timer = setTimeout(() => dispatch({ type: "elapsed", index }), CARD_MS);
    return () => clearTimeout(timer);
  }, [index, phase, paused]);

  const close = useCallback(() => router.replace(`/albums/${albumId}`), [router, albumId]);
  const next = useCallback(() => {
    setLifted(null);
    dispatch({ type: "next" });
  }, []);
  const prev = useCallback(() => {
    if (phase === "playing" && index > 0) setLifted(index);
    dispatch({ type: "prev" });
  }, [phase, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault(); // on a focused button, space already presses that button
        dispatch({ type: "toggle" });
      }
    };
    const onHide = () => document.hidden && dispatch({ type: "pause" });
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [close, next, prev]);

  // Nobody touches the screen while watching: keep it on where the browser allows it.
  useEffect(() => {
    if (!running || !("wakeLock" in navigator)) return;
    let released = false;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock.request("screen").then(
      (l) => {
        if (released) l.release().catch(() => {});
        else lock = l;
      },
      () => {}, // refused, e.g. battery saver
    );
    return () => {
      released = true;
      lock?.release().catch(() => {});
    };
  }, [running]);

  const cards = visibleCards(state);
  const shown = (cards.at(-1) ?? -1) + 1;
  const place = (i: number): React.CSSProperties => ({
    transform: `translate(${OFFSETS[i % OFFSETS.length]}) rotate(${cardTilt(items[i].id)}deg)`,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Xem lại album ${title}`}
      className="fixed inset-0 z-40 mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-cream bg-[radial-gradient(var(--color-dot)_1.2px,transparent_1.4px)] bg-size-[20px_20px]"
    >
      <header className="flex shrink-0 flex-col gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 truncate text-[17px] font-extrabold">{title}</h1>
          <span className="shrink-0 text-sm font-bold tabular-nums">
            {shown}/{items.length}
          </span>
          <IconButton aria-label="Đóng" onClick={close}>
            <XIcon size={20} />
          </IconButton>
        </div>
        <div
          role="progressbar"
          aria-label="Tiến độ"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={shown}
          className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white"
        >
          <div className="h-full bg-peach transition-[width] duration-300" style={{ width: `${(shown / items.length) * 100}%` }} />
        </div>
      </header>

      {/* Tap anywhere on the pile to pause; the labelled button below does the same for keyboards and screen readers */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-6" onClick={() => dispatch({ type: "toggle" })}>
        {cards.length === 0 && <p className="text-sm font-semibold text-muted">Đang tải ảnh…</p>}
        {cards.map((i) => (
          <PlayerCard
            key={items[i].id}
            item={items[i]}
            src={srcs[items[i].id] ?? null}
            tone={TEXT_TONES[i % TEXT_TONES.length]}
            style={place(i)}
            className={state.dropping && i === index ? "animate-card-drop" : ""}
          />
        ))}
        {lifted !== null && lifted > index && (
          <div className="pointer-events-none absolute inset-0 flex animate-card-lift items-center justify-center p-6" onAnimationEnd={() => setLifted(null)}>
            <PlayerCard
              item={items[lifted]}
              src={srcs[items[lifted].id] ?? null}
              tone={TEXT_TONES[lifted % TEXT_TONES.length]}
              style={place(lifted)}
            />
          </div>
        )}
        {phase === "ended" && (
          <div className="absolute inset-0 flex items-center justify-center bg-cream/70 p-8" onClick={(e) => e.stopPropagation()}>
            <div className="flex w-full max-w-[300px] flex-col gap-3 rounded-2xl border-[2.5px] border-ink bg-white p-5 text-center shadow-brutal-lg">
              <p className="text-lg font-black">Hết album rồi</p>
              <p className="text-sm font-medium text-muted">{items.length} bài trong “{title}”</p>
              <Button autoFocus onClick={() => dispatch({ type: "restart" })}>
                Xem lại từ đầu
              </Button>
              <Button variant="secondary" onClick={close}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {shown > 0 && `Bài ${shown} trên ${items.length}: ${items[shown - 1].title ?? items[shown - 1].excerpt ?? "Ảnh"}`}
      </p>

      <div className="flex shrink-0 items-center justify-center gap-6 px-4 pt-2 pb-[max(20px,env(safe-area-inset-bottom))]">
        <IconButton aria-label="Bài trước" onClick={prev} disabled={index === 0 && phase !== "ended"} className="h-12! w-12!">
          <ChevronLeftIcon size={22} />
        </IconButton>
        <IconButton
          aria-label={paused ? "Chạy tiếp" : "Tạm dừng"}
          onClick={() => dispatch({ type: "toggle" })}
          disabled={phase === "ended"}
          tone="bg-peach"
          className="h-16! w-16!"
        >
          {paused ? <PlayIcon size={28} /> : <PauseIcon size={28} />}
        </IconButton>
        <IconButton aria-label="Bài sau" onClick={next} disabled={phase === "ended"} className="h-12! w-12!">
          <ChevronRightIcon size={22} />
        </IconButton>
      </div>
    </div>
  );
}
