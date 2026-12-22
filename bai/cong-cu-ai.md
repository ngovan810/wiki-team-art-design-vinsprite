---
tieu_de: Công cụ AI: ChatGPT, Midjourney, Magnific
buoc: 7
trang_thai: Có bản nháp
nguoi_viet: 
ghi_chu: 
thu_tu: 2
---
Mỗi công cụ có một việc nó làm tốt nhất: ChatGPT để nghĩ và sửa bằng lời, Midjourney để ra hình đẹp và giữ style, Magnific để hoàn thiện và chạy chuỗi xử lý. Thông tin dưới đây kiểm tra ngày 19/12/2026; tính năng AI đổi rất nhanh, gặp gì khác thì cập nhật wiki.

|  | ChatGPT | Midjourney | Magnific |
| --- | --- | --- | --- |
| Mạnh nhất ở | Đọc brief, mở rộng ý tưởng hình ảnh, sửa ảnh bằng lời, chữ trên ảnh | Hình đẹp, nhiều hướng style, khóa style bằng sref | Phóng to, tách nền, mở rộng khung, chuỗi xử lý trong Spaces |
| Dùng ở giai đoạn | Concept (đọc brief, mở rộng ý), Production, Marketing (chữ, kịch bản) | Concept, Production, Icon | Production, Marketing, Lưu trữ |
| Không nên dùng cho | Tìm style chính của game | Ảnh có nhiều chữ chính xác | Thay cho artist khi cần sửa hình |

### ChatGPT

- **Mô hình ảnh hiện tại:** ChatGPT Images 2.5 (ra ngày 09/09/2026). Có nền trong suốt, sửa đúng một chi tiết mà giữ nguyên phần còn lại, giữ đặc điểm từ ảnh tham chiếu tốt hơn, sửa nhiều lượt liên tiếp ổn định hơn.
- **Dùng cho:** đọc và tóm tắt brief, mở rộng ý tưởng hình ảnh, viết prompt tiếng Anh cho Midjourney, asset nền trong suốt, ảnh store có chữ, kịch bản quảng cáo.
- **Mẹo:** mỗi dự án một Project, đưa brief art và style sheet vào để giữ bối cảnh. Khi sửa ảnh, nói rõ cái gì giữ nguyên và cái gì đổi (“giữ nhân vật, chỉ đổi nền thành bãi biển”).

### Midjourney

- **Phiên bản hiện tại:** V9, mặc định từ 09/12/2026. Có chế độ `--thinking`, upscale 4K (thay cho Subtle và Creative cũ), `--tile x` / `--tile y`, vẽ chữ tốt hơn. Niji 8 (ra 24/11/2026) cho style anime.
- **Thay đổi quan trọng:** Omni Reference (`--oref`) và Character Reference (`--cref`) không còn dùng ở V8 và V9. Thay bằng **Edit Model**: sửa ảnh bằng lời, sửa vùng, mở rộng khung, và tạo ảnh từ tối đa 4 ảnh tham chiếu. Trên web: kéo ảnh vào thanh prompt hoặc bấm “edit” trong lightbox. Trên Discord: `--edit` + link ảnh.
- **Tham số chính:** `--ar`, `--stylize` (0 đến 1000), `--chaos` (0 đến 100), `--raw`, `--sref` + `--sw`, `--p` (profile, moodboard), `--no`, `--seed`, `--tile`, `--draft`, `--hd`. Bảng gợi ý chi tiết ở phần Concept.
- **Mẹo:** giữ một “câu style” cố định cho cả game, chỉ đổi phần chủ thể. Ghi lại mã sref và seed của mọi ảnh dùng được.

### Magnific

- **Đổi tên:** Freepik đã đổi tên thành Magnific (magnific.com), tài khoản và giấy phép cũ giữ nguyên. Ngoài công cụ AI còn có kho stock hơn 200 triệu tài nguyên.
- **Upscaler:** Creative (thêm chi tiết, có prompt, thanh Creativity, HDR, Resemblance từ -10 đến +10, chọn Optimized for như Video Games, Illustrations) và Precision (giữ nguyên ảnh, không prompt).
- **Các công cụ khác hay dùng:** Remove Background, Expand Image, Change Camera Angle, Variations (góc, biểu cảm), Relight, Image to SVG, Image to 3D (thử nghiệm), tạo ảnh với nhiều mô hình (có Mystic của Magnific), video.
- **Spaces:** nối các công cụ thành một chuỗi (tạo, phóng to, tách nền). Lưu chuỗi này để cả team chạy lại cùng cách cho mọi asset.
- **Mẹo:** thử trên 1 ảnh trước khi chạy cả bộ, vì xử lý tốn credit.

### Chuyền tay giữa các công cụ

1. **ChatGPT:** đọc brief, mở rộng ý tưởng hình ảnh, viết prompt nền bằng tiếng Anh.
2. **Midjourney:** tìm hướng, khóa `--sref`, tạo concept và asset thô.
3. **ChatGPT Images hoặc Midjourney Edit:** sửa chi tiết, giữ nhân vật đồng nhất, tạo nền trong suốt.
4. **Magnific:** phóng to, tách nền, mở rộng khung, đổi ánh sáng.
5. **Artist (Photoshop, Blender):** sửa lần cuối, xuất file đúng chuẩn.
6. **Lưu trữ:** ghi prompt log, đặt tên, đúng thư mục.

**Về bản quyền:** trước khi dùng ảnh AI trong game bán thương mại, kiểm tra điều khoản của gói đang dùng ở từng công cụ. Midjourney và Magnific có điều khoản khác nhau theo gói trả phí.

## Nguồn tham khảo

Các trang đã mở và đọc ngày 19/12/2026:

- [Midjourney: Parameter List](https://docs.midjourney.com/docs/parameter-list)
- [Midjourney: Omni Reference](https://docs.midjourney.com/hc/en-us/articles/36285124473997)
- [Midjourney: Models (V9, Niji 8)](https://docs.midjourney.com/docs/models)
- [Midjourney: Edit Model](https://updates.midjourney.com/edit-model-for-v8)
- [Hướng dẫn Midjourney 8.x và V9 (Blake Crosley, bên thứ ba)](https://blakecrosley.com/en/guides/midjourney)
- [Magnific: Image Upscaler](https://www.magnific.com/ai/docs/image-upscaler)
- [Magnific: Image nodes in Spaces](https://www.magnific.com/ai/docs/image-nodes)
- [Magnific: Image models and modes](https://www.magnific.com/ai/docs/image-models-and-modes)
- [Magnific: Freepik is now Magnific](https://www.magnific.com/ai/docs/freepik-is-now-magnific)
- [Android Authority: ChatGPT Images 2.5](https://www.androidauthority.com/openai-chatgpt-images-2-5-model-3709062/)

Trang hướng dẫn ảnh của OpenAI không mở được, nên phần ChatGPT dựa vào bài Android Authority. Công cụ Relight của Magnific có trong tài liệu API của họ, chưa kiểm tra trang hướng dẫn riêng.
