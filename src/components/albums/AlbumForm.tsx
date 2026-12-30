"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AudiencePicker } from "@/components/camera/AudiencePicker";
import { Button } from "@/components/ui/Button";
import { FormError, TextField } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { api, ApiError } from "@/lib/api-client";
import { MAX_ALBUM_TITLE, msg } from "@/lib/messages";
import type { AlbumOption, AudienceInput, UserRef } from "@/lib/types";

/** Create or edit an album: name + who may open it. Mount it to open, unmount to close. */
export function AlbumForm({
  album,
  friends,
  onlyMeCount = 0,
  onClose,
}: {
  album?: AlbumOption & { audience: AudienceInput };
  friends: UserRef[];
  /** entries inside that nobody else can see (FR-A22) */
  onlyMeCount?: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(album?.title ?? "");
  const [audience, setAudience] = useState<AudienceInput>(album?.audience ?? { mode: "private", userIds: [] });
  // "All friends" is a snapshot at save time, so a plain rename must not send (and so refresh) the audience.
  const [audienceTouched, setAudienceTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const shared = audience.mode === "friends" || !!audience.userIds?.length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const body = { title, ...(!album || audienceTouched ? { audience } : {}) };
    try {
      const res = album
        ? await api<{ album: AlbumOption }>(`/api/albums/${album.id}`, { method: "PATCH", body })
        : await api<{ album: AlbumOption }>("/api/albums", { body });
      if (album) {
        router.refresh();
        onClose();
      } else {
        router.push(`/albums/${res.album.id}`);
        router.refresh();
      }
    } catch (err) {
      setBusy(false);
      const f = err instanceof ApiError ? err.fields : undefined;
      setFields(f ?? {});
      setError(f?.title ? null : (f?.audience ?? (err instanceof ApiError ? err.message : msg.internal)));
    }
  }

  return (
    <Sheet open onClose={onClose} title={album ? "Sửa album" : "Tạo album"}>
      <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-4">
        <TextField
          label="Tên album"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={MAX_ALBUM_TITLE}
          placeholder="Ví dụ: Đà Lạt 2026"
          error={fields.title}
        />
        <section aria-labelledby="album-aud" className="flex min-w-0 flex-col gap-2">
          <h3 id="album-aud" className="text-sm font-extrabold">
            Ai được xem album?
          </h3>
          <AudiencePicker
            value={audience}
            onChange={(v) => {
              setAudience(v);
              setAudienceTouched(true);
            }}
            friends={friends}
          />
          {shared && (
            <p className="rounded-xl border-2 border-ink bg-butter px-3 py-2 text-[13px] font-semibold">
              Bạn bè chỉ xem được những bài đã chia sẻ cho họ.
              {onlyMeCount > 0 && ` Album có ${onlyMeCount} bài đang để “Chỉ mình tôi”, họ sẽ không thấy.`}
            </p>
          )}
        </section>
        <FormError message={error} />
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Đang lưu…" : album ? "Lưu" : "Tạo album"}
        </Button>
      </form>
    </Sheet>
  );
}

/** Button that opens the "new album" sheet. */
export function CreateAlbumButton({
  friends,
  className,
  children,
}: {
  friends: UserRef[];
  className: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && <AlbumForm friends={friends} onClose={() => setOpen(false)} />}
    </>
  );
}
