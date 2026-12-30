import { route, json, readJson } from "@/server/http/request";
import { requireUser } from "@/server/http/auth";
import { CreateAlbumBody } from "@/server/http/album-schemas";
import { createAlbum } from "@/server/services/albums";

export const runtime = "nodejs";

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const input = CreateAlbumBody.parse(await readJson(req));
  return json({ album: await createAlbum(user.id, input) }, { status: 201 });
});
