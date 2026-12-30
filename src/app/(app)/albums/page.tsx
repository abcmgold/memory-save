import Link from "next/link";
import { AlbumCard } from "@/components/albums/AlbumCard";
import { CreateAlbumButton } from "@/components/albums/AlbumForm";
import { buttonClass } from "@/components/ui/Button";
import { ChevronLeftIcon, PlusIcon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/primitives";
import { listMyAlbums } from "@/server/services/albums";
import { listFriends } from "@/server/services/friends";
import { requirePageUser } from "@/server/services/page-data";

export const metadata = { title: "Album · MemorySave" };

export default async function AlbumsPage() {
  const user = await requirePageUser();
  const [albums, friends] = await Promise.all([listMyAlbums(user.id), listFriends(user.id)]);
  return (
    <>
      <header className="sticky top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-2 border-ink bg-cream px-4 pt-[max(16px,env(safe-area-inset-top))] pb-3.5">
        <Link
          href="/journal"
          aria-label="Về Nhật ký"
          className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-ink bg-white shadow-brutal"
        >
          <ChevronLeftIcon size={22} />
        </Link>
        <Sticker className="self-center!">Album</Sticker>
        <CreateAlbumButton
          friends={friends}
          className="flex h-11 items-center gap-1.5 justify-self-end rounded-xl border-2 border-ink bg-peach px-3.5 text-sm font-extrabold shadow-brutal"
        >
          <PlusIcon size={16} /> Tạo
        </CreateAlbumButton>
      </header>
      <main className="flex-1 px-4 pt-5 pb-6">
        {albums.length === 0 ? (
          <div className="mt-10 flex flex-col items-center gap-4 text-center">
            <p className="text-base font-semibold text-body">
              Chưa có album nào. Gom những bài cùng một chuyến đi hay một chủ đề lại để xem lại cho vui nhé!
            </p>
            <CreateAlbumButton friends={friends} className={buttonClass("primary", "md")}>
              Tạo album đầu tiên
            </CreateAlbumButton>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5">
            {albums.map((a) => (
              <AlbumCard key={a.id} album={a} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
