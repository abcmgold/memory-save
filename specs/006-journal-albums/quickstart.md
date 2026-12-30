# Quickstart: kiểm tra tính năng album

## Chuẩn bị

```bash
npm install
npm run dev:local      # app ở http://localhost:3000, Postgres local tự chạy migration
```

Cần ba tài khoản: A và B là bạn, A và C là bạn.

## Kiểm tra tự động

```bash
npm run typecheck
npm run lint
npm test
```

Phải xanh: `albums.test.ts`, `album-access.test.ts` (tích hợp), `album-player.test.ts` và `proxy.test.ts` (unit).

## Kiểm tra bằng tay (màn hình 360px)

1. **Gom bài cũ (US1)**: A vào Nhật ký → Album → tạo "Đà Lạt 2026" → Thêm bài cũ → chọn 3 bài khác ngày. Album hiện đủ 3
   bài, cũ trước. Bỏ 1 bài rồi xóa album: cả 3 bài vẫn còn trong Nhật ký.
2. **Đăng vào album (US2)**: từ album bấm "Viết bài mới", album được chọn sẵn; đăng xong bài có trong album và Nhật ký.
   Làm lại với đăng nhanh. Mở form, xóa album ở tab khác rồi lưu: có báo lỗi, nội dung và ảnh còn nguyên, chọn lại lưu được.
3. **Xem lại (US3)**: album có bài một ảnh, nhiều ảnh và chỉ chữ → "Xem lại". Các tấm rơi chồng lên nhau từ cũ đến mới, tới
   màn kết. Thử dừng, tới, lùi, phím cách, mũi tên, Esc, nút Back, chuyển ứng dụng, và bật giảm chuyển động.
4. **Chia sẻ (US4)**: album 3 bài, 2 bài cho B xem, 1 bài chỉ mình A. A chia sẻ album cho B: có lời nhắc 1 bài đang để riêng
   tư. B thấy album ở Khoảnh khắc ghi 2 bài, xem lại đúng 2 bài, không có nút sửa. C mở đường dẫn nhận 404. A hủy kết bạn
   với B: B tải lại nhận 404.
5. **Thời lượng (SC-004)**: album 20 bài chạy hết không cần chạm trong 1 phút đến 1 phút 15 giây.

Kết quả mong đợi chi tiết: [spec.md](./spec.md), [contracts/api.md](./contracts/api.md).
