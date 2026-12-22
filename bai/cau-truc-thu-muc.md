---
tieu_de: Cấu trúc thư mục dự án
buoc: 0
trang_thai: Có bản nháp
nguoi_viet: 
ghi_chu: 
thu_tu: 1
---
Mục tiêu: 6 tháng sau, bất kỳ ai trong team cũng tìm lại được 1 asset, biết nó tạo từ prompt nào, công cụ nào, và tạo thêm bản cùng style trong 10 phút. Lưu trữ không phải việc cuối dự án, nó là thói quen sau mỗi ảnh dùng được.

**Cấu trúc thư mục mỗi dự án**

```markdown
TenDuAn/
  00_brief/        GDD, brief art nhận từ game designer
  01_moodboard/    ảnh tham khảo + ghi chú lấy gì
  02_concept/      hướng style, style sheet đã duyệt
  03_production/
     source/       PSD, file 3D, file gốc
     export/       file giao cho dev
  04_marketing/    icon, ảnh store, asset video, kết quả test
  05_prompts/      prompt_log (bảng ghi prompt)
  99_archive/      bản cũ, hướng bị loại
```

**Lưu trữ ngay trong công cụ**

- **Midjourney:** đánh dấu thích và sắp vào folder theo dự án trên trang web; lưu lại link job của ảnh đã chọn.
- **Magnific:** mỗi dự án 1 project/folder; dùng Spaces để lưu cả chuỗi xử lý (tạo, phóng to, tách nền) thành quy trình dùng lại được.
- **ChatGPT:** mỗi dự án 1 Project riêng, đưa brief art và style sheet vào đó để mọi cuộc trò chuyện có cùng bối cảnh. Chỉ đưa tài liệu nội bộ vào công cụ AI mà công ty cho phép.
