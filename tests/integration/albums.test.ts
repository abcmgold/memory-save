// 006-journal-albums US1 — contracts/api.md, data-model.md ; SC-006
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeTestDb, resetTestDb, setupTestDb } from "../helpers/test-db";
import { call } from "../helpers/request";
import { createUser, type TestUser } from "../helpers/factories";
import { MemoryPhotoStore } from "../helpers/memory-photo-store";
import { uploadPhoto } from "../helpers/photos";
import { setPhotoStoreForTests } from "@/server/storage/photo-store";
import { getDb, schema } from "@/server/db/client";
import { getAlbumForViewer, listAlbumOptions, listMyAlbums } from "@/server/services/albums";
import { POST as createAlbum } from "@/app/api/albums/route";
import { PATCH as patchAlbum, DELETE as deleteAlbum } from "@/app/api/albums/[id]/route";
import { POST as addEntries } from "@/app/api/albums/[id]/entries/route";
import { DELETE as removeEntry } from "@/app/api/albums/[id]/entries/[entryId]/route";
import { POST as createEntry } from "@/app/api/entries/route";
import { GET as getEntry, PATCH as patchEntry, DELETE as deleteEntry } from "@/app/api/entries/[id]/route";
import { msg } from "@/lib/messages";

describe("albums (US1)", () => {
  let store: MemoryPhotoStore;
  let an: TestUser;

  beforeAll(async () => {
    await setupTestDb();
  });
  beforeEach(async () => {
    await resetTestDb();
    store = new MemoryPhotoStore();
    setPhotoStoreForTests(store);
    an = await createUser("an_nguyen", "An");
  });
  afterAll(async () => {
    setPhotoStoreForTests(null);
    await closeTestDb();
  });

  const create = (body: unknown) => call(createAlbum, "POST", "/api/albums", { cookie: an.cookie, body });
  const album = async (title = "Đà Lạt 2026") => (await create({ title })).body.album.id as string;
  const add = (id: string, entryIds: string[]) =>
    call(addEntries, "POST", "/x", { cookie: an.cookie, params: { id }, body: { entryIds } });
  const entry = async (eventAt: string, extra: Record<string, unknown> = {}) => {
    const r = await call(createEntry, "POST", "/api/entries", { cookie: an.cookie, body: { title: eventAt, eventAt, ...extra } });
    expect(r.status).toBe(201);
    return r.body.entry.id as string;
  };
  const itemIds = async (id: string) => (await getAlbumForViewer(an.id, id)).items.map((i) => i.id);
  const readEntry = (id: string) => call(getEntry, "GET", "/x", { cookie: an.cookie, params: { id } });
  /** Fast fixtures for the size limit. */
  const bulkEntries = async (n: number) =>
    (
      await getDb()
        .insert(schema.entries)
        .values(Array.from({ length: n }, (_, i) => ({ ownerId: an.id, title: `Bài ${i}`, eventAt: "2026-01-01 08:00:00" })))
        .returning({ id: schema.entries.id })
    ).map((r) => r.id);

  it("creates an album with a trimmed name and validates it", async () => {
    const r = await create({ title: "  Đà Lạt  " });
    expect(r.status).toBe(201);
    expect(r.body.album.title).toBe("Đà Lạt");

    const blank = await create({ title: "   " });
    expect(blank.status).toBe(400);
    expect(blank.body.error.fields.title).toBe(msg.albumTitleRequired);
    expect((await create({ title: "x".repeat(60) })).status).toBe(201);
    const long = await create({ title: "x".repeat(61) });
    expect(long.status).toBe(400);
    expect(long.body.error.fields.title).toBe(msg.albumTitleTooLong);
  });

  it("lists my albums newest first, allows equal names, renames", async () => {
    const first = await album("Gia đình");
    const second = await album("Gia đình");
    expect((await listMyAlbums(an.id)).map((a) => a.id)).toEqual([second, first]);
    const r = await call(patchAlbum, "PATCH", "/x", { cookie: an.cookie, params: { id: first }, body: { title: "Nhà mình" } });
    expect(r.status).toBe(200);
    expect(await listAlbumOptions(an.id)).toEqual([
      { id: second, title: "Gia đình" },
      { id: first, title: "Nhà mình" },
    ]);
    const bad = await call(patchAlbum, "PATCH", "/x", { cookie: an.cookie, params: { id: first }, body: { title: " " } });
    expect(bad.status).toBe(400);
  });

  it("adds several entries at once, oldest first, without duplicates", async () => {
    const id = await album();
    const c = await entry("2026-03-03T10:00");
    const a = await entry("2026-03-01T10:00");
    const b1 = await entry("2026-03-02T10:00");
    const b2 = await entry("2026-03-02T10:00"); // same time: created later → comes later
    const r = await add(id, [c, b2, a, b1]);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ added: 4, count: 4 });
    expect(await itemIds(id)).toEqual([a, b1, b2, c]);

    const again = await add(id, [a, a, c]);
    expect(again.body).toEqual({ added: 0, count: 4 });
    expect(await itemIds(id)).toHaveLength(4);
  });

  it("follows a changed event time", async () => {
    const id = await album();
    const a = await entry("2026-03-01T10:00");
    const b = await entry("2026-03-02T10:00");
    await add(id, [a, b]);
    await call(patchEntry, "PATCH", "/x", { cookie: an.cookie, params: { id: a }, body: { eventAt: "2026-03-05T10:00" } });
    expect(await itemIds(id)).toEqual([b, a]);
  });

  it("returns first photo, photo count, excerpt, and the newest photo entry as cover", async () => {
    const id = await album();
    const [p1, p2, p3] = [
      await uploadPhoto(store, an.cookie),
      await uploadPhoto(store, an.cookie),
      await uploadPhoto(store, an.cookie),
    ];
    const old = await entry("2026-03-01T10:00", { photoIds: [p1] });
    const mid = await entry("2026-03-02T10:00", { photoIds: [p3, p2] });
    const text = await entry("2026-03-03T10:00", { body: "a".repeat(500) });
    await add(id, [old, mid, text]);
    const got = await getAlbumForViewer(an.id, id);
    expect(got).toMatchObject({ count: 3, isOwner: true, cover: { id: p3 } });
    expect(got.items[1]).toMatchObject({ id: mid, photoCount: 2, photo: { id: p3 } });
    expect(got.items[2]).toMatchObject({ photoCount: 0, photo: null });
    expect(got.items[2].excerpt).toHaveLength(200);
    expect((await listMyAlbums(an.id))[0]).toMatchObject({ count: 3, cover: { id: p3 } });
  });

  it("handles an empty album", async () => {
    const id = await album();
    expect(await getAlbumForViewer(an.id, id)).toMatchObject({ count: 0, cover: null, items: [] });
    expect((await listMyAlbums(an.id))[0]).toMatchObject({ count: 0, cover: null });
    expect((await add(id, [])).status).toBe(400);
  });

  it("holds at most 300 entries and rejects a selection as a whole", async () => {
    const id = await album();
    const ids = await bulkEntries(301);
    expect((await add(id, ids.slice(0, 299))).status).toBe(200);
    const over = await add(id, ids.slice(299));
    expect(over.status).toBe(422);
    expect(over.body.error.fields.entryIds).toBe(msg.albumFull);
    expect(await itemIds(id)).toHaveLength(299);
    // entries already inside do not count twice
    expect((await add(id, ids.slice(1, 300))).body).toEqual({ added: 1, count: 300 });
  });

  it("an entry can be in two albums; removing it from one keeps the other", async () => {
    const [x, y] = [await album("X"), await album("Y")];
    const e = await entry("2026-03-01T10:00");
    await add(x, [e]);
    await add(y, [e]);
    const del = () => call(removeEntry, "DELETE", "/x", { cookie: an.cookie, params: { id: x, entryId: e } });
    expect((await del()).status).toBe(204);
    expect((await del()).status).toBe(204); // already gone: harmless
    expect(await itemIds(x)).toEqual([]);
    expect(await itemIds(y)).toEqual([e]);
    expect((await readEntry(e)).status).toBe(200);
  });

  it("deleting an album keeps every entry and photo (SC-006)", async () => {
    const id = await album();
    const photo = await uploadPhoto(store, an.cookie);
    const e = await entry("2026-03-01T10:00", { photoIds: [photo] });
    await add(id, [e]);
    expect((await call(deleteAlbum, "DELETE", "/x", { cookie: an.cookie, params: { id } })).status).toBe(204);
    await expect(getAlbumForViewer(an.id, id)).rejects.toMatchObject({ status: 404 });
    const r = await readEntry(e);
    expect(r.status).toBe(200);
    expect(r.body.entry.photos.map((p: { id: string }) => p.id)).toEqual([photo]);
    expect(await getDb().select().from(schema.albumEntries).where(eq(schema.albumEntries.albumId, id))).toHaveLength(0);
  });

  it("deleting an entry removes it from its albums; the album stays", async () => {
    const id = await album();
    const e = await entry("2026-03-01T10:00");
    await add(id, [e]);
    await call(deleteEntry, "DELETE", "/x", { cookie: an.cookie, params: { id: e } });
    expect(await getAlbumForViewer(an.id, id)).toMatchObject({ count: 0, items: [] });
  });
});
