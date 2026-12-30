import { route, json, readJson, noContent } from "@/server/http/request";
import { requireUser } from "@/server/http/auth";
import { uuidFrom } from "@/server/http/params";
import { UpdateAlbumBody } from "@/server/http/album-schemas";
import { deleteAlbum, updateAlbum } from "@/server/services/albums";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = await uuidFrom(params, "id");
  const patch = UpdateAlbumBody.parse(await readJson(req));
  return json({ album: await updateAlbum(user.id, id, patch) });
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  await deleteAlbum(user.id, await uuidFrom(params, "id"));
  return noContent();
});
