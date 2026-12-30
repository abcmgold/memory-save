"use client";

import { useId, useState } from "react";
import { AlbumIcon } from "@/components/ui/icons";
import { msg } from "@/lib/messages";
import type { AlbumOption } from "@/lib/types";

/** State of the optional album field; drops an album the server says is gone, so the rest of the post survives. */
export function useAlbumChoice(albums: AlbumOption[], initial: string | null = null) {
  const [options, setOptions] = useState(albums);
  const [albumId, setAlbumId] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  return {
    albumId,
    fieldProps: {
      options,
      value: albumId,
      error,
      onChange: (id: string | null) => {
        setAlbumId(id);
        setError(null);
      },
    },
    /** Call with the `albumId` field error of a failed post (or undefined). */
    onRejected: (message: string | undefined) => {
      setError(message ?? null);
      if (message !== msg.albumGone) return;
      setOptions((list) => list.filter((a) => a.id !== albumId));
      setAlbumId(null);
    },
  };
}

/** "Which album?" for the post forms; hidden while the user has no album. */
export function AlbumSelect({
  options,
  value,
  error,
  onChange,
  compact = false,
}: {
  options: AlbumOption[];
  value: string | null;
  error: string | null;
  onChange: (id: string | null) => void;
  /** no visible label (quick-post review screen) */
  compact?: boolean;
}) {
  const id = useId();
  if (options.length === 0 && !error) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={compact ? "sr-only" : "text-sm font-extrabold"}>
        Album
      </label>
      {options.length > 0 && (
        <span className="relative flex min-w-0 items-center">
          <AlbumIcon size={18} className="pointer-events-none absolute left-3.5" />
          <select
            id={id}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value || null)}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-err` : undefined}
            className={`w-full min-w-0 truncate rounded-xl border-2 border-ink pr-3 pl-10 text-base font-semibold text-ink ${compact ? "h-11" : "h-12"} ${value ? "bg-lavender" : "bg-white"}`}
          >
            <option value="">Không vào album nào</option>
            {options.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </span>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
