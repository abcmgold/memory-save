import { route } from "@/server/http/request";
import { requireUser } from "@/server/http/auth";
import { errors } from "@/server/http/errors";
import { uuidParam } from "@/server/http/schemas";
import { signedDownloadUrl } from "@/server/services/photos";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Access-checked, then redirected to a 60-second signed URL that the browser saves as a file. */
export const GET = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = uuidParam.safeParse((await params).id);
  if (!id.success) throw errors.notFound();
  const url = await signedDownloadUrl(user.id, id.data);
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
});
