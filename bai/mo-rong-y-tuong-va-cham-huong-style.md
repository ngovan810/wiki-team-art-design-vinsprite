---
tieu_de: Mở rộng ý tưởng và chấm hướng style
buoc: 2
trang_thai: Có bản nháp
nguoi_viet: 
ghi_chu: 
thu_tu: 1
---
Mục tiêu: biến brief của game designer thành một style đã khóa (style sheet 1 trang) mà game designer đã duyệt, trước khi làm bất kỳ asset thật nào. ChatGPT giúp đọc brief và mở rộng ý tưởng hình ảnh, Midjourney ra nhiều hướng nhanh, artist chọn và vẽ lại phần quan trọng.

- **Đầu vào:** GDD, bản prototype và brief art từ game designer; 3 game tham khảo.
- **Đầu ra:** style sheet 1 trang gồm 1 style frame (cảnh gameplay giả), nhân vật chính 3 góc, bảng màu 6 đến 8 màu, mã style (sref) đã chốt, 2 ví dụ “đúng” và 2 ví dụ “sai”.
- **Ai làm:** senior/lead định hướng và duyệt; mid artist phát triển từng hướng style; junior làm moodboard, biến thể và dọn ảnh.

**Các bước**

1. **Đọc brief:** nhờ ChatGPT tóm GDD thành danh sách yêu cầu hình ảnh: nhân vật, vật thể, màn hình, cảm xúc cần có. Chơi thử prototype để hiểu nhịp game.
2. **Mở rộng ý tưởng hình ảnh:** nhờ ChatGPT ra 15 đến 20 hướng theo nhiều trục (chủ đề, thời đại, chất liệu, bảng màu, cảm xúc), rồi chấm theo bảng bên dưới, giữ 3 đến 4 hướng.
3. **Moodboard:** gom 15 đến 30 ảnh tham khảo cho mỗi hướng. Ghi chú mỗi ảnh lấy gì: màu, hình khối, ánh sáng hay chất liệu.
4. **Tìm hướng trên Midjourney:** mỗi hướng 1 prompt cố định, chỉ đổi phần style. Dùng `--chaos` cao để mở rộng, Draft mode để thử rẻ và nhanh.
5. **Game designer duyệt:** trình 2 đến 3 hướng, mỗi hướng 1 style frame trên khung màn hình thật. Chốt 1 hướng.
6. **Khóa style:** lấy mã `--sref` (hoặc ảnh tham chiếu) và profile/moodboard `--p` nếu cần. Từ đây mọi ảnh của game đều dùng cùng mã này.
7. **Nhân vật và vật thể chính:** dùng Edit Model của Midjourney (tối đa 4 ảnh tham chiếu) hoặc ChatGPT Images để giữ đúng hình dạng nhân vật khi đổi tư thế, góc nhìn.
8. **Artist vẽ lại:** đường viền, tỷ lệ, chi tiết nhỏ (mắt, tay, logo) luôn do artist chỉnh. AI hay sai ở đây.
9. **Style sheet:** ghép tất cả vào 1 trang, lưu vào thư mục `02_concept` kèm prompt và mã style.

**Prompt mẫu (ChatGPT)**

```markdown
Dựa trên danh sách yêu cầu hình ảnh trên, đề xuất 15 hướng style.
Chia theo trục: chủ đề, thời đại, chất liệu, bảng màu, cảm xúc.
Mỗi hướng 1 dòng mô tả và 1 câu prompt tiếng Anh cho Midjourney.
```

**Bảng chấm hướng style (1 đến 5 điểm)**

| Tiêu chí | Câu hỏi |
| --- | --- |
| Đúng brief | Có đúng cảm xúc và người chơi mà game designer mô tả không? |
| Đọc rõ | Nhân vật, vật cản có tách nền khi nhỏ và chuyển động nhanh không? |
| Làm được | Team làm hàng trăm asset cùng style trong thời hạn dự án được không? |
| Đồng bộ | AI có giữ được style này qua nhiều lần tạo không? |
| Quảng cáo | Style có nổi bật trên icon và video ad không? |
