// 006-journal-albums SC-005 — data-model.md › Quy tắc truy cập ; US1 (owner only) + US4 (sharing). Constitution II.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeTestDb, resetTestDb, setupTestDb } from "../helpers/test-db";
import { call } from "../helpers/request";
import { createUser, makeFriends, type TestUser } from "../helpers/factories";
import { MemoryPhotoStore } from "../helpers/memory-photo-store";
import { uploadPhoto } from "../helpers/photos";
import { setPhotoStoreForTests } from "@/server/storage/photo-store";
import { getDb, schema } from "@/server/db/client";
import { getAlbumForViewer, listMyAlbums, listSharedAlbums } from "@/server/services/albums";
import { POST as createAlbum } from "@/app/api/albums/route";
import { PATCH as patchAlbum, DELETE as deleteAlbum } from "@/app/api/albums/[id]/route";
import { POST as addEntries } from "@/app/api/albums/[id]/entries/route";
import { DELETE as removeEntry } from "@/app/api/albums/[id]/entries/[entryId]/route";
import { POST as createEntry } from "@/app/api/entries/route";
import { GET as getEntry } from "@/app/api/entries/[id]/route";
import { DELETE as unfriend } from "@/app/api/friends/[userId]/route";
import { msg } from "@/lib/messages";

type Aud = { mode: "private" | "friends" | "custom"; userIds?: string[] };

describe("album access (SC-005)", () => {
  let store: MemoryPhotoStore;
  let an: TestUser; // owner
  let minh: TestUser; // friend
  let lan: TestUser; // friend
  let khoa: TestUser; // not a friend
  let albumId: string;
  let forMinh: string; // shared with minh
  let secret: string; // private, newest, has a photo
  let secretPhoto: string;

  const entry = async (u: TestUser, body: Record<string, unknown>) =>
    (await call(createEntry, "POST", "/api/entries", { cookie: u.cookie, body })).body.entry.id as string;
  const share = (audience: Aud, u = an) =>
    call(patchAlbum, "PATCH", "/x", { cookie: u.cookie, params: { id: albumId }, body: { audience } });
  const add = (u: TestUser | undefined, entryIds: string[], id = albumId) =>
    call(addEntries, "POST", "/x", { cookie: u?.cookie, params: { id }, body: { entryIds } });
  const denied = (u: TestUser) => expect(getAlbumForViewer(u.id, albumId)).rejects.toMatchObject({ status: 404 });

  beforeAll(async () => {
    await setupTestDb();
  });
  beforeEach(async () => {
    await resetTestDb();
    store = new MemoryPhotoStore();
    setPhotoStoreForTests(store);
    an = await createUser("an_nguyen", "An");
    minh = await createUser("minh_tran", "Minh");
    lan = await createUser("lan_do", "Lan");
    khoa = await createUser("khoa_pham", "Khoa");
    await makeFriends(an, minh);
    await makeFriends(an, lan);
    secretPhoto = await uploadPhoto(store, an.cookie);
    forMinh = await entry(an, { title: "Cho Minh", eventAt: "2026-03-01T10:00", audience: { mode: "custom", userIds: [minh.id] } });
    secret = await entry(an, { title: "Riêng", eventAt: "2026-03-02T10:00", photoIds: [secretPhoto], audience: { mode: "private" } });
    albumId = (await call(createAlbum, "POST", "/api/albums", { cookie: an.cookie, body: { title: "Đà Lạt" } })).body.album.id;
    expect((await add(an, [forMinh, secret])).status).toBe(200);
  });
  afterAll(async () => {
    setPhotoStoreForTests(null);
    await closeTestDb();
  });

  async function expectCannotChange(u: TestUser | undefined, status: number, entryId: string) {
    const opts = { cookie: u?.cookie, params: { id: albumId } };
    expect((await call(patchAlbum, "PATCH", "/x", { ...opts, body: { title: "Hack" } })).status).toBe(status);
    expect((await call(deleteAlbum, "DELETE", "/x", opts)).status).toBe(status);
    expect((await add(u, [entryId])).status).toBe(status);
    const rm = { cookie: u?.cookie, params: { id: albumId, entryId: forMinh } };
    expect((await call(removeEntry, "DELETE", "/x", rm)).status).toBe(status);
    expect(await getAlbumForViewer(an.id, albumId)).toMatchObject({ title: "Đà Lạt", count: 2 });
  }

  it("a new album is private: friends and strangers get 404 on everything", async () => {
    for (const u of [minh, khoa]) {
      await denied(u);
      await expectCannotChange(u, 404, await entry(u, { title: "của tôi" }));
      expect(await listSharedAlbums(u.id)).toEqual([]);
      expect(await listMyAlbums(u.id)).toEqual([]);
    }
  });

  it("every album route needs a session", async () => {
    expect((await call(createAlbum, "POST", "/api/albums", { body: { title: "x" } })).status).toBe(401);
    await expectCannotChange(undefined, 401, forMinh);
  });

  it("unknown and malformed ids are 404", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    await expect(getAlbumForViewer(an.id, id)).rejects.toMatchObject({ status: 404 });
    expect((await add(an, [forMinh], id)).status).toBe(404);
    expect((await add(an, [forMinh], "abc")).status).toBe(404);
  });

  it("someone else's entry and a missing entry give the same error, even when it is shared with me", async () => {
    const theirs = await entry(minh, { title: "Của Minh", audience: { mode: "friends" } });
    const a = await add(an, [theirs]);
    const b = await add(an, ["00000000-0000-4000-8000-000000000000"]);
    expect(a.status).toBe(422);
    expect(a.body).toEqual(b.body);
    expect(a.body.error.fields.entryIds).toBe(msg.albumEntryInvalid);
  });

  it("a viewer only gets entries they may see; count and cover do not hint at hidden ones", async () => {
    expect((await share({ mode: "custom", userIds: [minh.id] })).status).toBe(200);
    const seen = await getAlbumForViewer(minh.id, albumId);
    expect(seen).toMatchObject({ isOwner: false, count: 1, cover: null, owner: { displayName: "An" } });
    expect(seen.items.map((i) => i.id)).toEqual([forMinh]);
    const text = JSON.stringify([seen, await listSharedAlbums(minh.id)]);
    for (const hidden of [secret, secretPhoto, "audience", "onlyMe", "Riêng"]) expect(text).not.toContain(hidden);
    expect(await listSharedAlbums(minh.id)).toMatchObject([{ id: albumId, count: 1, cover: null }]);
    await expectCannotChange(minh, 404, await entry(minh, { title: "của tôi" }));
    await denied(lan);
    await denied(khoa);
  });

  it("the owner sees the audience and which entries only they can see", async () => {
    await share({ mode: "custom", userIds: [minh.id] });
    const own = await getAlbumForViewer(an.id, albumId);
    expect(own.audience).toMatchObject({ mode: "custom", users: [{ id: minh.id }] });
    expect(own.items.map((i) => i.onlyMe)).toEqual([false, true]);
  });

  it("an album with nothing visible is not listed and opens empty", async () => {
    await share({ mode: "friends" });
    expect(await listSharedAlbums(lan.id)).toEqual([]);
    expect(await getAlbumForViewer(lan.id, albumId)).toMatchObject({ count: 0, cover: null, items: [] });
  });

  it("'all friends' means friends at save time", async () => {
    await share({ mode: "friends" });
    await makeFriends(an, khoa);
    await denied(khoa);
    expect((await getAlbumForViewer(minh.id, albumId)).count).toBe(1);
  });

  it("can be shared on creation, only with friends", async () => {
    const make = (audience: Aud) =>
      call(createAlbum, "POST", "/api/albums", { cookie: an.cookie, body: { title: "Mới", audience } });
    const bad = await make({ mode: "custom", userIds: [khoa.id] });
    expect(bad.status).toBe(422);
    expect(bad.body.error.fields.audience).toBe(msg.audienceNotFriend);
    expect(await listMyAlbums(an.id)).toHaveLength(1);
    const ok = await make({ mode: "custom", userIds: [minh.id] });
    expect((await getAlbumForViewer(minh.id, ok.body.album.id)).title).toBe("Mới");
    expect((await share({ mode: "custom", userIds: [khoa.id] })).status).toBe(422);
  });

  it("removing a viewer takes effect at once and leaves entry access alone", async () => {
    await share({ mode: "custom", userIds: [minh.id] });
    await share({ mode: "private" });
    await denied(minh);
    expect((await call(getEntry, "GET", "/x", { cookie: minh.cookie, params: { id: forMinh } })).status).toBe(200);
  });

  it("unfriending revokes both directions and re-friending does not restore access", async () => {
    await share({ mode: "custom", userIds: [minh.id] });
    const theirs = await call(createAlbum, "POST", "/api/albums", {
      cookie: minh.cookie,
      body: { title: "Của Minh", audience: { mode: "friends" } },
    });
    const theirId = theirs.body.album.id as string;
    expect((await getAlbumForViewer(an.id, theirId)).title).toBe("Của Minh");

    await call(unfriend, "DELETE", "/x", { cookie: an.cookie, params: { userId: minh.id } });
    await denied(minh);
    await expect(getAlbumForViewer(an.id, theirId)).rejects.toMatchObject({ status: 404 });
    await makeFriends(an, minh);
    await denied(minh);
    await expect(getAlbumForViewer(an.id, theirId)).rejects.toMatchObject({ status: 404 });
  });

  it("a stale audience row without a friendship is not enough", async () => {
    await getDb().insert(schema.albumAudience).values({ albumId, userId: khoa.id });
    await denied(khoa);
    expect(await listSharedAlbums(khoa.id)).toEqual([]);
  });

  it("sharing an album changes neither entry audiences nor the default audience", async () => {
    const rows = () => getDb().select().from(schema.entryAudience);
    const last = async () =>
      (await getDb().select({ l: schema.users.lastAudience }).from(schema.users).where(eq(schema.users.id, an.id)))[0].l;
    const before = [await rows(), await last()];
    await share({ mode: "friends" });
    expect([await rows(), await last()]).toEqual(before);
  });
});
