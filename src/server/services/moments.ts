import "server-only";
import type { Entry, Page } from "@/lib/types";
import { listPage } from "./entries";
import { entrySharedWith } from "./relations";

/** "Khoảnh khắc": entries shared with me by people who are STILL my friends (FR-029). */
export async function listShared(viewerId: string, opts: { cursor?: string | null }): Promise<Page<Entry>> {
  return listPage(viewerId, [entrySharedWith(viewerId)], { cursor: opts.cursor });
}
