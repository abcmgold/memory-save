---

description: "Task list for 006 Album nhật ký và chế độ xem lại"
---

# Tasks: Album nhật ký và chế độ xem lại

**Input**: Design documents from `/specs/006-journal-albums/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: BẮT BUỘC theo Constitution III và SC-005, SC-006, gồm cả ca bị từ chối. Test viết trước và phải đỏ trước khi
viết code tương ứng.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: chạy song song được (khác file, không phụ thuộc task chưa xong)
- **[Story]**: US1 tạo album, gom bài cũ · US2 đăng thẳng vào album · US3 xem lại kiểu video · US4 chia sẻ album

---

## Phase 1: Setup

- [X] T001 Đọc hướng dẫn Next.js 16 trước khi viết code (AGENTS.md), trong `node_modules/next/dist/docs/01-app/`:
  `01-getting-started/03-layouts-and-pages.md`, `01-getting-started/15-route-handlers.md`,
  `03-api-reference/03-file-conventions/dynamic-routes.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: lược đồ, kiểu và thông báo dùng chung.

- [X] T002 Thêm bảng `albums`, `albumEntries`, `albumAudience` vào `src/server/db/schema.ts`: `data-model.md` ›
  `albums.title`, `data-model.md` › `albums.audience_mode`, khóa và chỉ mục của `data-model.md` › `album_entries`,
  `data-model.md` › `album_audience`
- [X] T003 Sinh `drizzle/0005_albums.sql` bằng `npm run db:generate -- --name albums`; đọc lại file, chỉ được có
  CREATE TABLE, CREATE INDEX và khóa ngoại (phụ thuộc T002)
- [X] T004 [P] Thêm `AlbumSummary`, `AlbumItem`, `Album`, `AlbumOption` vào `src/lib/types.ts` theo data-model.md › Kiểu dùng
  chung
- [X] T005 [P] Thêm vào `src/lib/messages.ts`: `MAX_ALBUM_TITLE`, `MAX_ALBUM_ENTRIES` và thông báo thiếu tên, tên quá dài,
  album không còn, album đầy, có bài không hợp lệ (contracts/api.md)

**Checkpoint**: `npm run typecheck` xanh, DB test chạy được migration mới.

---

## Phase 3: User Story 1 - Tạo album và gom bài cũ vào (Priority: P1) 🎯 MVP

**Goal**: tạo, đổi tên, xóa album; thêm nhiều bài cũ, bỏ từng bài; xem album theo thứ tự thời gian. Album chỉ chủ xem được.

**Independent Test**: thêm 3 bài khác ngày vào album, thấy đúng thứ tự; bỏ 1 bài rồi xóa album, cả 3 bài vẫn còn.

### Tests (viết trước, phải đỏ)

- [X] T006 [P] [US1] Viết `tests/integration/albums.test.ts`: tạo (tên trống, 60 và 61 ký tự, trùng tên), đổi tên, danh sách
  mới trước; thêm nhiều bài một lần, thêm lại không trùng, thứ tự tăng dần kể cả cùng ngày giờ, đổi ngày giờ của bài thì vị
  trí đổi; ảnh bìa, `photoCount`, `excerpt`; giới hạn 300 (vượt thì không thêm bài nào, bài đã có không bị tính lại); một bài
  trong hai album; bỏ bài và xóa album giữ nguyên bài lẫn ảnh (SC-006); xóa bài thì bài rời album
- [X] T007 [P] [US1] Viết `tests/integration/album-access.test.ts`: người lạ và bạn bè mở, sửa, xóa, thêm, bỏ ở album của người
  khác đều 404; thêm bài của người khác và bài không tồn tại nhận cùng một lỗi 422, kể cả khi bài đó được chia sẻ cho mình;
  mọi route `/api/albums` không có phiên → 401 (contracts/api.md)

### Implementation

- [X] T008 [P] [US1] Tạo `src/server/http/album-schemas.ts`: body tạo, sửa, thêm bài (contracts/api.md); xuất `AudienceBody` từ
  `src/server/http/entry-schemas.ts` để dùng lại
- [X] T009 [P] [US1] Thêm `canViewAlbum`, `canEditAlbum` vào `src/server/domain/access.ts` (cùng luật với bài, data-model.md ›
  Quy tắc truy cập)
- [X] T010 [US1] Tạo `src/server/services/albums.ts`: `createAlbum`, `updateAlbum`, `deleteAlbum`, `listMyAlbums`,
  `listAlbumOptions`, `getAlbumForViewer` (tạm thời chỉ chủ xem được), `addEntriesTx` (khóa dòng album, research R4),
  `addEntries`, `removeEntry`; bỏ khoảng trắng đầu cuối và kiểm tra theo `data-model.md` › `albums.title`
  (phụ thuộc T002, T004, T005, T009)
- [X] T011 [US1] Tạo route `src/app/api/albums/route.ts`, `src/app/api/albums/[id]/route.ts`,
  `src/app/api/albums/[id]/entries/route.ts`, `src/app/api/albums/[id]/entries/[entryId]/route.ts` (phụ thuộc T008, T010)
- [X] T012 [P] [US1] Tạo `src/server/services/album-page.ts` với `loadAlbumOr404`, theo mẫu
  `src/server/services/entry-page.ts` (phụ thuộc T010)
- [X] T013 [P] [US1] Tạo `src/components/albums/AlbumCard.tsx` (bìa, bìa mặc định, tên, số bài) và
  `src/components/albums/AlbumForm.tsx` (sheet nhập tên, dùng cho tạo và đổi tên)
- [X] T014 [P] [US1] Tạo `src/components/albums/AddEntriesSheet.tsx`: bài của mình từ `GET /api/entries?scope=mine`, tải dần,
  chọn nhiều, bài đã có trong album được đánh dấu và khóa, báo khi vượt giới hạn
- [X] T015 [US1] Tạo `src/components/albums/AlbumActions.tsx` (phụ thuộc T013): đổi tên, xóa album (lời xác nhận nói rõ bài và ảnh vẫn còn),
  bỏ từng bài
- [X] T016 [US1] Tạo trang `src/app/(app)/albums/page.tsx`, `src/app/(app)/albums/loading.tsx`,
  `src/app/(app)/albums/[id]/page.tsx`, `src/app/(app)/albums/[id]/loading.tsx`, có trạng thái trống; ảnh dùng
  `loading="lazy"` (phụ thuộc T011–T015)
- [X] T017 [US1] Thêm `/albums/:path*` vào `src/proxy.ts` và `/albums` vào danh sách mong đợi của
  `tests/unit/proxy.test.ts`; thêm nút Album vào `src/components/journal/DayStrip.tsx`; cho "Nhật ký" sáng ở `/albums` trong
  `src/components/ui/BottomNav.tsx`; thêm icon còn thiếu vào `src/components/ui/icons.tsx`

**Checkpoint**: US1 dùng được độc lập, T006 và T007 xanh.

---

## Phase 4: User Story 2 - Đăng nhật ký mới thẳng vào album (Priority: P2)

**Goal**: chọn album ngay khi viết bài hoặc đăng nhanh.

**Independent Test**: đăng một bài và một ảnh nhanh có chọn album; cả hai có trong album và Nhật ký.

### Tests (viết trước, phải đỏ)

- [X] T018 [P] [US2] Bổ sung `tests/integration/entries.test.ts` và `tests/integration/quick-post.test.ts`: đăng kèm `albumId`;
  album đã xóa, của người khác hoặc đã đầy → 422 `fields.albumId`, không tạo bài và ảnh vẫn ở trạng thái chờ; người xem của
  bài đúng như form; `PATCH` bỏ qua `albumId`; `Entry` trả về không có thông tin album

### Implementation

- [X] T019 [US2] Thêm `albumId` vào `CreateEntryBody` và loại khỏi `UpdateEntryBody` trong
  `src/server/http/entry-schemas.ts`; `createEntry` trong `src/server/services/entries.ts` gọi `addEntriesTx` cùng transaction,
  đổi lỗi album sang `fields.albumId` (research R5)
- [X] T020 [P] [US2] Tạo `src/components/albums/AlbumSelect.tsx`: không bắt buộc, mặc định không chọn, ẩn khi chưa có album, hiện
  lỗi của trường
- [X] T021 [US2] Gắn vào `src/components/journal/EntryForm.tsx` (chỉ khi tạo) và `src/app/(app)/journal/new/page.tsx`:
  đọc `?album=` và chọn sẵn nếu là album của mình; đi từ album thì Hủy và đăng xong đều quay về album; album không còn thì bỏ
  lựa chọn, giữ nguyên nội dung và ảnh (phụ thuộc T019, T020)
- [X] T022 [US2] Gắn vào `src/components/camera/QuickPost.tsx`, `src/components/camera/ReviewStep.tsx` và
  `src/app/(app)/camera/page.tsx`; nút "Đăng" vẫn nằm trong màn hình 360×640 (phụ thuộc T019, T020)
- [X] T023 [US2] Thêm nút "Viết bài mới" (`/journal/new?album=<id>`) vào `src/app/(app)/albums/[id]/page.tsx`

**Checkpoint**: US1 và US2 chạy độc lập, T018 xanh.

---

## Phase 5: User Story 3 - Xem lại album như một đoạn video (Priority: P3)

**Goal**: trình chiếu toàn màn hình, các tấm rơi chồng lên nhau từ cũ đến mới.

**Independent Test**: album 5 bài có bài chỉ chữ và bài nhiều ảnh, tự chạy đủ 5 tấm tới màn kết; dừng, tới, lùi, thoát đều đúng.

### Tests (viết trước, phải đỏ)

- [X] T024 [P] [US3] Viết `tests/unit/album-player.test.ts` theo data-model.md › Trạng thái trình chiếu: chạy hết album đúng thứ
  tự; ảnh chưa sẵn sàng thì chờ; dừng khi đang chờ ảnh; tới và lùi giữ trạng thái dừng; lùi ở bài đầu, tới ở bài cuối; xem lại
  từ đầu; album 1 bài; góc xoay cố định theo id; chỉ giữ 5 tấm trên cùng

### Implementation

- [X] T025 [US3] Tạo `src/lib/album-player.ts`: reducer, góc xoay, danh sách tấm hiển thị, hằng số 3 giây và 8 giây
- [X] T026 [P] [US3] Thêm keyframes tấm rơi và biến thể `prefers-reduced-motion` (hiện dần) vào `src/app/globals.css`
- [X] T027 [US3] Tạo `src/components/albums/AlbumPlayer.tsx` theo research R7: tấm ảnh và tấm chữ, tiến độ, chạm và bàn phím
  (phím cách, mũi tên, Esc), tải trước 2 ảnh, dự phòng `/api/photos/:id/display`, tự dừng khi ẩn trang, Screen Wake Lock, màn
  kết; có nhãn cho trình đọc màn hình (phụ thuộc T025, T026)
- [X] T028 [US3] Tạo `src/app/(app)/albums/[id]/play/page.tsx` và `src/app/(app)/albums/[id]/play/loading.tsx`: không có bài thì
  chuyển về album; thêm nút "Xem lại" vào `src/app/(app)/albums/[id]/page.tsx`, tắt khi album trống (phụ thuộc T027)

**Checkpoint**: US3 chạy với album của mình, T024 xanh.

---

## Phase 6: User Story 4 - Chia sẻ album cho bạn bè (Priority: P4)

**Goal**: chọn người xem album như nhật ký; bạn bè chỉ thấy những bài họ có quyền xem.

**Independent Test**: kịch bản A, B, C trong spec.md › User Story 4.

### Tests (viết trước, phải đỏ)

- [X] T029 [P] [US4] Bổ sung `tests/integration/album-access.test.ts`: mặc định "Chỉ mình tôi"; "Tất cả bạn bè" không gồm bạn kết
  sau; chọn người không phải bạn → 422; người xem chỉ nhận bài họ xem được, `count` và `cover` không lộ bài ẩn, không có
  `audience` hay `onlyMe`; album không có bài xem được thì không có trong danh sách nhưng mở ra là album trống; bỏ người xem và
  hủy kết bạn (cả hai chiều) → 404 ngay, kết bạn lại không tự có quyền; người xem gọi API sửa → 404; chia sẻ album không đổi
  `entry_audience` hay `users.last_audience`
- [X] T030 [P] [US4] Bổ sung `tests/integration/username-privacy.test.ts`: album được chia sẻ không lộ tên đăng nhập hay email
  của chủ

### Implementation

- [X] T031 [US4] Tách điều kiện "được chia sẻ với tôi và đang là bạn" trong `src/server/services/moments.ts` thành hàm dùng
  chung, giữ nguyên hành vi của `listShared` (research R2)
- [X] T032 [US4] Trong `src/server/services/albums.ts`: ghi người xem bằng `resolveAudience` khi tạo và sửa theo
  `data-model.md` › `albums.audience_mode`; mở `getAlbumForViewer` cho người xem, lọc bài bằng hàm ở T031; thêm
  `listSharedAlbums` (phụ thuộc T031)
- [X] T033 [P] [US4] `unfriend` trong `src/server/services/friends.ts` xóa thêm `album_audience` theo cả hai chiều (research R3)
- [X] T034 [US4] Thêm lựa chọn người xem (`AudienceField`) vào `src/components/albums/AlbumForm.tsx`, kèm lời nhắc và số bài đang
  để "Chỉ mình tôi" (FR-A22); truyền danh sách bạn từ `src/app/(app)/albums/page.tsx` và
  `src/app/(app)/albums/[id]/page.tsx` (phụ thuộc T032)
- [X] T035 [US4] Trang `src/app/(app)/albums/[id]/page.tsx` cho người xem: hiện tên chủ album, không có nút sửa, thông báo khi
  album trống không nhắc tới bài ẩn, nút quay lại về `/moments`; chủ album thấy nhãn người xem hiện tại (phụ thuộc T032)
- [X] T036 [US4] Thêm dải album được chia sẻ, ẩn khi trống, vào `src/app/(app)/moments/page.tsx` (phụ thuộc T032)

**Checkpoint**: cả bốn user story chạy, T029 và T030 xanh.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T037 [P] Thêm ba bảng mới vào phần đếm dòng của manifest trong `scripts/backup.ts`
- [X] T038 [P] Thêm một album mẫu có chia sẻ vào `scripts/seed-local.ts`
- [X] T039 [P] Cập nhật `README.md`: tính năng album và liên kết tới `specs/006-journal-albums/`
- [X] T040 Rà soát riêng phân quyền và lược đồ theo Constitution II và V, đối chiếu `src/server/services/albums.ts` và
  `drizzle/0005_albums.sql` với `specs/006-journal-albums/data-model.md`
- [X] T041 Chạy typecheck, lint, toàn bộ test và `npm run build:app`, rồi làm hết
  `specs/006-journal-albums/quickstart.md` ở màn hình 360px, gồm đo SC-003 và SC-004

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1. US1 chặn các story còn lại vì chúng cần album và bài.
- Sau US1: US2, US3 và US4 không phụ thuộc nhau về chức năng. US2, US3 và US4 cùng sửa `src/app/(app)/albums/[id]/page.tsx`
  (T023, T028, T034, T035) nên các task đó làm lần lượt.
- Trong mỗi story: test đỏ → service → route → giao diện.
- Phase 7 sau khi xong các story muốn phát hành.

```text
Setup → Foundational → US1 ─┬─ US2 ─┐
                            ├─ US3 ─┼─ Polish
                            └─ US4 ─┘
```

## Parallel Examples

- **Foundational**: T004 và T005.
- **US1**: T006 và T007; T008 và T009; sau T010: T012, T013, T014.
- **US2**: T018 và T020.
- **US3**: T024 và T026.
- **US4**: T029 và T030; T031 và T033.
- **Polish**: T037, T038, T039.

## Implementation Strategy

1. **MVP**: Phase 1–3. Dùng được ngay để gom bài cũ, album chỉ mình chủ xem.
2. Thêm US2, rồi US3, rồi US4; dừng ở mỗi checkpoint để chạy test và xem thử.
3. Trước US4, album của người khác luôn trả 404, nên phát hành sớm cũng không lộ dữ liệu.
4. Chỉ commit và push khi người dùng xác nhận.
