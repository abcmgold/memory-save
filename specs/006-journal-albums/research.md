# Research: 006 Album nhật ký và chế độ xem lại

Không còn mục NEEDS CLARIFICATION. Các quyết định dưới đây dựa trên code hiện có và tài liệu Next.js trong
`node_modules/next/dist/docs/`.

## R1. Lưu album

- **Quyết định**: ba bảng mới `albums`, `album_entries`, `album_audience`. `album_audience` theo đúng mẫu `entry_audience`.
- **Lý do**: một bài nằm trong nhiều album (FR-A07) nên cần bảng nối; khóa chính `(album_id, entry_id)` tự chặn trùng;
  khóa ngoại CASCADE tự gỡ bài đã xóa khỏi album và giữ bài khi xóa album.
- **Đã loại**: cột `album_id` trên `entries` (chỉ một album mỗi bài); mảng id trong `albums` (không có khóa ngoại).

## R2. Quyền xem album và bài bên trong

- **Quyết định**: album dùng cùng luật với bài: chủ, hoặc (có dòng trong `album_audience` **và** đang là bạn). Bài trong
  album lọc ngay trong SQL bằng chính điều kiện của "Khoảnh khắc" (có dòng `entry_audience` và đang là bạn), tách thành
  một hàm dùng chung. Số bài và ảnh bìa tính sau khi lọc.
- **Lý do**: chia sẻ album không bao giờ mở thêm quyền xem bài (FR-A16); một nguồn luật duy nhất thì khó lệch.
- **Đã loại**: tự chia sẻ các bài bên trong khi chia sẻ album (đổi người xem của bài mà chủ không chủ động chọn, trái
  Nguyên tắc II); lọc ở giao diện (lộ dữ liệu và số bài ẩn).

## R3. "Tất cả bạn bè" và hủy kết bạn

- **Quyết định**: dùng lại `resolveAudience`: "Tất cả bạn bè" là danh sách bạn lúc lưu. Album mới luôn mặc định "Chỉ mình
  tôi" và không ghi vào `users.last_audience`. `unfriend` xóa thêm dòng `album_audience` hai chiều.
- **Lý do**: giống nhật ký; việc chia sẻ album không làm đổi mặc định của bài viết kế tiếp. Xóa dòng khi hủy kết bạn để
  kết bạn lại không tự khôi phục quyền cũ.

## R4. Thêm bài và giới hạn 300

- **Quyết định**: trong một transaction: khóa dòng album (`FOR UPDATE`), kiểm tra mọi bài đều của mình, đếm bài đang có
  cộng bài thật sự mới, vượt 300 thì từ chối cả lần chọn, rồi chèn với `ON CONFLICT DO NOTHING`.
- **Lý do**: hai tab cùng thêm không thể vượt giới hạn; thêm lại bài đã có là thao tác vô hại (Edge Cases).
- **Đã loại**: đếm không khóa (hai yêu cầu song song vượt 300); trigger DB (khó đọc hơn cho một luật nhỏ).

## R5. Đăng thẳng vào album

- **Quyết định**: `POST /api/entries` nhận thêm `albumId`. `createEntry` gọi hàm thêm bài ở R4 trong cùng transaction.
  Album không còn hoặc không phải của mình → 422 với `fields.albumId`, cả bài bị rollback. `PATCH` không nhận `albumId`.
- **Lý do**: FR-A08 cần cùng thành công hoặc cùng thất bại. Ảnh trở lại trạng thái chờ nên người dùng thử lại được ngay.
- **Đã loại**: client gọi hai API nối nhau (bài có thể đăng xong mà không vào album).

## R6. Tải dữ liệu album

- **Quyết định**: một truy vấn trả tối đa 300 mục rút gọn (`AlbumItem`): ngày giờ, tiêu đề, 200 ký tự đầu, ảnh đầu tiên,
  số ảnh. Không phân trang. Trang album và trang xem lại dùng chung. Ảnh trong danh sách tải khi cuộn tới
  (`loading="lazy"`).
- **Lý do**: có trần 300 nên không cần cursor. Chỉ ký URL cho một ảnh mỗi bài, thay vì tới 10 ảnh nếu trả `Entry` đầy đủ.
- **Đã loại**: phân trang (trình chiếu phải ghép trang giữa chừng); trả `Entry[]` (tới 3.000 ảnh cần ký URL).

## R7. Trình chiếu

- **Quyết định**: trang riêng `/albums/[id]/play`, phủ toàn màn hình (`fixed inset-0`) như bước xem lại của đăng nhanh.
  Trạng thái nằm trong reducer thuần `src/lib/album-player.ts`; chuyển động bằng CSS keyframes, không thêm thư viện.
  - Tấm kế tiếp chỉ hiện khi ảnh đã sẵn sàng; tải trước 2 ảnh. Đồng hồ 3 giây tính từ lúc tấm bắt đầu rơi.
  - Ảnh lỗi: thử lại một lần qua `/api/photos/:id/display` (có kiểm tra quyền, xử lý cả URL đã hết hạn). Vẫn lỗi hoặc
    quá 8 giây thì chiếu tấm chữ và đi tiếp.
  - Chỉ giữ 5 tấm trên cùng trong DOM. Góc xoay tính cố định theo id bài để không nhảy khi lùi.
  - `visibilitychange` → tạm dừng. `prefers-reduced-motion` → hiện dần.
  - Giữ màn hình sáng bằng Screen Wake Lock khi trình duyệt hỗ trợ; không có thì vẫn chạy.
- **Lý do**: route riêng để nút Back của điện thoại quay về album (US3.7). Reducer thuần để test tới, lùi, dừng, kết mà
  không cần trình duyệt. Không giữ màn hình sáng thì máy tự khóa giữa chừng, trái SC-004.
- **Đã loại**: tạo file video (ngoài phạm vi); thư viện animation (Nguyên tắc I); `<dialog>` trong trang album (nút Back
  thoát khỏi album).

## R8. Vị trí trong app

- **Quyết định**: route `/albums`, `/albums/[id]`, `/albums/[id]/play`. Vào từ nút Album ở đầu trang Nhật ký; thanh dưới
  giữ 5 mục, "Nhật ký" sáng khi ở `/albums`. Album được chia sẻ là một dải ngang ở đầu trang "Khoảnh khắc", ẩn khi trống.
- **Lý do**: thanh dưới đã đủ 5 mục ở 360px. `src/proxy.ts` phải thêm `/albums/:path*`, có test kiểm tra sẵn.

## R9. Migration và sao lưu

- **Quyết định**: `drizzle/0005_albums.sql` chỉ thêm bảng, sinh bằng `drizzle-kit generate`. `pg_dump` tự bao gồm bảng
  mới; `scripts/backup.ts` thêm ba bảng vào phần đếm dòng của manifest.
