"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonClass } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { PenIcon, PlusIcon, XIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { api, ApiError } from "@/lib/api-client";
import { msg } from "@/lib/messages";
import type { AlbumOption, AudienceInput, UserRef } from "@/lib/types";
import { AddEntriesSheet } from "./AddEntriesSheet";
import { AlbumForm } from "./AlbumForm";

export function EditAlbumButton(props: {
  album: AlbumOption & { audience: AudienceInput };
  friends: UserRef[];
  onlyMeCount: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 items-center gap-1.5 justify-self-end rounded-xl border-2 border-ink bg-butter px-4 text-sm font-extrabold shadow-brutal"
      >
        <PenIcon size={16} /> Sửa
      </button>
      {open && <AlbumForm {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

export function AddEntriesButton({ albumId, inAlbum }: { albumId: string; inAlbum: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("secondary", "md", "px-2!")}>
        <PlusIcon size={18} /> Thêm bài cũ
      </button>
      {open && <AddEntriesSheet albumId={albumId} inAlbum={inAlbum} onClose={() => setOpen(false)} />}
    </>
  );
}

/** One DELETE behind a confirmation sheet. */
function ConfirmSheet({
  title,
  detail,
  confirm,
  path,
  onDone,
  onClose,
}: {
  title: string;
  detail: string;
  confirm: string;
  path: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run() {
    setBusy(true);
    setError(null);
    try {
      await api(path, { method: "DELETE" });
      onDone();
    } catch (err) {
      setBusy(false);
      setError(err instanceof ApiError ? err.message : msg.internal);
    }
  }
  return (
    <Sheet open onClose={onClose} title={title}>
      <p className="mb-1.5 text-sm leading-normal text-body">{detail}</p>
      <FormError message={error} />
      <Button variant="danger" size="lg" onClick={run} disabled={busy}>
        {busy ? "Đang xử lý…" : confirm}
      </Button>
      <Button variant="secondary" size="lg" onClick={onClose} disabled={busy}>
        Giữ lại
      </Button>
    </Sheet>
  );
}

export function RemoveEntryButton({ albumId, entryId, name }: { albumId: string; entryId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Bỏ “${name}” khỏi album`}
        className="flex h-11 w-11 shrink-0 items-center justify-center self-center rounded-full"
      >
        <XIcon size={18} />
      </button>
      {open && (
        <ConfirmSheet
          title="Bỏ bài khỏi album?"
          detail={`“${name}” vẫn còn nguyên trong Nhật ký của bạn.`}
          confirm="Bỏ khỏi album"
          path={`/api/albums/${albumId}/entries/${entryId}`}
          onDone={() => {
            setOpen(false);
            router.refresh();
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function DeleteAlbumButton({ album, count }: { album: AlbumOption; count: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" className="mt-1.5 text-danger" onClick={() => setOpen(true)}>
        Xóa album
      </Button>
      {open && (
        <ConfirmSheet
          title={`Xóa album “${album.title}”?`}
          detail={count ? `Chỉ album bị xóa. ${count} bài và mọi ảnh bên trong vẫn còn trong Nhật ký.` : "Album này đang trống."}
          confirm="Xóa album"
          path={`/api/albums/${album.id}`}
          onDone={() => {
            router.replace("/albums");
            router.refresh();
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
