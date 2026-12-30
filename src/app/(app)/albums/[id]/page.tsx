/* eslint-disable @next/next/no-img-element -- private photos use signed URLs */
import Link from "next/link";
import {
  AddEntriesButton,
  DeleteAlbumButton,
  EditAlbumButton,
  RemoveEntryButton,
} from "@/components/albums/AlbumActions";
import { Button, buttonClass, LinkButton } from "@/components/ui/Button";
import { ChevronLeftIcon, LockIcon, PenIcon, PlayIcon, UsersIcon } from "@/components/ui/icons";
import { Avatar, Sticker } from "@/components/ui/primitives";
import { audienceLabel } from "@/lib/audience-label";
import { formatEventAt } from "@/lib/format-date";
import type { AlbumItem } from "@/lib/types";
import { loadAlbumOr404 } from "@/server/services/album-page";
import { listFriends } from "@/server/services/friends";
import { requirePageUser } from "@/server/services/page-data";

export const metadata = { title: "Album · MemorySave" };

function ItemCard({ item, albumId, isOwner, showLock }: { item: AlbumItem; albumId: string; isOwner: boolean; showLock: boolean }) {
  const name = item.title ?? item.excerpt ?? "Ảnh";
  return (
    <li className="flex rounded-[18px] border-2 border-ink bg-white shadow-brutal">
      <Link href={`/journal/${item.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-2.5">
        {item.photo && (
          <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border-2 border-ink">
            <img src={item.photo.thumbUrl} alt="" loading="lazy" className="h-full w-full bg-[#ebe4d6] object-cover" />
            {item.photoCount > 1 && (
              <span className="absolute right-1 bottom-1 rounded-md border-[1.5px] border-ink bg-white px-1.5 text-[11px] font-extrabold">
                {item.photoCount}
              </span>
            )}
          </span>
        )}
        <span className="flex min-w-0 flex-col gap-1">
          <span className="self-start rounded-md border-[1.5px] border-ink bg-butter px-1.5 text-xs font-extrabold">
            {formatEventAt(item.eventAt)}
          </span>
          <span className="truncate text-[15px] font-extrabold">{name}</span>
          {item.title && item.excerpt && <span className="truncate text-sm text-body">{item.excerpt}</span>}
          {showLock && item.onlyMe && (
            <span className="flex items-center gap-1 text-xs font-medium text-muted">
              <LockIcon size={14} strokeWidth={2.2} /> Chỉ mình tôi
            </span>
          )}
        </span>
      </Link>
      {isOwner && <RemoveEntryButton albumId={albumId} entryId={item.id} name={name} />}
    </li>
  );
}

export default async function AlbumPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const album = await loadAlbumOr404(user.id, (await params).id);
  const friends = album.isOwner ? await listFriends(user.id) : [];
  const audience = album.audience;
  const shared = !!audience && audience.mode !== "private" && audience.users.length > 0;

  return (
    <>
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2.5">
        <Link
          href={album.isOwner ? "/albums" : "/moments"}
          aria-label="Quay lại"
          className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-ink bg-white shadow-brutal"
        >
          <ChevronLeftIcon size={22} />
        </Link>
        <Sticker as="p" className="self-center! px-2! text-base! whitespace-nowrap">
          Album
        </Sticker>
        {audience && (
          <EditAlbumButton
            album={{
              id: album.id,
              title: album.title,
              audience: { mode: audience.mode, userIds: audience.users.map((u) => u.id) },
            }}
            friends={friends}
            onlyMeCount={album.items.filter((i) => i.onlyMe).length}
          />
        )}
      </header>

      <main className="flex flex-1 flex-col gap-3.5 px-4 pt-1.5 pb-8">
        {!album.isOwner && (
          <div className="flex items-center gap-2.5">
            <Avatar name={album.owner.displayName} seed={album.owner.id} />
            <span className="text-[15px] font-extrabold">{album.owner.displayName}</span>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[26px] leading-tight font-black tracking-tight wrap-anywhere">{album.title}</h1>
          <p className="flex items-center gap-1.5 text-sm font-medium text-muted">
            {album.count} bài
            {audience && (
              <>
                <span aria-hidden="true">·</span>
                {shared ? <UsersIcon size={15} /> : <LockIcon size={15} />}
                <span className="min-w-0 truncate">{audienceLabel(audience)}</span>
              </>
            )}
          </p>
        </div>

        {album.count > 0 ? (
          <LinkButton href={`/albums/${album.id}/play`} size="lg">
            <PlayIcon size={20} /> Xem lại
          </LinkButton>
        ) : (
          <Button size="lg" disabled>
            <PlayIcon size={20} /> Xem lại
          </Button>
        )}
        {album.isOwner && (
          <div className="grid grid-cols-2 gap-2.5">
            <AddEntriesButton albumId={album.id} inAlbum={album.items.map((i) => i.id)} />
            <Link href={`/journal/new?album=${album.id}`} className={buttonClass("secondary", "md", "px-2!")}>
              <PenIcon size={18} /> Viết bài mới
            </Link>
          </div>
        )}

        {album.count === 0 ? (
          <p className="py-8 text-center text-base font-semibold text-body">
            {album.isOwner ? "Album đang trống. Thêm vài bài cũ hoặc viết bài mới nhé!" : "Album này chưa có bài nào."}
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {album.items.map((item) => (
              <ItemCard key={item.id} item={item} albumId={album.id} isOwner={album.isOwner} showLock={shared} />
            ))}
          </ol>
        )}

        {album.isOwner && <DeleteAlbumButton album={{ id: album.id, title: album.title }} count={album.count} />}
      </main>
    </>
  );
}
