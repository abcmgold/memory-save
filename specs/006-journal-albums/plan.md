# Implementation Plan: Album nhật ký và chế độ xem lại

**Branch**: `006-journal-albums` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-journal-albums/spec.md`

## Summary

Người dùng gom bài nhật ký vào album, đăng thẳng bài mới vào album, chia sẻ album cho bạn bè như nhật ký, và xem lại album
như một đoạn video gồm các tấm ảnh rơi chồng lên nhau.

Kỹ thuật chính:

- Ba bảng mới: `albums`, `album_entries`, `album_audience`.
- Quyền xem album dùng cùng luật với bài. Bài bên trong vẫn lọc theo quyền của từng bài, ngay trong SQL.
- Đăng bài và đưa vào album nằm trong một transaction.
- Trình chiếu là trang riêng, trạng thái là reducer thuần, chuyển động bằng CSS.

Chi tiết: [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5 (strict), Node.js ≥ 22

**Primary Dependencies**: Không thêm. Next.js 16.4.6 (App Router), React 19, Tailwind v4, Drizzle, zod.

**Storage**: PostgreSQL (Neon / PGlite local), migration `0005` chỉ thêm bảng. Ảnh giữ nguyên trên R2.

**Testing**: Vitest; unit cho luật truy cập và trình chiếu, integration trên PGlite.

**Target Platform**: Vercel (Node runtime) và trình duyệt di động

**Project Type**: Web application (một project Next.js full-stack)

**Performance Goals**: tấm đầu tiên hiện trong 2 giây (SC-003); album 20 bài chạy 60–75 giây (SC-004).

**Constraints**: tối đa 300 bài mỗi album; chỉ ký URL một ảnh mỗi bài; dùng tốt từ 360px; giao diện tiếng Việt, route tiếng
Anh.

**Scale/Scope**: < 100 người dùng. 4 file route API mới, 3 trang mới, sửa 5 trang hoặc form có sẵn.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Nguyên tắc | Đánh giá | Kết quả |
|---|---|---|
| **I. Đơn giản trước tiên** | Không thêm dependency hay dịch vụ. Dùng lại `resolveAudience`, `AudienceField`, luật truy cập và API danh sách bài. Không phân trang vì có trần 300. | ✅ PASS |
| **II. Riêng tư mặc định** | Album mới là "Chỉ mình tôi". Chỉ chia sẻ cho bạn bè. Chia sẻ album không đổi người xem của bài; bài ẩn không lộ, kể cả qua số bài và ảnh bìa. Hủy kết bạn thu hồi ngay. Không có quyền → 404. | ✅ PASS |
| **III. Logic có test** | Test cả ca bị từ chối: người lạ, bạn không được chọn, bị bỏ, hủy kết bạn, thêm bài của người khác, người xem gọi API sửa. Reducer trình chiếu và thứ tự bài có test. | ✅ PASS |
| **IV. Media an toàn** | Không có upload mới. URL ảnh chỉ được ký cho bài người gọi xem được; đường dự phòng đi qua `/api/photos` có kiểm tra quyền. | ✅ PASS |
| **V. Dữ liệu bền vững** | Migration chỉ thêm bảng. Xóa album không xóa bài hay ảnh, có test. Xóa cần xác nhận. `pg_dump` bao gồm bảng mới. | ✅ PASS |
| **Quy trình** | Đụng phân quyền và lược đồ → rà soát riêng theo II và V trước khi merge. | ✅ ghi nhận |

**Re-check sau Phase 1**: thiết kế không thêm thành phần nào ngoài bảng trên → ✅ PASS.

## Project Structure

### Documentation (this feature)

```text
specs/006-journal-albums/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/api.md
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
drizzle/0005_albums.sql                  # mới (drizzle-kit generate)
scripts/backup.ts                        # đếm thêm 3 bảng trong manifest
src/
├── proxy.ts                             # + /albums/:path*
├── lib/
│   ├── types.ts · messages.ts           # kiểu Album*, thông báo, MAX_ALBUM_TITLE, MAX_ALBUM_ENTRIES
│   └── album-player.ts                  # mới, thuần: reducer trình chiếu, góc xoay
├── server/
│   ├── db/schema.ts                     # + albums, albumEntries, albumAudience
│   ├── domain/access.ts                 # + canViewAlbum, canEditAlbum
│   ├── http/album-schemas.ts            # mới
│   ├── http/entry-schemas.ts            # + albumId (chỉ khi tạo); xuất AudienceBody
│   └── services/
│       ├── albums.ts                    # mới: tạo, sửa, xóa, thêm, bỏ, danh sách, chi tiết
│       ├── album-page.ts                # mới: loadAlbumOr404
│       ├── entries.ts                   # createEntry nhận albumId trong transaction
│       ├── moments.ts                   # tách điều kiện "được chia sẻ với tôi" để dùng chung
│       └── friends.ts                   # unfriend xóa thêm album_audience
├── app/
│   ├── api/albums/route.ts
│   ├── api/albums/[id]/route.ts
│   ├── api/albums/[id]/entries/route.ts
│   ├── api/albums/[id]/entries/[entryId]/route.ts
│   └── (app)/
│       ├── albums/page.tsx · loading.tsx
│       ├── albums/[id]/page.tsx · loading.tsx
│       ├── albums/[id]/play/page.tsx · loading.tsx
│       ├── journal/new/page.tsx · camera/page.tsx   # truyền danh sách album
│       └── moments/page.tsx                         # dải album được chia sẻ
└── components/
    ├── albums/                          # mới: AlbumCard, AlbumForm, AlbumActions, AddEntriesSheet, AlbumSelect,
    │                                    #      AlbumPlayer
    ├── journal/DayStrip.tsx             # + nút Album
    ├── journal/EntryForm.tsx            # + ô chọn album
    ├── camera/QuickPost.tsx · ReviewStep.tsx   # + ô chọn album
    └── ui/BottomNav.tsx                 # "Nhật ký" sáng khi ở /albums
tests/
├── unit/album-player.test.ts            # mới
└── integration/albums.test.ts · album-access.test.ts   # mới
```

**Structure Decision**: giữ cấu trúc của 001–005: logic thuần trong `domain` và `lib`, nghiệp vụ trong `services`, Route
Handler mỏng, trang đọc dữ liệu trực tiếp từ service.

## Complexity Tracking

Không có vi phạm.
