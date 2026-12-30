# Data Model: 006 Album nhật ký

Migration: `drizzle/0005_albums.sql`, chỉ thêm bảng, không sửa dữ liệu cũ (Nguyên tắc V).

## albums (mới)

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | uuid | PK, mặc định ngẫu nhiên | |
| `owner_id` | uuid | NOT NULL, FK → `users.id` ON DELETE CASCADE | Không đổi sau khi tạo |
| `title` | text | NOT NULL, `albums_title_length`: `char_length(btrim(title)) BETWEEN 1 AND 60` | Được trùng tên (FR-A01) |
| `audience_mode` | text | NOT NULL DEFAULT `'private'`, CHECK `IN ('private','friends','custom')` | FR-A15 |
| `created_at` | timestamptz | NOT NULL DEFAULT now() | |

Chỉ mục: `albums_owner_idx (owner_id, created_at DESC)`.

## album_entries (mới)

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `album_id` | uuid | FK → `albums.id` ON DELETE CASCADE |
| `entry_id` | uuid | FK → `entries.id` ON DELETE CASCADE |
| `created_at` | timestamptz | NOT NULL DEFAULT now() |

Khóa chính `(album_id, entry_id)` (FR-A07). Chỉ mục `album_entries_entry_idx (entry_id)` cho CASCADE khi xóa bài.

## album_audience (mới)

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `album_id` | uuid | FK → `albums.id` ON DELETE CASCADE |
| `user_id` | uuid | FK → `users.id` ON DELETE CASCADE |
| `created_at` | timestamptz | NOT NULL DEFAULT now() |

Khóa chính `(album_id, user_id)`. Chỉ mục `album_audience_user_idx (user_id, album_id)`.

## Luật do ứng dụng giữ

- **Cùng chủ**: chỉ chèn `album_entries` khi `albums.owner_id = entries.owner_id = người gọi`. Bài không phải của mình và
  bài không tồn tại nhận cùng một lỗi (FR-A17).
- **Tối đa 300 bài mỗi album** (FR-A09), kiểm tra khi đang khóa dòng album (research R4).
- **Người xem**: `resolveAudience` như bài viết; chọn "một số bạn" mà không chọn ai thì thành "Chỉ mình tôi".
- **Hủy kết bạn**: xóa `album_audience` giữa hai người theo cả hai chiều, cùng transaction với `entry_audience`.

## Quy tắc truy cập

| Người gọi | Xem album | Bài thấy được | Sửa, xóa, thêm, bỏ, đổi người xem |
|---|---|---|---|
| Chủ album | Có | Tất cả | Có |
| Có trong `album_audience` và đang là bạn | Có | Chỉ bài có `entry_audience` cho chính họ | 404 |
| Người khác, khách | 404 (khách: 401 ở API, về `/login` ở trang) | Không | 404 |

## Thứ tự

- Bài trong album: `event_at ASC, entries.created_at ASC, entries.id ASC` (FR-A04).
- Ảnh bìa: ảnh `position` nhỏ nhất của bài **xem được** có ảnh và đứng cuối theo thứ tự trên (FR-A02).
- Danh sách album: `created_at DESC, id DESC`.

## Kiểu dùng chung (`src/lib/types.ts`)

```ts
type AlbumSummary = { id: string; title: string; owner: UserRef; isOwner: boolean; count: number; cover: PhotoRef | null };
type AlbumItem = {
  id: string; // id bài
  eventAt: string; // "YYYY-MM-DDTHH:mm"
  title: string | null;
  excerpt: string | null; // 200 ký tự đầu của nội dung
  photo: PhotoRef | null; // ảnh đầu tiên
  photoCount: number;
  onlyMe?: boolean; // chỉ trả cho chủ: bài chưa có ai khác xem được
};
type Album = AlbumSummary & { items: AlbumItem[]; audience?: Audience }; // audience chỉ trả cho chủ
type AlbumOption = { id: string; title: string }; // ô chọn album trong form
```

`count` luôn là số bài người gọi xem được. Server không trả số bài bị ẩn cho người xem.

## Trạng thái trình chiếu (chỉ ở client)

```text
loading ──ảnh sẵn sàng / lỗi / quá 8 giây──► playing ──3 giây──► loading (bài kế) … bài cuối ──3 giây──► ended
playing ⇄ paused (chạm, phím cách, chuyển ứng dụng)
tới / lùi: đổi bài ngay, giữ nguyên đang chạy hay đang dừng; lùi ở bài đầu thì đứng yên; tới ở bài cuối → ended
ended ──xem lại──► loading (bài đầu);  ended ──lùi──► bài cuối
```
