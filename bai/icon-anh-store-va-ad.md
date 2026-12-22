---
tieu_de: Icon, ảnh store và ad
buoc: 5
trang_thai: Có bản nháp
nguoi_viet: 
ghi_chu: 
thu_tu: 1
---
Mục tiêu: làm người lướt store hoặc xem quảng cáo dừng lại trong 3 giây và bấm cài. Icon và 3 giây đầu của video quan trọng hơn mọi thứ khác.

- **Đầu vào:** asset game đã hoàn thiện, video quay gameplay, hook do game designer và team marketing chọn.
- **Đầu ra:** icon (2 đến 3 phiên bản để A/B test), ảnh chụp store, ảnh bìa, 3 đến 5 video quảng cáo ngắn.
- **Ai làm:** artist làm icon, ảnh store, khung video; game designer và team marketing chọn hook, đọc số liệu test.

**Việc cần làm và AI phù hợp**

| Việc | Công cụ gợi ý | Cách làm |
| --- | --- | --- |
| Icon | Midjourney + artist vẽ lại | 1 nhân vật hoặc vật thể, 1 cảm xúc, nền đơn giản. Thu nhỏ còn 48 px vẫn phải nhận ra |
| Ảnh store có chữ | ChatGPT Images | Chữ ngắn 3 đến 5 từ, ChatGPT vẽ chữ khá ổn; vẫn kiểm tra chính tả và đặt chữ thật trong Figma/Photoshop khi cần chuẩn |
| Đổi khung ảnh (dọc sang ngang) | Magnific Expand Image | Mở rộng nền thay vì cắt mất nhân vật |
| Đổi ánh sáng, góc máy | Magnific Relight, Change Camera Angle | Tạo biến thể ngày, đêm, lễ hội từ 1 ảnh |
| Video quảng cáo | Quay gameplay thật + công cụ video của Magnific | Mở đầu bằng khoảnh khắc “gần thắng” hoặc “thất bại buồn cười” |
| Kịch bản ad, mô tả store | ChatGPT | Viết 10 hook, chọn 3 để test |

**Prompt mẫu (ChatGPT viết hook quảng cáo)**

```markdown
Game: [tên + mô tả ngắn từ GDD].
Viết 10 ý tưởng video quảng cáo dọc 15 giây cho TikTok và Meta.
Mỗi ý gồm: 3 giây đầu (hình ảnh gì), diễn biến, câu chữ trên màn hình dưới 6 từ, lý do người xem sẽ dừng lại.
Ưu tiên cảnh quay được từ gameplay thật.
```

**Checklist trước khi đăng**

- [ ] Icon đọc rõ ở kích thước nhỏ, không chữ nhỏ
- [ ] Ảnh store đúng kích thước yêu cầu hiện tại của Google Play và App Store
- [ ] Quảng cáo không hứa gameplay mà game không có
- [ ] Đã lưu mọi phiên bản icon, ad kèm kết quả test

**Lỗi hay gặp:** dùng ảnh AI đẹp nhưng khác hẳn game thật, người chơi thấy bị lừa và gỡ game. Chỉ làm 1 icon nên không có gì để so sánh.

### Icon store

Icon là thứ đầu tiên người chơi thấy. Mỗi icon chỉ 1 nhân vật hoặc vật thể, 1 cảm xúc, nền đơn giản. Làm 2 đến 3 hướng để A/B test.

```markdown
mobile game app icon, close-up of [nhân vật hoặc vật thể] with [cảm xúc: excited / surprised / determined] expression, [hành động liên quan gameplay], bold simple composition, centered, vibrant [màu chủ đạo] background with soft gradient, [câu style], high contrast, readable at small size --ar 1:1 --sref [mã] --no text, letters, border
```

Không tự bo góc icon: store tự cắt góc. Artist vẽ lại mắt, miệng và viền cho sắc, rồi xuất đúng kích thước yêu cầu hiện tại của Google Play và App Store.

Kiểm tra: thu nhỏ còn 48 px vẫn nhận ra; đặt cạnh icon game cùng thể loại trên store, icon vẫn nổi.
