# BoardCam

Bản thử iPhone iOS 16+, dùng camera sau 1080p. In BoardCam-A4.svg trên A4 ở 100%, cắt theo nét đứt giữ lề trắng. Hai thẻ 8 cm dùng ArUco DICT_4X4_50, ID 0 và 1. Đặt ở hai góc đối diện vùng bài giảng. Sau 5 giây thiếu một trong hai thẻ, ứng dụng trở về toàn cảnh. Zoom tối đa 4×.

Mở ứng dụng theo chiều ngang. Bản này dùng phản chiếu màn hình. Trên điện thoại rộng hơn 16:9 có thể còn viền bên. Cần thử với UGREEN.

Workflow BoardCam iOS tạo dự án bằng XcodeGen và biên dịch không ký trên macOS. Để chạy cục bộ trên Mac, thực hiện các bước tải OpenCV và xcodegen trong .github/workflows/ios.yml, mở BoardCam.xcodeproj rồi chọn Team và Bundle ID riêng. Chưa phân phối TestFlight.
