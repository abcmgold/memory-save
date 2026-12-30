/* eslint-disable @next/next/no-img-element -- private photos use signed URLs */
import Link from "next/link";
import { Avatar } from "@/components/ui/primitives";
import { AlbumIcon } from "@/components/ui/icons";
import type { AlbumSummary } from "@/lib/types";

/** Cover, name and number of entries; a friend's album also shows whose it is. */
export function AlbumCard({ album, className = "" }: { album: AlbumSummary; className?: string }) {
  return (
    <Link
      href={`/albums/${album.id}`}
      className={`flex min-w-0 flex-col overflow-hidden rounded-[18px] border-2 border-ink bg-white shadow-brutal transition-transform active:translate-x-px active:translate-y-px active:shadow-none ${className}`}
    >
      <span className="relative flex aspect-square w-full shrink-0 items-center justify-center border-b-2 border-ink bg-lavender">
        {album.cover ? (
          <img src={album.cover.thumbUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full bg-[#ebe4d6] object-cover" />
        ) : (
          <AlbumIcon size={44} />
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-1 px-3 py-2.5">
        <span className="truncate text-[15px] font-extrabold">{album.title}</span>
        {!album.isOwner && (
          <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold">
            <Avatar name={album.owner.displayName} seed={album.owner.id} size={20} className="border-[1.5px]" />
            <span className="truncate">{album.owner.displayName}</span>
          </span>
        )}
        <span className="text-xs font-medium text-muted">{album.count} bài</span>
      </span>
    </Link>
  );
}
