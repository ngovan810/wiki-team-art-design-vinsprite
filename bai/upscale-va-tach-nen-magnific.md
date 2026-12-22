---
tieu_de: Tạo asset, upscale và tách nền bằng Magnific
buoc: 4
trang_thai: Có bản nháp
nguoi_viet: 
ghi_chu: 
thu_tu: 2
---
Mục tiêu: biến concept thành asset sạch, đúng kích thước, đúng tên, dev đưa thẳng vào game được. Đây là nơi tay nghề artist quan trọng nhất: AI ra 70%, artist hoàn thiện 30% còn lại.

- **Đầu vào:** style sheet đã duyệt, asset list, thông số kỹ thuật từ dev (kích thước, định dạng, giới hạn dung lượng).
- **Đầu ra:** file PNG nền trong suốt (2D) hoặc model 3D theo chuẩn của dự án, đặt tên theo quy ước, kèm file gốc (PSD, file 3D).
- **Ai làm:** junior làm biến thể và dọn dẹp; mid artist làm asset chính; senior duyệt và chỉnh lần cuối trước khi giao dev.

**Dây chuyền 2D cho 1 asset**

1. **Tạo:** Midjourney với `--sref` đã chốt, hoặc ChatGPT Images khi cần nền trong suốt và sửa từng chi tiết bằng lời.
2. **Giữ nhân vật đồng nhất:** Edit Model của Midjourney (tối đa 4 ảnh tham chiếu) hoặc node Variations trong Magnific Spaces (góc nhìn, biểu cảm).
3. **Phóng to:** Magnific Upscaler. Creative khi cần thêm chi tiết (chọn Optimized for: Video Games hoặc Illustrations). Precision khi cần giữ nguyên nét.
4. **Tách nền:** Remove Background của Magnific, hoặc ChatGPT tạo sẵn nền trong suốt.
5. **Artist hoàn thiện trong Photoshop:** sửa viền, tay, mắt, đưa màu về đúng bảng màu, xóa chi tiết thừa.
6. **Xuất và giao dev:** đúng kích thước, đúng tên, lưu cả bản gốc và bản xuất.

**Prompt mẫu (ChatGPT Images, asset nền trong suốt)**

```markdown
Tạo 1 sprite vật phẩm cho game mobile casual: [vật phẩm].
Nền trong suốt, nhìn chính diện, viền tối dày vừa, hình khối đơn giản, đọc rõ ở 64 px.
Bảng màu: [mã màu từ style sheet]. Không có chữ, không bóng đổ ra ngoài.
Giữ đúng style của ảnh tham chiếu đính kèm.
```

**Magnific Upscaler: chọn chế độ nào**

| Tình huống | Chế độ | Gợi ý |
| --- | --- | --- |
| Concept mờ, muốn thêm chi tiết, chất liệu | Creative | Creativity thấp (0 đến 2) để không đổi hình; Resemblance cao để giống bản gốc |
| Asset đã chốt, chỉ cần to và nét | Precision | Không nhận prompt, giữ nguyên ảnh |
| Ảnh nén, ảnh chụp màn hình | Precision, Photo Denoiser | Khử nhiễu trước |
| Pixel art | Không dùng Magnific | Phóng to số nguyên lần với nội suy Nearest Neighbor để giữ ô pixel |

Thanh trượt Creativity, HDR, Resemblance chạy từ -10 đến +10. Luôn thử trên 1 ảnh trước khi chạy cả bộ, vì phóng to tốn credit.

**Asset 3D**

- Concept 3 góc (trước, bên, 3/4) làm từ Midjourney hoặc ChatGPT, artist chỉnh cho khớp tỷ lệ rồi mới dựng model.
- Node Image to 3D của Magnific (đang thử nghiệm) chỉ dùng làm khối tham khảo. Lưới AI thường nặng và bẩn, cần dựng lại (retopo) trước khi đưa vào game mobile.
- Texture lặp liền (cỏ, gạch, nền đất): dùng `--tile` của Midjourney.
