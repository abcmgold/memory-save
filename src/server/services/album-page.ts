import "server-only";
import { notFound } from "next/navigation";
import { AppError } from "../http/errors";
import { uuidParam } from "../http/schemas";
import { getAlbumForViewer } from "./albums";
import type { Album } from "@/lib/types";

/** For pages: the album if the viewer may open it, otherwise the 404 page (006 FR-A19). */
export async function loadAlbumOr404(viewerId: string, rawId: string): Promise<Album> {
  const id = uuidParam.safeParse(rawId);
  if (!id.success) notFound();
  try {
    return await getAlbumForViewer(viewerId, id.data);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
}
