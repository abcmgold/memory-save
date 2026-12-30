import { route, json, readJson } from "@/server/http/request";
import { requireUser } from "@/server/http/auth";
import { uuidFrom } from "@/server/http/params";
import { AddEntriesBody } from "@/server/http/album-schemas";
import { addEntries } from "@/server/services/albums";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = await uuidFrom(params, "id");
  const { entryIds } = AddEntriesBody.parse(await readJson(req));
  return json(await addEntries(user.id, id, entryIds));
});
