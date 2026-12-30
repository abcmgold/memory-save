"use client";
/* eslint-disable @next/next/no-img-element -- private photos use signed URLs */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { CheckIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { api, ApiError } from "@/lib/api-client";
import { formatEventAt } from "@/lib/format-date";
import { MAX_ALBUM_ENTRIES, msg } from "@/lib/messages";
import type { Entry, Page } from "@/lib/types";

/** Pick any number of my own entries, newest first; the ones already inside are marked and locked. */
export function AddEntriesSheet({ albumId, inAlbum, onClose }: { albumId: string; inAlbum: string[]; onClose: () => void }) {
  const router = useRouter();
  const [items, setItems] = useState<Entry[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined); // undefined: nothing loaded yet
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const inside = new Set(inAlbum);
  const room = MAX_ALBUM_ENTRIES - inAlbum.length;

  useEffect(() => {
    const el = sentinel.current;
    if (!el || cursor === null || loading || failed) return;
    const io = new IntersectionObserver(
      async ([hit]) => {
        if (!hit.isIntersecting) return;
        io.disconnect();
        setLoading(true);
        try {
          const page = await api<Page<Entry>>(
            `/api/entries?scope=mine${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
          );
          setItems((prev) => [...prev, ...page.items]);
          setCursor(page.nextCursor);
        } catch {
          setFailed(true);
        } finally {
          setLoading(false);
        }
      },
      { root: scroller.current, rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, loading, failed]);

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else if (next.size >= room) return setError(msg.albumFull);
    else next.add(id);
    setError(null);
    setSelected(next);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/albums/${albumId}/entries`, { body: { entryIds: [...selected] } });
      router.refresh();
      onClose();
    } catch (err) {
      setBusy(false);
      setError(err instanceof ApiError ? err.message : msg.internal);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Thêm bài cũ">
      <div ref={scroller} className="-mx-1 flex h-[56dvh] flex-col gap-2 overflow-y-auto overscroll-contain px-1 pb-1">
        {items.map((e) => {
          const locked = inside.has(e.id);
          const on = selected.has(e.id);
          const heading = e.title ?? e.body ?? (e.kind === "quick" ? "Khoảnh khắc" : "Ảnh");
          return (
            <button
              key={e.id}
              type="button"
              role="checkbox"
              aria-checked={locked || on}
              disabled={locked}
              onClick={() => toggle(e.id)}
              className={`flex min-h-16 shrink-0 items-center gap-3 rounded-[14px] border-2 border-ink p-2 text-left ${on ? "bg-lavender" : "bg-white"} disabled:opacity-60`}
            >
              {e.photos[0] && (
                <img
                  src={e.photos[0].thumbUrl}
                  alt=""
                  loading="lazy"
                  className="h-12 w-12 shrink-0 rounded-lg border-2 border-ink bg-[#ebe4d6] object-cover"
                />
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-extrabold">{heading}</span>
                <span className="truncate text-xs font-medium text-muted">
                  {formatEventAt(e.eventAt)}
                  {locked ? " · Đã có trong album" : ""}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-ink ${locked || on ? "bg-ink text-white" : "bg-white"}`}
              >
                {(locked || on) && <CheckIcon size={14} />}
              </span>
            </button>
          );
        })}
        {cursor === null && items.length === 0 && (
          <p className="py-8 text-center text-sm font-semibold text-body">Bạn chưa có bài nhật ký nào.</p>
        )}
        {failed && (
          <button type="button" onClick={() => setFailed(false)} className="py-3 text-sm font-extrabold underline">
            Không tải được. Thử lại
          </button>
        )}
        {cursor !== null && !failed && (
          <div ref={sentinel} className="py-3 text-center text-sm font-medium text-muted">
            Đang tải…
          </div>
        )}
      </div>
      <FormError message={error} />
      <Button size="lg" onClick={submit} disabled={busy || selected.size === 0}>
        {busy ? "Đang thêm…" : selected.size ? `Thêm ${selected.size} bài` : "Chọn bài để thêm"}
      </Button>
    </Sheet>
  );
}
