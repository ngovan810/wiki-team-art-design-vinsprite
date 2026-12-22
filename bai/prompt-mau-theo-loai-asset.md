---
tieu_de: Prompt mẫu theo loại asset
buoc: 4
trang_thai: Có bản nháp
nguoi_viet: 
ghi_chu: 
thu_tu: 1
---
Mỗi loại asset dùng 1 khung prompt cố định: thay phần trong [ngoặc vuông], giữ nguyên phần style và tham số. Khung này dùng chung cho mọi dự án; mỗi dự án chỉ khác phần **[câu style]** và mã `--sref` lấy từ style sheet.

**Công thức chung**

| Thứ tự | Phần | Ví dụ |
| --- | --- | --- |
| 1 | Chủ thể | cheerful little chef character |
| 2 | Hành động, trạng thái | holding a frying pan, idle pose |
| 3 | Góc nhìn, khung | front view, full body, centered |
| 4 | Nền | isolated on plain white background |
| 5 | Câu style của dự án | chunky toy-like shapes, soft shading, mobile casual game art |
| 6 | Yêu cầu đọc rõ | clean readable silhouette, thick outline |
| 7 | Tham số | `--ar 1:1 --sref [mã] --no text, shadow` |

**Quy tắc khi dùng khung**

- Chủ thể đứng đầu. Midjourney coi trọng phần đầu prompt hơn phần cuối.
- Midjourney không tạo nền trong suốt. Viết `isolated on plain white background` rồi tách nền bằng Magnific, hoặc dùng ChatGPT Images khi cần nền trong suốt ngay.
- Câu style và `--sref` copy nguyên từ style sheet, không tự viết lại theo ý mình.
- Prompt viết bằng tiếng Anh. Nếu chưa quen, nhờ ChatGPT dịch mô tả tiếng Việt sang theo đúng khung này.

### Nhân vật

Dùng cho nhân vật chính, NPC, quái. Làm bản đứng thẳng trước, chốt hình dáng, rồi mới làm tư thế và biểu cảm.

```markdown
[nhân vật: loài, tuổi, dáng người, trang phục, 1 đặc điểm nhận dạng], [tư thế: idle pose / running / cheering], front view, full body, centered, isolated on plain white background, [câu style], clean readable silhouette, big head small body proportions --ar 1:1 --sref [mã] --no text, background props
```

**Bảng nhân vật 3 góc (character sheet):**

```markdown
character turnaround sheet of [nhân vật], front view, side view, back view, same character in all views, neutral pose, plain white background, [câu style] --ar 16:9 --sref [mã] --no text
```

**Đổi tư thế, biểu cảm mà giữ đúng nhân vật:** đưa ảnh nhân vật đã chốt vào Edit Model của Midjourney hoặc ChatGPT Images, rồi chỉ mô tả thay đổi:

```markdown
Giữ nguyên nhân vật trong ảnh: hình dáng, màu, trang phục, tỷ lệ.
Chỉ đổi tư thế thành [tư thế] và biểu cảm thành [vui / buồn / giận / ngạc nhiên].
Nền trong suốt, nhìn chính diện, toàn thân.
```

Kiểm tra: tô đen cả nhân vật vẫn nhận ra; tay đủ ngón; các bản tư thế cùng màu và cùng tỷ lệ.

### Vật phẩm, vật thể trong game

Dùng cho đồ nhặt được, tiền, phần thưởng, vật cản. Tạo cả bộ trong 1 ảnh để các món cùng style, rồi cắt ra.

```markdown
[vật phẩm], game item icon, 3/4 view, centered, isolated on plain white background, [câu style], bold simple shapes, thick outline, readable at small size --ar 1:1 --sref [mã] --no text, hands, background
```

**Cả bộ trong 1 ảnh:**

```markdown
game item set of [số lượng] [nhóm vật phẩm: fruits / gems / tools], arranged in a neat grid, evenly spaced, each item separate, plain white background, [câu style], consistent lighting --ar 1:1 --sref [mã] --no text
```

**Cấp độ nâng cấp (cùng món, 3 cấp):** dùng ChatGPT Images với ảnh món gốc:

```markdown
Từ vật phẩm trong ảnh, tạo 3 cấp nâng cấp đặt cạnh nhau: cấp 1 đơn giản, cấp 2 thêm chi tiết và viền kim loại, cấp 3 lộng lẫy, phát sáng nhẹ.
Giữ nguyên hình dáng cơ bản và style. Nền trong suốt.
```

Kiểm tra: thu nhỏ còn 64 px vẫn biết là món gì; các món trong bộ cùng hướng sáng.

### Nền, màn chơi

Dùng cho nền gameplay, nền menu, nền loading. Nền phải nhường chỗ cho nhân vật và UI: ít chi tiết ở giữa, màu dịu hơn nhân vật.

```markdown
[địa điểm: cozy kitchen / forest path / city rooftop], game background, [góc nhìn: top-down / side-scrolling / 3/4 view], empty center area for gameplay, no characters, [thời gian, ánh sáng: sunny day / warm sunset], [câu style], low contrast details, soft colors --ar 9:16 --sref [mã] --no characters, text, UI
```

**Cùng nền, nhiều biến thể (ngày, đêm, lễ hội):** dùng Relight của Magnific hoặc ChatGPT Images với ảnh nền gốc: “giữ nguyên bố cục, chỉ đổi thành ban đêm có đèn ấm”.

**Nền cuộn ngang, nền lặp:** thêm `--tile x` (lặp theo chiều ngang) hoặc `--tile y` (lặp theo chiều dọc) trong Midjourney V9.

Kiểm tra: đặt nhân vật và UI lên trên, nhân vật vẫn nổi rõ; vùng giữa không rối.

### Hiệu ứng (FX)

AI ra tốt ảnh tham khảo và sprite tĩnh cho hiệu ứng (nổ, lấp lánh, khói). Hiệu ứng chuyển động trong game vẫn do artist hoặc dev làm bằng hệ thống particle của engine.

```markdown
game VFX sprite of [hiệu ứng: coin burst / magic sparkle / cartoon explosion / dust puff], stylized, centered, isolated on solid black background, [màu], [câu style], clean shapes, no realistic smoke --ar 1:1 --sref [mã] --no text, characters
```

Nền đen giúp tách hiệu ứng bằng chế độ hòa trộn Screen/Add trong Photoshop hoặc engine.

**Dải khung hình (sprite sheet):** AI thường vẽ các khung không đều nhau, nên chỉ dùng làm tham khảo chuyển động:

```markdown
sprite sheet of [hiệu ứng], 6 frames in a single row, animation sequence from start to end, evenly spaced, black background, [câu style] --ar 3:1 --sref [mã]
```

### Texture lặp liền

Dùng cho mặt đất, tường, cỏ, nước, vải trên model 3D hoặc nền 2D.

```markdown
seamless tileable texture of [bề mặt: grass / wooden planks / cobblestone / sand], top-down flat view, even lighting, no shadows from objects, [câu style], stylized hand-painted --tile --ar 1:1 --sref [mã] --no text, objects
```

Kiểm tra: ghép 2x2 bản texture cạnh nhau, không thấy đường nối; không có chi tiết quá nổi làm lộ chỗ lặp.

### Bảng tra nhanh

| Loại asset | Công cụ tạo | `--ar` | Nền khi tạo | Bước sau |
| --- | --- | --- | --- | --- |
| Nhân vật | Midjourney, Edit Model | 1:1 | Trắng | Magnific tách nền, artist sửa tay mắt |
| Vật phẩm | Midjourney, ChatGPT | 1:1 | Trắng hoặc trong suốt | Cắt từng món, tách nền |
| Nền | Midjourney | 9:16 | Cảnh đầy đủ | Magnific Precision phóng to |
| UI | Midjourney tham khảo, ChatGPT nút lẻ | 9:16 hoặc 1:1 | Đơn sắc | Dựng lại 9-slice trong Figma/Photoshop |
| Icon store | Midjourney | 1:1 | Gradient | Artist vẽ lại, xuất đúng kích thước store |
| Hiệu ứng | Midjourney | 1:1 | Đen | Hòa trộn Screen/Add, làm chuyển động trong engine |
| Texture | Midjourney `--tile` | 1:1 | Toàn khung | Ghép 2x2 kiểm tra đường nối |

Có prompt hay mới, hãy thêm vào đúng mục ở trên, kèm 1 ảnh kết quả và tên dự án đã dùng.
