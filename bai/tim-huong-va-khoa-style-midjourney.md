---
tieu_de: Tìm hướng và khóa style trên Midjourney
buoc: 2
trang_thai: Có bản nháp
nguoi_viet: 
ghi_chu: 
thu_tu: 2
---
**Prompt mẫu (Midjourney)**

Cấu trúc nên dùng: chủ thể, hành động, bối cảnh, góc máy, ánh sáng, chất liệu và style, rồi tham số.

```markdown
cheerful little chef character tossing pancakes in a cozy bakery, top-down 3/4 view, soft warm light, chunky toy-like shapes, glossy plastic, mobile casual game art, clean readable silhouette --ar 9:16 --chaos 30 --stylize 200
```

```markdown
[mô tả cảnh mới, giữ nguyên câu style như trên] --ar 9:16 --sref [mã hoặc link ảnh đã chốt] --sw 300
```

**Tham số Midjourney hay dùng ở khâu concept**

| Tham số | Dùng để | Gợi ý |
| --- | --- | --- |
| `--ar 9:16` | Khung dọc giống màn hình điện thoại | Style frame gameplay |
| `--chaos` (0 đến 100) | Kết quả khác nhau nhiều hơn | 30 đến 60 khi tìm hướng, 0 khi đã chốt |
| `--stylize` (0 đến 1000, mặc định 100) | Midjourney tự thêm thẩm mỹ | Thấp để bám prompt, cao để đẹp hơn nhưng lệch hơn |
| `--raw` | Bớt “chất Midjourney”, bám prompt hơn | Khi cần hình khối rõ, ít hiệu ứng |
| `--sref`, `--sw` | Khóa style theo ảnh hoặc mã | Bắt buộc sau khi chốt style |
| `--p` | Áp profile cá nhân hoặc moodboard | Giữ gu chung của team |
| `--no` | Loại bỏ thứ không muốn | `--no text, watermark, background clutter` |
| `--seed` | Lặp lại gần giống kết quả cũ | Ghi lại khi ảnh dùng được |

**Checklist trước khi sang Production**

- [ ] Game designer đã duyệt hướng style
- [ ] Style sheet có đủ style frame, nhân vật, bảng màu, mã style
- [ ] Nhân vật đọc rõ hình dáng ở kích thước nhỏ (thu nhỏ còn 64 px vẫn nhận ra)
- [ ] Danh sách asset cần làm (asset list) đã thống nhất với game designer và dev
- [ ] Đã lưu prompt và mã style

**Lỗi hay gặp:** làm concept mà chưa đọc kỹ GDD hay chơi thử prototype. Mỗi ảnh một style vì không khóa `--sref`. Chọn ảnh vì đẹp chứ không vì đọc rõ trên màn hình nhỏ. Giữ hướng đầu tiên vì thích, không thử biến thể.
