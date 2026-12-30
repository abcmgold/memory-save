import "server-only";
import { and, asc, count, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { getDb, schema, type DbOrTx } from "../db/client";
import { errors } from "../http/errors";
import { MAX_ALBUM_ENTRIES, MAX_ALBUM_TITLE, msg } from "@/lib/messages";
import type { Album, AlbumItem, AlbumOption, AlbumSummary, Audience, AudienceInput, PhotoRef, UserRef } from "@/lib/types";
import { canEditAlbum, canViewAlbum } from "../domain/access";
import { resolveAudience } from "../domain/audience";
import { dbToLocal } from "../domain/clock";
import { toUserRef } from "./auth";
import { toPhotoRefs } from "./photos";
import { areFriends, entrySharedWith, friendIdsOf, ownerIsFriendOf } from "./relations";

// specs/006-journal-albums: data-model.md › albums, album_entries, album_audience ; research R2–R6

const A = schema.albums;
const AE = schema.albumEntries;
const AA = schema.albumAudience;
const E = schema.entries;
const P = schema.photos;

const EXCERPT = 200;

export type AlbumWrite = { title?: string; audience?: AudienceInput };

function cleanTitle(raw: string): string {
  const title = raw.trim();
  if (!title) throw errors.validation(msg.albumTitleRequired, { title: msg.albumTitleRequired });
  if (title.length > MAX_ALBUM_TITLE) throw errors.validation(msg.albumTitleTooLong, { title: msg.albumTitleTooLong });
  return title;
}

/** Locks the caller's own album for the rest of the transaction; null when missing or not theirs. */
async function lockOwnAlbum(tx: DbOrTx, userId: string, albumId: string): Promise<{ id: string; title: string } | null> {
  const [album] = await tx
    .select({ id: A.id, title: A.title, ownerId: A.ownerId })
    .from(A)
    .where(eq(A.id, albumId))
    .for("update");
  return album && canEditAlbum({ viewerId: userId, ownerId: album.ownerId }) ? { id: album.id, title: album.title } : null;
}

/** Same meaning as an entry's audience, but never remembered as the writer's default (research R3). */
async function applyAlbumAudience(tx: DbOrTx, ownerId: string, albumId: string, input: AudienceInput): Promise<void> {
  const resolved = resolveAudience(input, await friendIdsOf(tx, ownerId));
  if (!resolved.ok) throw errors.rule(resolved.error, { audience: resolved.error });
  await tx.delete(AA).where(eq(AA.albumId, albumId));
  if (resolved.userIds.length) await tx.insert(AA).values(resolved.userIds.map((userId) => ({ albumId, userId })));
  await tx.update(A).set({ audienceMode: resolved.mode }).where(eq(A.id, albumId));
}

export async function createAlbum(userId: string, input: { title: string; audience?: AudienceInput }): Promise<AlbumOption> {
  const title = cleanTitle(input.title);
  return getDb().transaction(async (tx) => {
    const [album] = await tx.insert(A).values({ ownerId: userId, title }).returning({ id: A.id, title: A.title });
    if (input.audience) await applyAlbumAudience(tx, userId, album.id, input.audience);
    return album;
  });
}

export async function updateAlbum(userId: string, albumId: string, patch: AlbumWrite): Promise<AlbumOption> {
  const title = patch.title === undefined ? undefined : cleanTitle(patch.title);
  return getDb().transaction(async (tx) => {
    const album = await lockOwnAlbum(tx, userId, albumId);
    if (!album) throw errors.notFound();
    if (title !== undefined) await tx.update(A).set({ title }).where(eq(A.id, albumId));
    if (patch.audience) await applyAlbumAudience(tx, userId, albumId, patch.audience);
    return { id: album.id, title: title ?? album.title };
  });
}

/** Removes the album only; entries and photos stay (FR-A03). */
export async function deleteAlbum(userId: string, albumId: string): Promise<void> {
  const removed = await getDb()
    .delete(A)
    .where(and(eq(A.id, albumId), eq(A.ownerId, userId)))
    .returning({ id: A.id });
  if (removed.length === 0) throw errors.notFound();
}

/** Adds to an album already locked by this transaction, so two requests cannot pass the limit together (research R4). */
async function insertEntries(
  tx: DbOrTx,
  userId: string,
  albumId: string,
  ids: string[],
  field: "entryIds" | "albumId",
): Promise<{ added: number; count: number }> {
  const mine = await tx
    .select({ id: E.id })
    .from(E)
    .where(and(inArray(E.id, ids), eq(E.ownerId, userId)))
    .for("key share");
  if (mine.length !== ids.length) throw errors.rule(msg.albumEntryInvalid, { [field]: msg.albumEntryInvalid });
  const added = await tx
    .insert(AE)
    .values(ids.map((entryId) => ({ albumId, entryId })))
    .onConflictDoNothing()
    .returning({ id: AE.entryId });
  const [{ n }] = await tx.select({ n: count() }).from(AE).where(eq(AE.albumId, albumId));
  if (n > MAX_ALBUM_ENTRIES) throw errors.rule(msg.albumFull, { [field]: msg.albumFull }); // rolls everything back
  return { added: added.length, count: n };
}

export async function addEntries(userId: string, albumId: string, entryIds: string[]) {
  return getDb().transaction(async (tx) => {
    if (!(await lockOwnAlbum(tx, userId, albumId))) throw errors.notFound();
    return insertEntries(tx, userId, albumId, [...new Set(entryIds)], "entryIds");
  });
}

/** For createEntry: puts the entry just written in this transaction into the album, or fails the whole post (FR-A08). */
export async function addNewEntryTx(tx: DbOrTx, userId: string, albumId: string, entryId: string): Promise<void> {
  if (!(await lockOwnAlbum(tx, userId, albumId))) throw errors.rule(msg.albumGone, { albumId: msg.albumGone });
  await insertEntries(tx, userId, albumId, [entryId], "albumId");
}

export async function removeEntry(userId: string, albumId: string, entryId: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    if (!(await lockOwnAlbum(tx, userId, albumId))) throw errors.notFound();
    await tx.delete(AE).where(and(eq(AE.albumId, albumId), eq(AE.entryId, entryId)));
  });
}

type AlbumRow = { id: string; title: string; ownerId: string; handle: string; displayName: string };

const albumColumns = {
  id: A.id,
  title: A.title,
  ownerId: A.ownerId,
  audienceMode: A.audienceMode,
  handle: schema.users.handle,
  displayName: schema.users.displayName,
};

function ownerRef(row: AlbumRow): UserRef {
  return toUserRef({ id: row.ownerId, handle: row.handle, displayName: row.displayName });
}

/** Counts and covers use the same visibility filter as the album page, so hidden entries leave no trace (FR-A16). */
async function summarize(viewerId: string, rows: AlbumRow[], visible: SQL | undefined): Promise<AlbumSummary[]> {
  if (rows.length === 0) return [];
  const db = getDb();
  const inAlbums = and(inArray(AE.albumId, rows.map((r) => r.id)), visible);
  const [counts, covers] = await Promise.all([
    db
      .select({ albumId: AE.albumId, n: count() })
      .from(AE)
      .innerJoin(E, eq(E.id, AE.entryId))
      .where(inAlbums)
      .groupBy(AE.albumId),
    db
      .selectDistinctOn([AE.albumId], { albumId: AE.albumId, id: P.id, width: P.width, height: P.height })
      .from(AE)
      .innerJoin(E, eq(E.id, AE.entryId))
      .innerJoin(P, and(eq(P.entryId, E.id), eq(P.status, "attached")))
      .where(inAlbums)
      .orderBy(AE.albumId, desc(E.eventAt), desc(E.createdAt), desc(E.id), asc(P.position)),
  ]);
  const refs = await toPhotoRefs(covers);
  const countOf = new Map(counts.map((c) => [c.albumId, c.n]));
  const coverOf = new Map(covers.map((c, i) => [c.albumId, refs[i]]));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    owner: ownerRef(r),
    isOwner: r.ownerId === viewerId,
    count: countOf.get(r.id) ?? 0,
    cover: coverOf.get(r.id) ?? null,
  }));
}

export async function listMyAlbums(userId: string): Promise<AlbumSummary[]> {
  const rows = await getDb()
    .select(albumColumns)
    .from(A)
    .innerJoin(schema.users, eq(schema.users.id, A.ownerId))
    .where(eq(A.ownerId, userId))
    .orderBy(desc(A.createdAt), desc(A.id));
  return summarize(userId, rows, undefined);
}

/** Id + name only, for the album field of the post forms. */
export async function listAlbumOptions(userId: string): Promise<AlbumOption[]> {
  return getDb()
    .select({ id: A.id, title: A.title })
    .from(A)
    .where(eq(A.ownerId, userId))
    .orderBy(desc(A.createdAt), desc(A.id));
}

/** Albums friends share with me; one without any entry I may see is left out (FR-A20). */
export async function listSharedAlbums(viewerId: string): Promise<AlbumSummary[]> {
  const rows = await getDb()
    .select(albumColumns)
    .from(A)
    .innerJoin(schema.users, eq(schema.users.id, A.ownerId))
    .innerJoin(AA, and(eq(AA.albumId, A.id), eq(AA.userId, viewerId)))
    .where(ownerIsFriendOf(A.ownerId, viewerId))
    .orderBy(desc(A.createdAt), desc(A.id));
  return (await summarize(viewerId, rows, entrySharedWith(viewerId))).filter((a) => a.count > 0);
}

/** The album with the entries this viewer may see, oldest first; 404 when they may not open it (FR-A19). */
export async function getAlbumForViewer(viewerId: string, albumId: string): Promise<Album> {
  const db = getDb();
  const [album] = await db
    .select(albumColumns)
    .from(A)
    .innerJoin(schema.users, eq(schema.users.id, A.ownerId))
    .where(eq(A.id, albumId));
  if (!album) throw errors.notFound();
  const isOwner = album.ownerId === viewerId;
  const viewers = await db
    .select({ id: schema.users.id, handle: schema.users.handle, displayName: schema.users.displayName })
    .from(AA)
    .innerJoin(schema.users, eq(schema.users.id, AA.userId))
    .where(and(eq(AA.albumId, albumId), isOwner ? undefined : eq(AA.userId, viewerId)));
  if (!isOwner) {
    const inAudience = viewers.length > 0;
    const friends = inAudience && (await areFriends(db, viewerId, album.ownerId));
    if (!canViewAlbum({ viewerId, ownerId: album.ownerId, inAudience, areFriends: friends })) throw errors.notFound();
  }

  const entries = await db
    .select({
      id: E.id,
      eventAt: E.eventAt,
      title: E.title,
      excerpt: sql<string | null>`left(${E.body}, ${EXCERPT}::int)`,
      onlyMe: sql<boolean>`not exists (select 1 from ${schema.entryAudience} ea where ea.entry_id = ${E.id})`,
    })
    .from(AE)
    .innerJoin(E, eq(E.id, AE.entryId))
    .where(and(eq(AE.albumId, albumId), isOwner ? undefined : entrySharedWith(viewerId)))
    .orderBy(asc(E.eventAt), asc(E.createdAt), asc(E.id));

  const photoRows = entries.length
    ? await db
        .select({ id: P.id, entryId: P.entryId, width: P.width, height: P.height })
        .from(P)
        .where(and(inArray(P.entryId, entries.map((e) => e.id)), eq(P.status, "attached")))
        .orderBy(asc(P.position))
    : [];
  const photoCount = new Map<string, number>();
  const firstPhotos = photoRows.filter((p) => {
    const n = photoCount.get(p.entryId!) ?? 0;
    photoCount.set(p.entryId!, n + 1);
    return n === 0;
  });
  // Only the first photo of entries this viewer may see gets a signed URL (research R6).
  const refs = await toPhotoRefs(firstPhotos);
  const photoOf = new Map<string, PhotoRef>(firstPhotos.map((p, i) => [p.entryId!, refs[i]]));

  const items = entries.map(
    (e): AlbumItem => ({
      id: e.id,
      eventAt: dbToLocal(e.eventAt),
      title: e.title,
      excerpt: e.excerpt,
      photo: photoOf.get(e.id) ?? null,
      photoCount: photoCount.get(e.id) ?? 0,
      ...(isOwner ? { onlyMe: e.onlyMe } : {}),
    }),
  );
  const audience: Audience = {
    mode: album.audienceMode,
    users: viewers.map(toUserRef).sort((a, b) => a.displayName.localeCompare(b.displayName, "vi")),
  };
  return {
    id: album.id,
    title: album.title,
    owner: ownerRef(album),
    isOwner,
    count: items.length,
    cover: items.findLast((i) => i.photo)?.photo ?? null,
    items,
    ...(isOwner ? { audience } : {}),
  };
}
