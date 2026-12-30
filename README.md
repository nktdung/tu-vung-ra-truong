# Từ vựng ra trường

Trang học từ vựng và viết lại câu để ôn thi tiếng Anh ra trường: https://nktdung.github.io/tu-vung-ra-truong/

- Chạy ngay trong trình duyệt, không cần đăng nhập. Đã mở một lần thì lần sau mất mạng vẫn học được.
- Không đăng nhập thì tiến độ lưu trong trình duyệt của từng máy; đăng nhập thì tự đồng bộ giữa các máy (cần điền `firebase-config.js`). Muốn chuyển máy: tab **Hôm nay**, kéo xuống cuối, mở **Sao lưu tiến độ, chuyển sang máy khác**, xuất file ở máy cũ rồi nhập ở máy mới.

| File | Nội dung |
|---|---|
| `index.html`, `app.js` | giao diện và cách chạy |
| `words.json` | từ vựng |
| `cau.json` | câu viết lại |
| `mau.json` | công thức 12 dạng câu viết lại |
| `tap.json` | bài tập trong sách, làm và chấm trên trang |
| `hinh.json`, `hinh-*.json` | hình cho từ vựng (Fluent Emoji của Microsoft, giấy phép MIT, nguyên văn trong `hinh.json`) |
| `bai.json` | tóm tắt và đáp án từng bài |
| `github.js`, `firebase.js`, `firebase-config.js` | đồng bộ tiến độ |
| `tai-khoan.js` | đăng nhập, hồ sơ, bảng xếp hạng |
| `firestore.rules` | quy tắc bảo mật, dán vào Firebase |
| `sw.js`, `manifest.webmanifest` | mở khi mất mạng, thêm ra màn hình chính |

Đừng đổi `id` của từ và câu: tiến độ đã lưu dựa vào `id`.
