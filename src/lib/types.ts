// API shapes shared by server and client — contracts/api.md › Kiểu dùng chung
export type UserRef = { id: string; handle: string; displayName: string }; // never the username (FR-038)
export type PhotoRef = { id: string; width: number; height: number; thumbUrl: string; displayUrl: string };
export type AudienceMode = "private" | "friends" | "custom";
export type Audience = { mode: AudienceMode; users: UserRef[] };
export type AudienceInput = { mode: AudienceMode; userIds?: string[] };
export type Entry = {
  id: string;
  title: string | null;
  body: string | null;
  eventAt: string; // "YYYY-MM-DDTHH:mm" local
  kind: "journal" | "quick";
  author: UserRef;
  photos: PhotoRef[];
  isOwner: boolean;
  audience?: Audience; // owner only
  createdAt: string;
  updatedAt: string;
};
// 006-journal-albums data-model.md › Kiểu dùng chung. `count`, `cover` and `items` only cover entries the viewer may see.
export type AlbumSummary = {
  id: string;
  title: string;
  owner: UserRef;
  isOwner: boolean;
  count: number;
  cover: PhotoRef | null;
};
export type AlbumItem = {
  id: string; // entry id
  eventAt: string; // "YYYY-MM-DDTHH:mm" local
  title: string | null;
  excerpt: string | null; // first 200 characters of the body
  photo: PhotoRef | null; // first photo
  photoCount: number;
  onlyMe?: boolean; // owner only: nobody else can see this entry
};
export type Album = AlbumSummary & { items: AlbumItem[]; audience?: Audience }; // audience: owner only
export type AlbumOption = { id: string; title: string };
export type Page<T> = { items: T[]; nextCursor: string | null };
