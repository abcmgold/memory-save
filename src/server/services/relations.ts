import "server-only";
import { and, eq, or, sql, type Column, type SQL } from "drizzle-orm";
import { schema, type DbOrTx } from "../db/client";

/** data-model.md › friendships: one row per pair with user_a_id < user_b_id. */
export function orderedPair(x: string, y: string): [string, string] {
  return x < y ? [x, y] : [y, x];
}

export async function areFriends(db: DbOrTx, x: string, y: string): Promise<boolean> {
  if (x === y) return false;
  const [a, b] = orderedPair(x, y);
  const rows = await db
    .select({ a: schema.friendships.userAId })
    .from(schema.friendships)
    .where(and(eq(schema.friendships.userAId, a), eq(schema.friendships.userBId, b)))
    .limit(1);
  return rows.length > 0;
}

/** Ids of everyone currently friends with `userId`. */
export async function friendIdsOf(db: DbOrTx, userId: string): Promise<string[]> {
  const rows = await db
    .select({ a: schema.friendships.userAId, b: schema.friendships.userBId })
    .from(schema.friendships)
    .where(or(eq(schema.friendships.userAId, userId), eq(schema.friendships.userBId, userId)));
  return rows.map((r) => (r.a === userId ? r.b : r.a));
}

/** SQL: the owner in `ownerId` is currently a friend of `viewerId`. */
export function ownerIsFriendOf(ownerId: Column, viewerId: string): SQL {
  return sql`exists (select 1 from ${schema.friendships} f where f.user_a_id = least(${ownerId}, ${viewerId}::uuid) and f.user_b_id = greatest(${ownerId}, ${viewerId}::uuid))`;
}

/**
 * SQL: the entry is shared with `viewerId` by someone who is STILL a friend (FR-029, FR-031 double check).
 * One rule for "Khoảnh khắc" and for the entries inside a shared album (006 research R2).
 */
export function entrySharedWith(viewerId: string): SQL {
  const E = schema.entries;
  return sql`(${E.ownerId} <> ${viewerId}::uuid and exists (select 1 from ${schema.entryAudience} ea where ea.entry_id = ${E.id} and ea.user_id = ${viewerId}::uuid) and ${ownerIsFriendOf(E.ownerId, viewerId)})`;
}
