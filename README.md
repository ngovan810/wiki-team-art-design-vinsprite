# Wiki team Art & Design Vinsprite

Wiki cho team Art & Design: quy trình từ nhận brief đến bàn giao, cách dùng AI (ChatGPT, Midjourney, Magnific) ở từng bước, prompt mẫu và thư viện skill.

Xem wiki: mở trang GitHub Pages của repo này.

## Cấu trúc

| Thư mục, file | Nội dung |
|---|---|
| `index.html` | Trang wiki: flow công việc ở trên, mô tả các bước ở dưới, tab bên trái |
| `bai/` | Mỗi bài wiki là một file Markdown `.md` |
| `skills/` | Mỗi skill là một file `.md` (xem `skills/README.md`) |
| `trang/` | Các trang HTML có sẵn (bản địa hóa XLSX sang Figma, thực hành Sugar Heist) |
| `thu-vien-style/` | Thư viện style art: 36 art style, 12 UI kit, game chơi thử (`play/`). Mở từ nhóm tab **Thư viện style** bên trái |
| `thu-vien-style/data/i18n/` | Bản dịch tiếng Anh (`.en.json`) và tiếng Trung (`.zh.json`) của dữ liệu style, UI kit, game. Thêm style mới mà chưa dịch thì trang hiện tiếng Việt |
| `data/bai-viet.json` | Danh sách bài lưu sẵn, chỉ dùng khi không gọi được GitHub |

## Đầu mỗi bài

```
---
tieu_de: Tên bài
buoc: 4
trang_thai: Có bản nháp
nguoi_viet: Tên bạn
ghi_chu:
thu_tu: 5
---
```

`buoc`: 1 Nhận brief, 2 Concept, 3 Màn hình, 4 Assets, 5 Marketing, 6 Bàn giao, 0 Quản lý dự án và file, 7 Công cụ AI và lộ trình.
`trang_thai`: Có bản nháp, Đang viết hoặc Chưa viết.

## Thêm, sửa, xoá bài

- **Thêm bài:** vào tab **Viết bài** (hoặc nút **Thêm bài** trong một bước), viết, bấm **Lưu nháp** để giữ trên máy, rồi **Đăng lên GitHub**. GitHub mở trang tạo file đã điền sẵn, bấm **Commit changes**.
- **Sửa bài:** mở bài, bấm **Sửa trên GitHub** (sửa thẳng), hoặc **Sửa thành bản nháp** để viết lại trong wiki rồi dán vào GitHub.
- **Xoá bài:** mở bài, bấm **Xoá trên GitHub**, rồi xác nhận commit.
- **Bản nháp** chỉ lưu trên trình duyệt của máy đang dùng. Đổi máy hoặc xoá dữ liệu trình duyệt thì mất nháp.

Bài mới hiện trên wiki ngay sau khi commit (GitHub Pages có thể mất 1 đến 2 phút để cập nhật trang).

## Ngôn ngữ

Giao diện wiki và thư viện style có 3 ngôn ngữ: tiếng Việt (gốc), tiếng Anh, tiếng Trung giản thể. Nút VI / EN / 中文 ở góc trên, lựa chọn được nhớ trên trình duyệt; link có thể gắn sẵn `?lang=en` hoặc `?lang=zh`. Chữ giao diện nằm trong bảng `I18N` của `index.html` và bảng `I` của `thu-vien-style/index.html`. Bài viết giữ tiếng Việt.
