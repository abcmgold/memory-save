import { redirect } from "next/navigation";
import { AlbumPlayer } from "@/components/albums/AlbumPlayer";
import { loadAlbumOr404 } from "@/server/services/album-page";
import { requirePageUser } from "@/server/services/page-data";

export const metadata = { title: "Xem lại album · MemorySave" };

export default async function PlayAlbumPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const album = await loadAlbumOr404(user.id, (await params).id);
  if (album.items.length === 0) redirect(`/albums/${album.id}`);
  return <AlbumPlayer albumId={album.id} title={album.title} items={album.items} />;
}
