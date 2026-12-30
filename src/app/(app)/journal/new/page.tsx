import { EntryForm } from "@/components/journal/EntryForm";
import { listAlbumOptions } from "@/server/services/albums";
import { composeContext, localNow, requirePageUser } from "@/server/services/page-data";

export const metadata = { title: "Viết nhật ký · MemorySave" };

export default async function NewEntryPage({ searchParams }: { searchParams: Promise<{ album?: string | string[] }> }) {
  const user = await requirePageUser();
  const [{ friends, defaultAudience }, albums, { album }] = await Promise.all([
    composeContext(user),
    listAlbumOptions(user.id),
    searchParams,
  ]);
  const fromAlbum = albums.find((a) => a.id === album)?.id ?? null; // anything but one of my albums is ignored
  return (
    <EntryForm
      mode="create"
      now={localNow()}
      friends={friends}
      defaultAudience={defaultAudience}
      albums={albums}
      fromAlbum={fromAlbum}
    />
  );
}
