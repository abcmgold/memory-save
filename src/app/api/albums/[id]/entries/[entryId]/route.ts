import { route, noContent } from "@/server/http/request";
import { requireUser } from "@/server/http/auth";
import { uuidFrom } from "@/server/http/params";
import { removeEntry } from "@/server/services/albums";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; entryId: string }> };

/** Takes the entry out of the album; the entry itself stays. */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  await removeEntry(user.id, await uuidFrom(params, "id"), await uuidFrom(params, "entryId"));
  return noContent();
});
