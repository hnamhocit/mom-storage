# Giao diện Kho của mẹ

## Nhận diện và nguyên tắc

Kho của mẹ dùng biểu tượng quyển sổ có dấu trang để gợi một nơi cất giữ thân thuộc. Geist tạo tiêu đề gọn và gần gũi; Be Vietnam Pro giữ phần nội dung và điều khiển rõ ràng với tiếng Việt. Nền kem, mặt giấy trắng và xanh lá dịu tạo cảm giác như một cuốn sổ đang dùng, không giống bảng quản trị.

- Mỗi màn hình có một tiêu đề rõ ràng và tối đa một hành động chính.
- Tên sản phẩm nằm ở thanh ứng dụng; tiêu đề trang gọi đúng nơi người dùng đang xem.
- Điều hướng chỉ xuất hiện ở dạng phù hợp với kích thước màn hình: thanh ngang trên desktop hoặc thanh đáy trên điện thoại.
- Hành động phụ nằm trong menu cạnh nội dung liên quan.
- Dùng khoảng trắng, căn lề và kiểu chữ để phân cấp trước khi thêm đường viền hoặc nền mới.
- Trạng thái trống chỉ nêu biểu tượng, tiêu đề ngắn và một câu giải thích; không lặp lại hành động đã có trên trang.
- Đọc, viết ghi chú và xem video là các màn hình riêng. Modal chỉ dành cho thao tác ngắn.

## Chữ và màu

Tiêu đề giao diện dùng Geist ở cỡ 20–32px, trọng lượng 600. Riêng tiêu đề ghi chú dùng Lora để phân biệt tài liệu với phần điều khiển; nội dung ghi chú dùng Be Vietnam Pro. Nội dung ứng dụng dùng Be Vietnam Pro cỡ 17px với line-height 1.7 để dấu tiếng Việt và đoạn dài dễ đọc. Trường nhập luôn từ 16px để tránh iPhone Safari tự phóng to khi focus. Font được tự lưu trong gói ứng dụng và có bộ ký tự tiếng Việt.

Bảng màu thương hiệu và các sắc độ Mantine được định nghĩa tại `src/theme/colors.ts`. Các màu ngữ nghĩa như nền, mặt giấy, chữ, viền, trạng thái và chuyển động được ánh xạ tại `src/theme/tokens.ts`, rồi đưa vào CSS qua `src/theme/css-variables.ts`. Không chép mã màu vào từng component khi đã có token tương ứng.

Khoảng cách, bo góc, cỡ chữ, line-height và bóng dùng các token trong `src/theme/tokens.ts`. Bóng chỉ dành cho lớp nổi như menu và modal. Chuyển động phải tôn trọng `prefers-reduced-motion`.

## Mantine và component

`src/theme/theme.ts` là điểm cấu hình Mantine duy nhất. Tùy chỉnh component bằng theme, Styles API và CSS Modules; ưu tiên `AppShell`, `Button`, `ActionIcon`, `TextInput`, `Select`, `Tabs`, `Menu`, `Modal`, `Drawer`, `Card` và `Paper` sẵn có trước khi viết phần tử tương đương.

Thông báo đi qua `notify()` trong `src/app/notify.tsx`; chỉ render một `<Notifications />` trong `src/app/providers.tsx`. Không tự thêm nút đóng bên cạnh nút đóng do Mantine cung cấp. Dùng nội dung ngắn bằng tiếng Việt và trạng thái thành công, lỗi hoặc thông tin phù hợp.

## Khả năng tiếp cận và bố cục

- Mục tiêu chạm tối thiểu 44 × 44px; nút chính thường cao 48–52px.
- Giữ focus-visible rõ ràng và nhãn tiếng Việt cho điều khiển chỉ có biểu tượng.
- Không phụ thuộc vào hover để mở hoặc thực hiện hành động.
- Dùng safe-area inset cho phần đầu và thanh điều hướng đáy trên iPhone.
- Bố cục desktop dùng bề ngang linh hoạt với lề trong 64px; không ép nội dung vào một khung rộng cố định.
- Bố cục điện thoại giảm lề trong còn 16px, xếp nội dung theo một cột và chừa chỗ cho bàn phím cùng thanh điều hướng đáy.
- Kiểm tra không tràn ngang tại 320px, 375px, 390px và 430px.

## Quy ước cho giao diện mới

Giữ một hành động chính cho mỗi màn hình; không lặp tiêu đề sản phẩm, nút, bộ lọc hoặc điều hướng. Dùng tab cho các nhóm nội dung ngang hàng và menu cho bộ lọc hoặc thao tác phụ. Nội dung thật phải chiếm phần lớn màn hình. Không thêm thống kê giả, thẻ trang trí, badge thừa, khung lồng nhau hoặc lời giới thiệu quảng bá. Mọi điều khiển hiển thị cần có tác dụng thật, nhãn dễ hiểu và phản hồi tiếng Việt ngắn gọn.

## Ghi chú và nội dung đa phương tiện

Trình soạn ghi chú là một trang tài liệu độc lập: điều hướng ứng dụng ẩn, tiêu đề sửa trực tiếp, thanh định dạng gọn và nội dung tự mở rộng. Chế độ đọc dùng cùng tài liệu, không nhân đôi nội dung. Thay đổi được ghi vào IndexedDB theo thứ tự sau một khoảng chờ ngắn; thao tác quay lại sẽ flush bộ đệm Markdown và chờ ghi xong. Chỉ hiện “Đã lưu” sau khi thao tác IndexedDB thành công. Các thao tác phụ như yêu thích, danh mục, sao chép, xuất và xóa nằm trong một menu.

Milkdown CommonMark cung cấp đoạn văn, tiêu đề, danh sách, trích dẫn, liên kết, ảnh và đường kẻ; GFM bổ sung gạch ngang, danh sách việc cần làm, bảng và hoàn tác/làm lại. Chỉ thêm lệnh vào thanh công cụ khi nội dung của lệnh còn đúng sau khi lưu Markdown và mở lại ghi chú.

Thẻ xem trước và video được lưu bằng directive Markdown `::archive-card{...}`. Directive chứa URL gốc, cách hiển thị, tiêu đề, tác giả và thumbnail đã phân giải; không lưu HTML tùy ý. Bộ phân tích kiểm tra lại URL bằng parser dùng chung. Khi renderer không nhận diện directive, URL vẫn còn nguyên dưới dạng văn bản Markdown để người dùng khôi phục liên kết. Iframe chỉ được tạo sau khi người dùng bấm phát.

Không bật phân tích HTML thô trong Markdown. Chế độ đọc dùng `rehype-sanitize`; iframe và URL ngoài chỉ được tạo từ URL HTTP(S) hợp lệ. Liên kết mới từ giao diện cũng chỉ nhận HTTP(S) hoặc `mailto:`. Link tự nhận dạng khi dán URL luôn cho chọn dạng hiển thị; không tự biến mọi liên kết trong đoạn văn thành thẻ lớn.
