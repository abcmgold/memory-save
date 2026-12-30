# API Contract: 006 Album nhật ký

Quy ước chung (phiên đăng nhập, kiểm tra origin, dạng lỗi `{ error: { code, message, fields? } }`) như
[001 contracts/api.md](../../001-daily-journal/contracts/api.md). Mọi route cần đăng nhập, không thì 401. Kiểu dữ liệu ở
[data-model.md](../data-model.md).

Trang đọc dữ liệu trực tiếp từ service phía server nên không có API `GET` cho album.

| Method và đường dẫn | Body | Thành công | Lỗi riêng |
|---|---|---|---|
| `POST /api/albums` | `{ title, audience? }` | 201 `{ album: { id, title } }` | 400 `fields.title`; 422 `fields.audience` (không phải bạn) |
| `PATCH /api/albums/:id` | `{ title?, audience? }` | 200 `{ album: { id, title } }` | như trên; 404 |
| `DELETE /api/albums/:id` | – | 204 | 404 |
| `POST /api/albums/:id/entries` | `{ entryIds: uuid[] }`, 1–300 | 200 `{ added, count }` | 404 album; 422 `fields.entryIds` (có bài không hợp lệ, hoặc vượt 300) |
| `DELETE /api/albums/:id/entries/:entryId` | – | 204, kể cả khi bài đã không còn trong album | 404 album |

- Bỏ `audience` khi tạo → `private`.
- `POST …/entries`: bài đã có trong album được bỏ qua, không lỗi; `added` chỉ đếm bài mới. Có lỗi thì không thêm bài nào.
- 404 giống nhau cho album không tồn tại, album của người khác và album chỉ được xem.

## Sửa: `POST /api/entries`

Thêm trường `albumId?: uuid | null`. Bài và liên kết album cùng ghi hoặc cùng hủy.

- Album không còn hoặc không phải của mình → 422 `fields.albumId` = "Album này không còn nữa. Hãy chọn album khác."
- Album đã đủ 300 bài → 422 `fields.albumId` nêu rõ giới hạn.
- `Entry` trả về không có thông tin album (FR-A21). `PATCH /api/entries/:id` bỏ qua `albumId`.

## Trang

| Đường dẫn | Ai vào được | Nội dung |
|---|---|---|
| `/albums` | Người đăng nhập | Album của mình, nút tạo |
| `/albums/[id]` | Chủ, người xem album | Danh sách bài, "Xem lại"; chủ có thêm bài, sửa, xóa, người xem |
| `/albums/[id]/play` | Như trên | Trình chiếu; album không có bài xem được → chuyển về `/albums/[id]` |
| `/journal/new?album=<id>` | Người đăng nhập | Chọn sẵn album nếu là của mình, không thì bỏ qua |
| `/moments` | Người đăng nhập | Thêm dải album được chia sẻ |

Không có quyền → trang 404. Chưa đăng nhập → 307 về `/login?next=…`.
