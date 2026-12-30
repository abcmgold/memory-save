import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeTestDb, resetTestDb, setupTestDb } from "../helpers/test-db";
import { call } from "../helpers/request";
import { createUser, makeFriends, type TestUser } from "../helpers/factories";
import { MemoryPhotoStore } from "../helpers/memory-photo-store";
import { uploadPhoto } from "../helpers/photos";
import { setPhotoStoreForTests, photoKey } from "@/server/storage/photo-store";
import { getDb, schema } from "@/server/db/client";
import { addEntries, createAlbum, getAlbumForViewer } from "@/server/services/albums";
import { msg } from "@/lib/messages";
import { POST as createEntry, GET as listEntries } from "@/app/api/entries/route";
import { GET as getEntry, PATCH as patchEntry, DELETE as deleteEntry } from "@/app/api/entries/[id]/route";
import { GET as variant } from "@/app/api/photos/[id]/[variant]/route";

describe("entries (contracts/api.md › Bài nhật ký)", () => {
  let store: MemoryPhotoStore;
  let an: TestUser;
  let minh: TestUser;

  beforeAll(async () => {
    await setupTestDb();
  });
  beforeEach(async () => {
    await resetTestDb();
    store = new MemoryPhotoStore();
    setPhotoStoreForTests(store);
    an = await createUser("an_nguyen", "An");
    minh = await createUser("minh_tran");
  });
  afterAll(async () => {
    setPhotoStoreForTests(null);
    await closeTestDb();
  });

  const create = (user: TestUser, body: Record<string, unknown>) =>
    call(createEntry, "POST", "/api/entries", { cookie: user.cookie, body: { kind: "journal", photoIds: [], ...body } });

  it("creates a text-only entry, private by default", async () => {
    const r = await create(an, { title: "Họp xong", body: "Nhẹ người", eventAt: "2026-11-20T12:10" });
    expect(r.status).toBe(201);
    expect(r.body.entry).toMatchObject({
      title: "Họp xong",
      body: "Nhẹ người",
      eventAt: "2026-11-20T12:10",
      kind: "journal",
      isOwner: true,
      author: { id: an.id, handle: an.handle, displayName: "An" },
      photos: [],
      audience: { mode: "private", users: [] },
    });
  });

  it("validates input: empty entry and future time are rejected", async () => {
    expect((await create(an, { title: " " })).status).toBe(400);
    const future = await create(an, { body: "x", eventAt: "2999-01-01T00:00" });
    expect(future.status).toBe(400);
    expect(future.body.error.fields.eventAt).toBeTruthy();
  });

  it("attaches the uploader's own pending photos in order", async () => {
    const p1 = await uploadPhoto(store, an.cookie);
    const p2 = await uploadPhoto(store, an.cookie);
    const r = await create(an, { title: "Sinh nhật mẹ", eventAt: "2026-11-24T21:10", photoIds: [p2, p1] });
    expect(r.status).toBe(201);
    expect(r.body.entry.photos.map((p: { id: string }) => p.id)).toEqual([p2, p1]);
    // Direct signed storage URLs (no /api hop), stable within the hour so browsers can cache them
    expect(r.body.entry.photos[0].thumbUrl).toContain(photoKey(p2, "thumb"));
    expect(r.body.entry.photos[0].displayUrl).toContain(photoKey(p2, "display"));
    const reread = await call(getEntry, "GET", "/x", { cookie: an.cookie, params: { id: r.body.entry.id } });
    expect(reread.body.entry.photos[0].thumbUrl).toBe(r.body.entry.photos[0].thumbUrl);
    // An attached photo cannot be attached again
    const again = await create(an, { title: "copy", photoIds: [p1] });
    expect(again.status).toBe(422);
  });

  it("refuses someone else's photo and more than 10 photos", async () => {
    const minhPhoto = await uploadPhoto(store, minh.cookie);
    expect((await create(an, { title: "x", photoIds: [minhPhoto] })).status).toBe(422);
    const ids = Array.from({ length: 11 }, () => crypto.randomUUID());
    expect((await create(an, { title: "x", photoIds: ids })).status).toBeGreaterThanOrEqual(400);
  });

  it("lists my timeline newest first with cursor pagination and date jump", async () => {
    const times = ["2026-11-10T09:00", "2026-11-16T21:10", "2026-11-17T12:10", "2026-11-17T20:30"];
    for (const t of times) await create(an, { title: t, eventAt: t });
    await create(minh, { title: "not mine", eventAt: "2026-11-17T23:00" });

    const all = await call(listEntries, "GET", "/api/entries?scope=mine", { cookie: an.cookie });
    expect(all.status).toBe(200);
    expect(all.body.items.map((x: { eventAt: string }) => x.eventAt)).toEqual([...times].reverse());
    expect(all.body.nextCursor).toBeNull();

    const jump = await call(listEntries, "GET", "/api/entries?scope=mine&date=2026-11-16", { cookie: an.cookie });
    expect(jump.body.items.map((x: { eventAt: string }) => x.eventAt)).toEqual(["2026-11-16T21:10", "2026-11-10T09:00"]);
  });

  it("paginates 20 per page without duplicates or gaps", async () => {
    for (let i = 0; i < 25; i++) await create(an, { title: `#${i}`, eventAt: "2026-11-20T10:00" });
    const first = await call(listEntries, "GET", "/api/entries?scope=mine", { cookie: an.cookie });
    expect(first.body.items).toHaveLength(20);
    expect(first.body.nextCursor).toBeTruthy();
    const second = await call(listEntries, "GET", `/api/entries?scope=mine&cursor=${first.body.nextCursor}`, {
      cookie: an.cookie,
    });
    expect(second.body.items).toHaveLength(5);
    const ids = new Set([...first.body.items, ...second.body.items].map((x: { id: string }) => x.id));
    expect(ids.size).toBe(25);
  });

  it("owner can edit time and remove a photo (its files are deleted)", async () => {
    const p1 = await uploadPhoto(store, an.cookie);
    const p2 = await uploadPhoto(store, an.cookie);
    const { body } = await create(an, { title: "a", eventAt: "2026-11-24T21:10", photoIds: [p1, p2] });
    const id = body.entry.id;
    const r = await call(patchEntry, "PATCH", "/x", {
      cookie: an.cookie,
      params: { id },
      body: { eventAt: "2026-11-23T08:00", photoIds: [p2] },
    });
    expect(r.status).toBe(200);
    expect(r.body.entry.eventAt).toBe("2026-11-23T08:00");
    expect(r.body.entry.photos.map((p: { id: string }) => p.id)).toEqual([p2]);
    expect(store.objects.has(photoKey(p1, "original"))).toBe(false);
    const gone = await call(variant, "GET", "/x", { cookie: an.cookie, params: { id: p1, variant: "thumb" } });
    expect(gone.status).toBe(404);
  });

  it("hides entries from non-owners: GET/PATCH/DELETE return 404 (FR-031)", async () => {
    const { body } = await create(an, { title: "riêng tư" });
    const id = body.entry.id;
    expect((await call(getEntry, "GET", "/x", { cookie: minh.cookie, params: { id } })).status).toBe(404);
    expect((await call(patchEntry, "PATCH", "/x", { cookie: minh.cookie, params: { id }, body: { title: "hack" } })).status).toBe(404);
    expect((await call(deleteEntry, "DELETE", "/x", { cookie: minh.cookie, params: { id } })).status).toBe(404);
    expect((await call(getEntry, "GET", "/x", { params: { id } })).status).toBe(401);
    expect((await call(getEntry, "GET", "/x", { cookie: an.cookie, params: { id: "not-a-uuid" } })).status).toBe(404);
  });

  it("posts into an album atomically, keeping the entry's own audience (006 US2)", async () => {
    await makeFriends(an, minh);
    const album = await createAlbum(an.id, { title: "Đà Lạt", audience: { mode: "friends" } });
    const ok = await create(an, { title: "Vào album", albumId: album.id });
    expect(ok.status).toBe(201);
    expect(ok.body.entry.audience.mode).toBe("private");
    expect(JSON.stringify(ok.body)).not.toContain(album.id);
    expect((await getAlbumForViewer(an.id, album.id)).items.map((i) => i.id)).toEqual([ok.body.entry.id]);
    expect((await getAlbumForViewer(minh.id, album.id)).count).toBe(0);

    // PATCH ignores albumId
    const other = await createAlbum(an.id, { title: "Khác" });
    const patch = { title: "Sửa", albumId: other.id };
    expect(
      (await call(patchEntry, "PATCH", "/x", { cookie: an.cookie, params: { id: ok.body.entry.id }, body: patch })).status,
    ).toBe(200);
    expect((await getAlbumForViewer(an.id, other.id)).count).toBe(0);
  });

  it("a missing, foreign or full album rejects the whole post; photos stay usable (006 US2)", async () => {
    const foreign = await createAlbum(minh.id, { title: "Của Minh" });
    const full = await createAlbum(an.id, { title: "Đầy" });
    const rows = await getDb()
      .insert(schema.entries)
      .values(Array.from({ length: 300 }, () => ({ ownerId: an.id, title: "x", eventAt: "2026-01-01 08:00:00" })))
      .returning({ id: schema.entries.id });
    await addEntries(an.id, full.id, rows.map((r) => r.id));

    const photo = await uploadPhoto(store, an.cookie);
    const cases = [
      ["00000000-0000-4000-8000-000000000000", msg.albumGone],
      [foreign.id, msg.albumGone],
      [full.id, msg.albumFull],
    ];
    for (const [albumId, message] of cases) {
      const r = await create(an, { title: "x", photoIds: [photo], albumId });
      expect(r.status).toBe(422);
      expect(r.body.error.fields).toEqual({ albumId: message });
    }
    expect(await getDb().$count(schema.entries)).toBe(300);
    expect((await create(an, { title: "x", photoIds: [photo], albumId: null })).status).toBe(201);
  });

  it("delete removes the entry and its photos", async () => {
    const p1 = await uploadPhoto(store, an.cookie);
    const { body } = await create(an, { title: "x", photoIds: [p1] });
    const id = body.entry.id;
    expect((await call(deleteEntry, "DELETE", "/x", { cookie: an.cookie, params: { id } })).status).toBe(204);
    expect((await call(getEntry, "GET", "/x", { cookie: an.cookie, params: { id } })).status).toBe(404);
    expect(store.objects.size).toBe(0);
  });
});
