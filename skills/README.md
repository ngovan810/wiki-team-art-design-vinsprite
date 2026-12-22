# Thư viện skill

Mỗi skill là một file `.md` trong thư mục này. Trang wiki tự đọc mọi file ở đây (trừ file README và file bắt đầu bằng `_`) và hiện trong tab **Thư viện skill**.

Cách nhanh nhất để thêm skill: mở wiki, vào tab **Thư viện skill**, bấm **Thêm skill**.

## Mẫu một file skill

```
---
ten: Dịch chữ asset bằng ChatGPT
mo_ta: Dịch file Excel chữ trong game, giữ giới hạn độ dài và bảng thuật ngữ
cong_cu: ChatGPT
buoc: 4
link: https://drive.google.com/...
nguoi_viet: Tên bạn
---

## Dùng khi nào

## Cách dùng

## Prompt
```

- `ten`: tên skill.
- `mo_ta`: một câu nói skill làm gì.
- `cong_cu`: công cụ AI dùng.
- `buoc`: số bước trong flow (1 đến 6, 0 là quản lý file, 7 là công cụ AI).
- `link`: link tải folder skill trên Google Drive, nếu có.
