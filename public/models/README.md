# Hướng Dẫn Cài Đặt Model 3D Chibi Aisha (GLB)

Thư mục này chứa model nhân vật 3D định dạng `.glb` dùng cho đấu trường và khu cắm trại 3D của **Ma Sói Online**.

## 1. Tải & Cài Đặt `chibi-aisha.glb`

1. Truy cập trang model trên Sketchfab:
   `https://sketchfab.com/3d-models/none-7740c6c777ba46febdff48a6a1c69dd1`
2. Nhấn **Download 3D Model** và chọn định dạng **glTF Binary (`.glb`)**.
3. Đổi tên file tải về thành **`chibi-aisha.glb`** và đặt đúng vào đường dẫn:
   `public/models/chibi-aisha.glb`
4. Khi chạy dev hoặc build (`vite`), model sẽ được tự động nạp từ `${BASE_URL}models/chibi-aisha.glb` thông qua bộ nhớ đệm singleton (`ChibiGltfModelManager`) để dùng chung cho toàn bộ nhân vật trên bàn chơi mà không tải lại nhiều lần.

## 2. Cơ Chế Tự Động Fallback (An Toàn Tuyệt Đối)

- Nếu chưa đặt file `public/models/chibi-aisha.glb` (hoặc file tải về bị lỗi/không hợp lệ header GLB v2), hệ thống sẽ **tự động giữ nguyên nhân vật Chibi 3D procedural mặc định** của `WolfCharacter` mà không gây lỗi hay gián đoạn trận đấu.
- Khi có `chibi-aisha.glb` hợp lệ, nhân vật Aisha sẽ tự động được chuẩn hóa chiều cao đứng (`1.55m`), bảo toàn nguyên bản màu da/khuôn mặt anime, phối màu tóc/áo/phụ kiện/mắt theo **14 Skin & 10 Màu Mắt** trong tủ đồ và gắn khớp **Mũ (`hatSlot`) & Phụ kiện lưng (`backSlot`)**.

## 3. Ghi Công Bản Quyền (CC BY 4.0 Attribution — Bắt Buộc)

Model được cấp phép theo **Creative Commons Attribution 4.0 (CC BY 4.0)**. Khi phân phối hoặc phát hành game, bắt buộc giữ nguyên thông tin ghi công tác giả:

- **Tác phẩm**: `"Anime Chibi Girl : Aisha by Seraphim"`
- **Tác giả**: `Seraphim Sarov (@Songti), Sketchfab`
- **Nguồn**: `https://sketchfab.com/3d-models/none-7740c6c777ba46febdff48a6a1c69dd1`
- **Giấy phép**: CC BY 4.0
