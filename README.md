# ToánMath Pro

ToánMath Pro là nền tảng học và luyện thi Toán trực tuyến cho học sinh lớp 6–12. Học sinh tra cứu học liệu, làm đề trắc nghiệm có giới hạn thời gian và xem lại lời giải. Giảng viên soạn học liệu, xây dựng ngân hàng câu hỏi và theo dõi kết quả theo đề. Quản trị viên quản lý tài khoản và nội dung toàn hệ thống.

## Mục lục

- [Chức năng theo vai trò](#chức-năng-theo-vai-trò)
- [Công nghệ và cấu trúc](#công-nghệ-và-cấu-trúc)
- [Chạy trên máy cá nhân](#chạy-trên-máy-cá-nhân)
- [Biến môi trường](#biến-môi-trường)
- [Dữ liệu và tài khoản demo](#dữ-liệu-và-tài-khoản-demo)
- [Mô hình dữ liệu và luồng làm bài](#mô-hình-dữ-liệu-và-luồng-làm-bài)
- [API](#api)
- [Kiểm thử và build](#kiểm-thử-và-build)
- [Triển khai](#triển-khai)
- [Xử lý lỗi thường gặp](#xử-lý-lỗi-thường-gặp)

## Chức năng theo vai trò

| Vai trò | Chức năng |
| --- | --- |
| Học sinh (`student`) | Tìm và đọc học liệu theo lớp, chuyên đề và loại tài liệu. Xem đề đang mở, làm bài có đồng hồ đếm ngược, xem điểm, đáp án, lời giải và lịch sử làm bài. |
| Giảng viên (`teacher`) | Soạn học liệu hoặc tải tệp lên. Tạo câu hỏi trắc nghiệm A–D, thêm lời giải và công thức Toán. Tạo đề bằng cách chọn câu hỏi hoặc lấy câu ngẫu nhiên theo bộ lọc. Đặt thời lượng và số lượt làm, mở hoặc đóng đề, xem thống kê và xuất bảng điểm CSV. Quyền sửa, xóa nội dung và xem bảng điểm gắn với quyền sở hữu. |
| Quản trị viên (`admin`) | Quản lý nội dung trên toàn hệ thống. Tại `/admin/users`, tìm hoặc lọc tài khoản, đổi vai trò và khóa hoặc mở khóa tài khoản. Hệ thống chặn quản trị viên tự hạ quyền hoặc tự khóa tài khoản đang dùng và bảo vệ quản trị viên hoạt động cuối cùng. |

Trang công khai gồm đăng nhập và đăng ký. Đăng ký giảng viên cần mã mời. Tài khoản đã đăng nhập có thể đổi họ tên và mật khẩu tại trang hồ sơ. Người soạn có thể chèn công thức bằng trình soạn trực quan và xem trước cách công thức được hiển thị.

## Công nghệ và cấu trúc

| Thành phần | Công nghệ |
| --- | --- |
| Giao diện | React, Vite, React Router, Tailwind CSS, Axios |
| Công thức Toán | MathLive để soạn, KaTeX để hiển thị LaTeX |
| Phản hồi giao diện | React Toastify, SweetAlert2 |
| Máy chủ | Node.js, Express, express-validator |
| Dữ liệu và xác thực | MongoDB, Mongoose, JWT, bcryptjs |
| Tệp học liệu | Multer và Cloudinary cho tệp tải lên, ổ đĩa cho PDF mẫu |

```text
Math-Platform/
├── client/
│   ├── public/             Tài nguyên tĩnh
│   └── src/
│       ├── components/     Thành phần giao diện dùng chung
│       ├── context/        Trạng thái đăng nhập
│       ├── pages/          Các màn hình nghiệp vụ
│       └── services/       Axios, xử lý lỗi và hộp thoại
└── server/
    ├── config/             Kết nối MongoDB
    ├── controllers/        Xử lý nghiệp vụ
    ├── middlewares/        Xác thực, phân quyền, tải tệp và xử lý lỗi
    ├── models/             Schema MongoDB
    ├── routes/             Định tuyến API
    ├── seed/               Tạo dữ liệu và PDF mẫu
    ├── tests/              Kiểm thử tích hợp
    ├── app.js              Cấu hình Express và CORS
    └── server.js           Kết nối database và mở cổng
```

## Chạy trên máy cá nhân

Cần Git, Node.js 22.13+ thuộc dòng 22 hoặc Node.js 24, npm và một MongoDB đang chạy. Có thể dùng MongoDB cục bộ hoặc MongoDB Atlas. Các lệnh dưới đây dùng PowerShell.

```powershell
git clone https://github.com/phucthinh2704/Math-Platform.git
cd Math-Platform
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

Trong `server/.env`, đặt `MONGO_URI` theo database của bạn và thay giá trị mẫu của `JWT_SECRET`. Đặt `TEACHER_INVITE_CODE` nếu cần đăng ký giảng viên. Khi dùng MongoDB cục bộ, có thể giữ các URL mặc định trong hai tệp cấu hình.

Mở terminal thứ nhất tại thư mục gốc để chạy máy chủ.

```powershell
cd server
npm ci
npm run dev
```

Mở terminal thứ hai tại thư mục gốc để chạy giao diện.

```powershell
cd client
npm ci
npm run dev
```

Mở `http://localhost:5173` để đăng nhập hoặc đăng ký. API mặc định ở `http://localhost:5000/api`. Với database mới, có thể đăng ký học sinh ngay hoặc chạy seed để có sẵn tài khoản và học liệu cho buổi demo.

## Biến môi trường

### Máy chủ · `server/.env`

| Biến | Mục đích |
| --- | --- |
| `PORT` | Cổng HTTP, mặc định `5000`. Khi triển khai, dùng cổng do nền tảng cấp nếu có. |
| `MONGO_URI` | URI kết nối MongoDB, ví dụ `mongodb://localhost:27017/math-platform`. |
| `JWT_SECRET` | Chuỗi bí mật dùng để ký JWT. Đặt một giá trị ngẫu nhiên riêng cho từng môi trường. |
| `TEACHER_INVITE_CODE` | Mã mời để đăng ký tài khoản giảng viên. |
| `CLIENT_URL` | Danh sách origin frontend được phép gọi API, phân tách bằng dấu phẩy. Ví dụ `http://localhost:5173`. |
| `SERVER_URL` | URL gốc của backend mà trình duyệt truy cập được, dùng khi tạo liên kết PDF mẫu. Ví dụ `http://localhost:5000`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Thông tin Cloudinary cần cho chức năng tải tệp học liệu lên. |
| `CLOUDINARY_FOLDER` | Thư mục chứa tệp trên Cloudinary, ví dụ `math-platform`. |

### Giao diện · `client/.env`

| Biến | Mục đích |
| --- | --- |
| `VITE_API_URL` | URL API có hậu tố `/api`, ví dụ `http://localhost:5000/api`. Vite đưa giá trị này vào bản build. |

Các giá trị trong `VITE_*` có thể đọc từ trình duyệt. Đặt khóa JWT, thông tin database và khóa Cloudinary trong môi trường của máy chủ. Xem [mẫu cấu hình máy chủ](server/.env.example) và [mẫu cấu hình giao diện](client/.env.example).

## Dữ liệu và tài khoản demo

Git lưu mã nguồn và script seed. Sau khi clone, kết nối đến MongoDB rồi chạy lệnh dưới đây trong `server/` nếu muốn tạo bộ dữ liệu mẫu.

```powershell
npm run seed
```

Seed tạo 1 quản trị viên, 10 giảng viên, 150 học sinh và dữ liệu Toán lớp 6–12 gồm câu hỏi, đề thi, bài soạn, PDF và lịch sử làm bài. Số lượng bản ghi theo từng nhóm được in khi lệnh chạy xong. PDF được tạo trong `server/uploads/mock-materials/` và phục vụ tại `/uploads/mock-materials/`.

| Vai trò | Email demo | Mật khẩu mặc định |
| --- | --- | --- |
| Quản trị viên | `admin@mock.toanmath.vn` | `Mock@123` |
| Giảng viên | `giaovien1@mock.toanmath.vn` | `Mock@123` |
| Học sinh | `hocsinh1@mock.toanmath.vn` | `Mock@123` |

Dùng các tài khoản này trong môi trường demo riêng. Chạy lại seed sẽ thay bộ dữ liệu mẫu cũ. Lệnh `npm run seed:clear` xóa bộ mẫu, bao gồm các tệp trong thư mục PDF mẫu và dữ liệu gắn với tài khoản hoặc đề mẫu theo script. Seed và lệnh dọn mẫu đều bị chặn khi `NODE_ENV=production`. Xem [script seed](server/seed/index.js).

## Mô hình dữ liệu và luồng làm bài

| Model | Dữ liệu chính |
| --- | --- |
| `User` | Tài khoản, mật khẩu đã băm, vai trò và trạng thái hoạt động. |
| `Material` | Bài soạn hoặc thông tin tệp học liệu, lớp, chuyên đề và người tạo. |
| `Question` | Nội dung, bốn phương án, đáp án đúng, độ khó và lời giải. |
| `Exam` | Danh sách câu hỏi, thời lượng, số lượt cho phép, người tạo và trạng thái mở đề. |
| `ExamAttempt` | Phiên đang làm gồm học sinh, đề thi và thời điểm bắt đầu. Mỗi cặp học sinh–đề thi có tối đa một phiên đang tồn tại. |
| `Result` | Bài đã nộp, các đáp án đã chọn, điểm, số câu đúng và thời gian làm. |

1. Học sinh mở một đề đang hoạt động. Máy chủ kiểm tra số lượt được phép và trả phiên đang làm hoặc tạo phiên mới.
2. Giao diện đếm ngược theo thời gian máy chủ trả về và lưu lựa chọn tạm trong trình duyệt để khôi phục khi tải lại trong cùng phiên.
3. Học sinh bấm nộp, hoặc giao diện tự nộp khi đồng hồ về 0. Máy chủ kiểm tra thời hạn, chấm theo thang điểm 10 và lưu bản ghi `Result`. Câu để trống vẫn được tính vào tổng số câu.
4. Phiên được xóa khi nộp thành công. MongoDB tự dọn phiên bỏ dở bằng chỉ mục TTL một ngày. Dữ liệu seed mô phỏng bài đã nộp bằng `Result`, nên ngay sau khi seed, bộ mẫu chưa có phiên `ExamAttempt` đang mở.

## API

Các đường dẫn dưới đây tính từ gốc backend. Với API yêu cầu đăng nhập, gửi header `Authorization: Bearer <token>` lấy từ phản hồi đăng nhập.

| Nhóm | Endpoint chính |
| --- | --- |
| Xác thực | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password` |
| Học liệu | `GET /api/materials`, `GET /api/materials/:id`, `POST /api/materials/article`, `POST /api/materials/upload`. Tải tệp bằng `multipart/form-data` với trường `file`. |
| Câu hỏi | `GET /api/questions`, `POST /api/questions`, `GET /api/questions/random`, `PUT /api/questions/:id`, `DELETE /api/questions/:id` |
| Đề thi | `GET /api/exams`, `POST /api/exams`, `GET /api/exams/:id/teacher`, `PUT /api/exams/:id/toggle-status`, `GET /api/exams/:id/take`, `POST /api/exams/submit` |
| Kết quả | `GET /api/results/my-results`, `GET /api/results/exam/:examId`, `GET /api/results/:id` |
| Quản trị | `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/users/:id/status` |

Xem [định nghĩa route](server/routes/) để đối chiếu tham số, phương thức và quyền truy cập.

## Kiểm thử và build

Trong `server/`, chạy `npm test` để kiểm thử API. Bộ test dùng Supertest, giả lập Cloudinary và mặc định kết nối `mongodb://localhost:27017/math-platform-test`. Có thể đặt `TEST_MONGO_URI` trỏ đến MongoDB khác. Tên database phải kết thúc bằng `-test`. Bộ kiểm thử xóa database này trước và sau khi chạy, vì vậy cần dùng database dành riêng cho test.

Trong `client/`, chạy các lệnh sau.

```powershell
npm run lint
npm run build
npm run preview
```

`npm run build` tạo tệp tĩnh trong `client/dist/`. `npm run preview` mở bản build để xem trên máy cá nhân.

## Triển khai

1. **MongoDB.** Tạo database cho môi trường triển khai, cấp quyền kết nối cho backend và đặt URI qua `MONGO_URI`.
2. **Backend.** Đặt thư mục gốc dịch vụ là `server/`, cài phụ thuộc bằng `npm ci` và chạy `npm start`. Cấu hình các biến môi trường của backend. Đặt `CLIENT_URL` là origin HTTPS của frontend và `SERVER_URL` là URL gốc HTTPS của backend nếu cần tạo học liệu mẫu trong môi trường demo riêng.
3. **Frontend.** Đặt thư mục gốc là `client/`, lệnh build là `npm run build` và thư mục xuất bản là `dist`. Đặt `VITE_API_URL` thành địa chỉ backend kèm `/api` trước khi build. Cấu hình hosting trả `index.html` cho đường dẫn ứng dụng như `/exams` và `/admin/users` để mở trực tiếp hoặc tải lại trang.
4. **Học liệu.** Tệp tải lên qua giao diện được lưu trên Cloudinary. Nếu triển khai bộ PDF mẫu, cần giữ `server/uploads/mock-materials/` trên ổ lưu trữ bền vững của backend hoặc chuyển PDF sang kho tệp và cập nhật `fileUrl` tương ứng trong MongoDB. Mỗi URL phải truy cập được từ trình duyệt. Khi chuyển database sang môi trường khác, kiểm tra các bản ghi PDF mẫu vì chúng có thể vẫn chứa URL của môi trường cũ.

## Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| Backend báo lỗi kết nối MongoDB | Kiểm tra MongoDB đang chạy, `MONGO_URI` đúng tên database và máy chủ có quyền kết nối. |
| Trình duyệt báo lỗi CORS | Kiểm tra origin frontend, gồm giao thức, tên miền và cổng, có trong `CLIENT_URL`. |
| Frontend gửi yêu cầu sai địa chỉ | Kiểm tra `VITE_API_URL` có hậu tố `/api`. Khởi động lại Vite sau khi sửa cấu hình phát triển hoặc build lại frontend trên hosting. |
| Tải file học liệu thất bại | Kiểm tra cấu hình Cloudinary, đuôi tệp và dung lượng. Máy chủ nhận PDF, Word, JPG/JPEG và PNG tối đa 20 MB mỗi tệp. |
| PDF mẫu mở lỗi hoặc trỏ về localhost | Kiểm tra `fileUrl`, `SERVER_URL` lúc chạy seed và file thực tế trong `server/uploads/mock-materials/`. |
| Tải lại một trang con bị 404 | Kiểm tra quy tắc SPA fallback về `index.html` trên host frontend. |
