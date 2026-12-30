# Feature Specification: Album nhật ký và chế độ xem lại

**Feature Branch**: `006-journal-albums`

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Tính năng nhỏ, kiểu đăng bài theo album: user có thể tạo các album và đăng nhật ký vào
album đó hoặc là add các bài cũ vào album, có chế độ để view lại album theo kiểu video từng nhật ký theo dòng thời gian
chồng lên nhau." Bổ sung 2026-12-29: "có thể điều chỉnh là công khai hoặc bạn bè xem được như nhật ký."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tạo album và gom bài cũ vào (Priority: P1)

Người dùng vừa đi Đà Lạt về, đã đăng 8 bài rải rác. Họ tạo album "Đà Lạt 2026", mở danh sách các bài của mình, chọn 8
bài đó rồi thêm vào album trong một lần. Mở album, họ thấy đủ 8 bài theo thứ tự thời gian.

**Why this priority**: Không có album và bài bên trong thì hai phần còn lại không có gì để dùng. Phần này tự nó đã hữu
ích: gom kỷ niệm theo chủ đề.

**Independent Test**: Tạo một album, thêm 3 bài cũ có ngày khác nhau, kiểm tra album hiện đủ 3 bài đúng thứ tự; bỏ 1 bài
khỏi album, bài đó vẫn còn trong "Nhật ký của tôi"; xóa album, cả 3 bài vẫn còn.

**Acceptance Scenarios**:

1. **Given** người dùng chưa có album nào, **When** mở mục Album, **Then** thấy lời mời tạo album đầu tiên.
2. **Given** người dùng nhập tên album hợp lệ, **When** bấm tạo, **Then** album trống được tạo và mở ra, kèm nút thêm bài.
3. **Given** album đang mở, **When** bấm "Thêm bài cũ", **Then** thấy các bài của chính mình, mới nhất trước, tải dần khi
   cuộn; bài đã có trong album được đánh dấu và không chọn lại được.
4. **Given** đã chọn nhiều bài, **When** xác nhận, **Then** tất cả được thêm vào album trong một lần.
5. **Given** album có nhiều bài, **When** xem album, **Then** các bài xếp theo ngày giờ sự kiện, cũ nhất trước.
6. **Given** một bài trong album, **When** bỏ bài khỏi album, **Then** bài rời album nhưng vẫn còn nguyên trong nhật ký.
7. **Given** album của mình, **When** đổi tên, **Then** tên mới hiện ở mọi nơi.
8. **Given** album của mình, **When** xóa và xác nhận, **Then** album mất, mọi bài và ảnh bên trong vẫn còn; lời xác nhận
   nói rõ điều này.

---

### User Story 2 - Đăng nhật ký mới thẳng vào album (Priority: P2)

Đang trong chuyến đi, người dùng viết bài hoặc chụp nhanh và chọn luôn album "Đà Lạt 2026". Bài vừa đăng nằm ngay trong
album, không cần thêm lại sau.

**Why this priority**: Giúp album tự đầy lên khi sự việc đang diễn ra, nhưng vẫn làm được bằng US1 nếu chưa có.

**Independent Test**: Từ một album bấm viết bài mới, đăng, kiểm tra bài có trong album và trong timeline. Đăng nhanh một
ảnh có chọn album, kiểm tra tương tự.

**Acceptance Scenarios**:

1. **Given** album đang mở, **When** bấm "Viết bài mới", **Then** form viết bài mở ra với album đó được chọn sẵn.
2. **Given** form viết bài hoặc bước xem lại ảnh của đăng nhanh, **When** người dùng đã có ít nhất một album, **Then** có
   ô chọn album không bắt buộc, mặc định là không chọn (trừ khi đi từ album).
3. **Given** đã chọn album, **When** đăng thành công, **Then** bài có trong cả album và "Nhật ký của tôi".
4. **Given** đã chọn album, **When** đăng thất bại, **Then** không có bài nào trong album; lựa chọn album còn nguyên để
   thử lại.
5. **Given** bài mới được đăng vào album, **Then** người xem của bài đúng như lựa chọn người xem trên form, album không
   làm thay đổi.

---

### User Story 3 - Xem lại album như một đoạn video (Priority: P3)

Người dùng mở album và bấm "Xem lại". Màn hình chuyển sang toàn màn hình; từng bài lần lượt rơi xuống như một tấm ảnh,
tấm sau chồng lên tấm trước theo dòng thời gian, kèm ngày và lời ghi. Họ chỉ ngồi xem, hoặc chạm để tạm dừng, tới, lùi.

**Why this priority**: Đây là điểm thú vị nhất của tính năng, nhưng cần có album và bài trước.

**Independent Test**: Mở album có 5 bài (có bài chỉ chữ, có bài nhiều ảnh), bấm "Xem lại", không chạm gì: 5 bài hiện lần
lượt từ cũ đến mới, chồng lên nhau, rồi tới màn kết. Xem lại lần nữa, thử tạm dừng, tới, lùi, thoát.

**Acceptance Scenarios**:

1. **Given** album có ít nhất một bài, **When** bấm "Xem lại", **Then** chế độ toàn màn hình mở và tự chạy từ bài cũ nhất
   đến bài mới nhất.
2. **Given** đang chạy, **When** đến bài kế tiếp, **Then** tấm mới hiện chồng lên các tấm trước, các tấm trước vẫn lộ một
   phần phía dưới.
3. **Given** một tấm đang hiện, **Then** thấy ảnh đầu tiên của bài, ngày giờ, tiêu đề hoặc đoạn đầu nội dung; bài nhiều
   ảnh có ghi số ảnh; bài chỉ có chữ hiện dạng tấm chữ.
4. **Given** đang chạy, **When** người dùng tạm dừng, chạy tiếp, tới hoặc lùi, **Then** chế độ xem phản hồi ngay; lùi thì
   tấm trên cùng được nhấc ra.
5. **Given** đang chạy, **Then** có thanh tiến độ cho biết đang ở bài thứ mấy trên tổng số.
6. **Given** bài cuối đã hiện xong, **Then** dừng ở màn kết với lựa chọn xem lại từ đầu hoặc đóng.
7. **Given** đang xem lại, **When** đóng, **Then** quay về đúng album.
8. **Given** album chưa có bài nào, **Then** không bấm "Xem lại" được.

---

### User Story 4 - Chia sẻ album cho bạn bè (Priority: P4)

Người dùng đổi người xem của album "Đà Lạt 2026" từ "Chỉ mình tôi" sang "Tất cả bạn bè" hoặc vài bạn cụ thể, giống
hệt cách chọn người xem của nhật ký. Bạn bè thấy album ở mục "Khoảnh khắc", mở ra xem và bấm "Xem lại" được.

**Why this priority**: Cần album và chế độ xem lại trước; không có phần này thì album vẫn dùng được cho riêng mình.

**Independent Test**: A có album 3 bài: 2 bài chia sẻ cho B, 1 bài chỉ mình A. A chia sẻ album cho B. B thấy album ghi 2
bài, mở và xem lại đúng 2 bài đó; C (bạn không được chọn) mở đường dẫn nhận "không tìm thấy". A bỏ B khỏi người xem album,
B không mở được album nữa nhưng vẫn xem được 2 bài kia.

**Acceptance Scenarios**:

1. **Given** người dùng tạo album, **Then** thấy lựa chọn người xem, mặc định "Chỉ mình tôi".
2. **Given** album của mình, **When** đổi người xem sang "Tất cả bạn bè" hoặc một số bạn, **Then** những người đó thấy
   album ở mục "Khoảnh khắc"; người xem của từng bài bên trong không đổi.
3. **Given** chủ album đang chọn chia sẻ, **Then** thấy lời nhắc rằng bạn bè chỉ xem được những bài đã chia sẻ cho họ,
   kèm số bài trong album đang để "Chỉ mình tôi" (nếu có).
4. **Given** album được chia sẻ cho B, **When** B mở hoặc xem lại, **Then** B chỉ thấy các bài B có quyền xem; số bài và
   ảnh bìa cũng chỉ tính trên các bài đó, không có dấu hiệu về bài bị ẩn.
5. **Given** B xem album của A, **Then** B thấy tên chủ album và không có nút sửa, thêm, bỏ bài hay xóa.
6. **Given** A bỏ B khỏi người xem album hoặc hai người hủy kết bạn, **Then** yêu cầu kế tiếp của B tới album nhận
   "không tìm thấy".

---

### Edge Cases

- Bài bị xóa khỏi nhật ký → tự rời mọi album; album còn lại trống thì vẫn giữ.
- Sửa ngày giờ của bài → vị trí trong album và khi xem lại đổi theo.
- Hai bài cùng ngày giờ → bài tạo trước đứng trước, thứ tự luôn ổn định.
- Thêm lại bài đã có trong album (ví dụ mở hai tab) → không tạo trùng, không báo lỗi.
- Album bị xóa ở tab khác trong khi đang viết bài vào album đó → không đăng dở; báo album không còn và cho chọn lại,
  nội dung và ảnh đang soạn vẫn còn.
- Ảnh kế tiếp tải chậm khi xem lại → chờ ảnh sẵn sàng rồi mới hiện tấm; ảnh không tải được thì hiện tấm chữ và đi tiếp.
- Chuyển sang ứng dụng khác khi đang xem lại → tự tạm dừng.
- Thiết bị bật chế độ giảm chuyển động → các tấm hiện dần thay vì rơi và xoay.
- Album đạt giới hạn số bài → báo rõ giới hạn, không thêm bài nào của lần chọn đó.
- Album được chia sẻ nhưng người xem không có quyền xem bài nào trong đó → album không hiện trong mục "Khoảnh khắc"; mở bằng
  đường dẫn thì thấy album trống, không nhắc tới bài bị ẩn.
- Chủ bài thu hồi quyền xem một bài khi bạn bè đang xem lại album → lần xem đang chạy có thể chiếu nốt; từ yêu cầu
  kế tiếp bài đó không còn trong album của họ (cùng ngoại lệ ảnh 1 giờ ở FR-032 của `001-daily-journal`).

## Requirements *(mandatory)*

### Functional Requirements

**Album**

- **FR-A01**: Người dùng MUST tạo được album với tên bắt buộc (1–60 ký tự sau khi bỏ khoảng trắng đầu/cuối); các album
  MAY trùng tên.
- **FR-A02**: Người dùng MUST xem được danh sách album của mình, album mới tạo trước, mỗi album gồm tên, số bài và ảnh bìa.
  Ảnh bìa MUST tự lấy từ bài có ảnh mới nhất trong album; album không có ảnh nào dùng bìa mặc định.
- **FR-A03**: Người dùng MUST đổi tên được album, và xóa được album sau khi xác nhận. Xóa album MUST NOT xóa bài hay ảnh.
- **FR-A04**: Trang album MUST hiển thị các bài theo ngày giờ sự kiện tăng dần, cùng ngày giờ thì bài tạo trước đứng trước.
- **FR-A05**: Mục Album MUST vào được từ "Nhật ký của tôi".

**Bài trong album**

- **FR-A06**: Người dùng MUST thêm được một hoặc nhiều bài cũ của chính mình vào album trong một lần, và bỏ được từng bài.
- **FR-A07**: Một bài MAY nằm trong nhiều album; trong mỗi album MUST chỉ xuất hiện một lần.
- **FR-A08**: Form viết bài và bước xem lại ảnh của đăng nhanh MUST cho chọn tối đa một album, không bắt buộc. Tạo bài và
  đưa vào album MUST cùng thành công hoặc cùng thất bại.
- **FR-A09**: Mỗi album MUST chứa tối đa 300 bài.

**Xem lại**

- **FR-A10**: Chế độ xem lại MUST chạy toàn màn hình, tự động, lần lượt từng bài theo thứ tự ở FR-A04, tấm sau chồng lên
  tấm trước, mỗi bài một tấm, khoảng 3 giây một bài.
- **FR-A11**: Mỗi tấm MUST hiện ngày giờ, ảnh đầu tiên (nếu có), và tiêu đề hoặc đoạn đầu nội dung (nếu có).
- **FR-A12**: Người xem MUST tạm dừng, chạy tiếp, tới, lùi, đóng được bằng chạm và bằng bàn phím; MUST thấy tiến độ.
- **FR-A13**: Khi hết album MUST dừng ở màn kết, cho xem lại từ đầu hoặc đóng.
- **FR-A14**: Chế độ xem lại MUST tôn trọng cài đặt giảm chuyển động của thiết bị.

**Người xem và riêng tư**

- **FR-A15**: Mỗi album MUST có lựa chọn người xem như nhật ký: "Chỉ mình tôi", "Tất cả bạn bè", hoặc một số bạn cụ thể;
  chủ album đổi được bất kỳ lúc nào. Album mới MUST mặc định "Chỉ mình tôi". "Tất cả bạn bè" có nghĩa như FR-028 của
  `001-daily-journal`: những người đang là bạn tại thời điểm lưu.
- **FR-A16**: Chia sẻ album, thêm hoặc bỏ bài MUST NOT thay đổi người xem của bài. Người xem album MUST chỉ thấy những
  bài mà chính họ có quyền xem; số bài, ảnh bìa và chế độ xem lại MUST chỉ tính trên những bài đó.
- **FR-A17**: Yêu cầu thêm bài không phải của mình vào album MUST bị từ chối và không tiết lộ bài đó có tồn tại hay không.
- **FR-A18**: Chỉ chủ album MUST đổi tên, xóa, đổi người xem, thêm hoặc bỏ bài được.
- **FR-A19**: Người không được chọn, người đã bị bỏ, người đã hủy kết bạn và khách mở album MUST nhận "không tìm thấy";
  thu hồi MUST có hiệu lực ngay ở yêu cầu kế tiếp.
- **FR-A20**: Mục "Khoảnh khắc" MUST có danh sách album được chia sẻ với mình, gồm tên album, chủ album, số bài và ảnh bìa.
- **FR-A21**: Trang của một bài được chia sẻ MUST NOT cho bạn bè biết bài đó thuộc album nào.
- **FR-A22**: Khi chọn chia sẻ album, chủ album MUST thấy lời nhắc ở kịch bản US4.3.

### Key Entities

- **Album**: thuộc đúng một người dùng; có tên, chế độ người xem và thời điểm tạo; chứa 0 đến 300 bài.
- **Người xem album**: "bạn B xem được album Y"; độc lập với người xem của từng bài.
- **Bài trong album**: "bài X nằm trong album Y"; mỗi cặp tối đa một lần; bài và album luôn cùng chủ; mất đi khi bài hoặc
  album bị xóa.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Người dùng tạo một album và thêm 5 bài cũ trong vòng 1 phút.
- **SC-002**: Đăng bài thẳng vào album chỉ cần thêm tối đa 2 lần chạm so với đăng bài thường.
- **SC-003**: Trên kết nối thông thường, tấm đầu tiên hiện ra trong vòng 2 giây sau khi bấm "Xem lại".
- **SC-004**: Album 20 bài phát hết từ đầu đến cuối mà không cần chạm, trong khoảng 1 phút đến 1 phút 15 giây trên kết nối
  thông thường, đúng thứ tự và không sót bài nào.
- **SC-005**: 100% các lần truy cập album bởi người không có quyền bị từ chối và 100% bài người xem album
  không được phép xem không lộ ra, kiểm chứng bằng kiểm thử tự động.
- **SC-006**: 100% bài và ảnh vẫn còn nguyên sau khi xóa album chứa chúng, kiểm chứng bằng kiểm thử tự động.
- **SC-007**: Mọi màn hình album và xem lại dùng tốt ở bề rộng 360px, không cuộn ngang.

## Assumptions

- "Công khai" được hiểu theo mức rộng nhất của nhật ký hiện nay là "Tất cả bạn bè". Không có đường dẫn cho người lạ
  hoặc người chưa đăng nhập xem, vì constitution (Nguyên tắc II) chỉ cho chia sẻ với bạn bè.
- Album nhiều người cùng đóng góp để làm sau.
- "Kiểu video" là trình chiếu động ngay trong app. Không tạo file video để tải về, không có nhạc nền.
- Bài nhiều ảnh chỉ chiếu ảnh đầu tiên; muốn xem hết thì mở bài từ trang album.
- Không có: tự sắp xếp thứ tự bằng tay, tự chọn ảnh bìa, mô tả album, chỉnh tốc độ phát.
- Dùng lại tài khoản, bài nhật ký, ảnh, lựa chọn người xem và quy tắc quyền truy cập của `001-daily-journal`.
- Bản sao lưu dữ liệu hiện có bao gồm cả album.
