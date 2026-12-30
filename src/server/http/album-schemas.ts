import "server-only";
import { z } from "zod";
import { MAX_ALBUM_ENTRIES, msg } from "@/lib/messages";
import { AudienceBody } from "./entry-schemas";

// 006 contracts/api.md. Exact title rules and messages live in services/albums.ts.
export const CreateAlbumBody = z.object({
  title: z.string(msg.albumTitleRequired).max(1_000, msg.albumTitleTooLong),
  audience: AudienceBody.optional(),
});

export const UpdateAlbumBody = CreateAlbumBody.partial();

export const AddEntriesBody = z.object({
  entryIds: z.array(z.uuid()).min(1).max(MAX_ALBUM_ENTRIES, msg.albumFull),
});
