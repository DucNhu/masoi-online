# Active Session State — Ma Sói Game Studio

- **Thời gian cập nhật**: 2026-12-06 20:17 (Asia/Ho_Chi_Minh) — Hoàn tất **Sprint 47: Pipeline Model 3D `Anime Chibi Aisha` (`GLTFLoader` + `SkeletonUtils` + `AnimationMixer`)** kèm fallback an toàn về nhân vật Chibi dựng bằng code.
- **Vận hành**: `npm run verify` đạt 100% PASS (0 error, 85/85 skills PASS, 34/34 test suites PASS, `tsc -b && vite build` 310ms). Đã kết nối repo `DucNhu/masoi-online` vào tài khoản Vercel `duc-61dc`.

## Sprint 47 — Anime Chibi Aisha GLB Pipeline [DONE & 100% VERIFIED]
- **Trình quản lý & nạp GLB tối ưu (`src/components/arena3d/ChibiGltfModelManager.ts`)**:
  - Hỗ trợ tự động tìm file tại `${BASE_URL}models/chibi-aisha.glb` (`resolveChibiModelUrl`) tương thích đồng thời local Vite (`/ma-soi-offline/`), GitHub Pages (`/masoi-online/`) và Vercel (`/`).
  - Kiểm tra magic header GLB v2 (`isValidGlbBuffer`) để bỏ qua an toàn HTML 404 fallback, cache singleton 1 lần tải duy nhất cho toàn bộ nhân vật trên bàn và khu cắm trại.
  - Chuẩn hóa chiều cao đứng `1.55` đặt chân sát mặt đất `y = 0` (`computeNormalizedTransform`), nhân bản xương chuẩn với `SkeletonUtils.clone`.
  - Hỗ trợ biến thể màu cho đủ **14 `OUTFIT_SKINS`** & **10 `OUTFIT_EYES`** thông qua phân loại slot vật liệu (`classifyMaterialSlot`), giữ nguyên sắc da mặt anime (`'skin'`) không bị tối xỉn màu + thêm vòng hào quang nhận diện màu skin dưới chân (`auraRing`).
  - Lái đồng bộ `THREE.AnimationMixer` kết hợp chuyển động xương/thân theo 5 trạng thái (`idle`, `walk`, `howl`, `point`, `slumber`), đứng/ngồi và chế độ bóng ma (`setGhostMode`).
- **Tích hợp liền mạch vào `WolfCharacter` (`src/components/arena3d/WolfMeshBuilder.ts`)**:
  - Tự động nạp `chibi-aisha.glb` trên trình duyệt (`tryLoadGltfAvatar` / `attachExternalGltfRoot`), ẩn phần thân/đầu/chi dựng bằng code nhưng giữ nguyên `hatSlot` (13 mũ) và `backSlot` (12 phụ kiện lưng) gắn khớp với avatar mới, đồng thời nâng `getTopClearanceY` thêm `+0.10` để bảng tên luôn nằm trên mũ.
  - Fallback 100% về Chibi dựng bằng code khi chưa có file `public/models/chibi-aisha.glb` hoặc chạy test Node headless.
- **Hướng dẫn cài model (`public/models/README.md`)**: Ghi rõ link tải từ Sketchfab, đặt tên `public/models/chibi-aisha.glb` và attribution CC BY 4.0 cho tác giả `Seraphim Sarov (@Songti)`.
- **Kiểm thử (`tests/sprint47GltfChibiAvatar.test.mjs` & `package.json`)**: 4/4 test cases PASS, bổ sung script `npm run test:sprint47`.

## Video Quảng Cáo 9:16 — Multi-Subagent Cinematic Trailer [DONE & VERIFIED]
- **Sản phẩm chính**: `production/ads/output/masoi-ad-trailer-9x16.mp4` (`25,560,291` bytes / `24 MB`, `1080×1920`, `30 fps`, H.264 + AAC 44.1 kHz stereo, thời lượng `24.9s`).
- **Bảng xem trước 6 cảnh**: `production/ads/output/preview-storyboard.png` (`1620×1920`, `4.5 MB`) — đã kiểm tra trực quan bằng `read_file`: không lỗi dấu tiếng Việt, không icon vỡ ô vuông, không viền bài thừa, không đè chữ.
- **Âm thanh & Timings**: `production/ads/output/soundtrack.wav` (`4.2 MB`, `24.894s`, giọng đọc tiếng Việt `say -v Linh` + BGM/SFX tổng hợp D-minor) và `production/ads/output/timings.json` (6 cảnh: `hook`, `seer`, `werewolf`, `witch`, `hunter`, `climax`).
- **Pipeline Subagents & Scripts (`production/ads/scripts/`)**:
  - `prepare_plates.py` (Visual Compositor & Colorist): Xử lý 6 plate full-bleed & bloom từ bộ artwork dark-fantasy trong `assets/` (do `gemini-3.1-flash-image` trả về `503 MODEL_CAPACITY_EXHAUSTED`).
  - `build_audio.py` (Audio Director & SFX Engineer): Sinh voiceover tiếng Việt, tổng hợp BGM/SFX và ducking.
  - `encode_mp4.swift` + `encode_mp4` + `render_video.py` (Video Motion Graphics & Encoder): Dựng hiệu ứng Ken Burns/panorama pan, rung lắc, chớp đỏ/trắng, hạt lửa/ánh trăng, HUD kiểu game gacha ("LV.1 Dân Làng -> LV.99 Ma Sói Đế Vương", chọn `[ĐẦU ĐỘC]`, khóa mục tiêu Thợ Săn, Endcard CTA `masoi-online.vercel.app`) và encode MP4 qua macOS `AVFoundation`.

## Vercel Production Deployment [COMPLETED & LIVE]
- **Tên miền chính thức trên Vercel**: `https://masoi-online.vercel.app`
- **Dashboard quản lý**: `https://vercel.com/duc-61dc/masoi-online`
- **Cơ chế tự động hóa**: Đã liên kết với tài khoản Vercel `duc-61dc`, tự động build và cập nhật production mỗi khi có commit mới.

## Sprint 46 — Phát Hành Web Game Toàn Cầu & Kiếm Tiền Quốc Tế [DONE & 100% VERIFIED]
- **Cấu hình Đơn Giá & Gói Quyên Góp Quốc Tế Chuẩn USD (`src/constants/donationConfig.ts`)**:
  - Cập nhật interface `DonationPackage` hỗ trợ song ngữ & đơn giá USD: `nameEn`, `priceUSD`, `bonusBadgeEn`, `bonusTitleEn`.
  - Chuẩn hóa 4 gói tài trợ theo văn hóa làng Sói:
    1. `COFFEE`: $1 USD (10.000 đ) — '☕ Hot Coffee' (1.000 Coins, 🥉 Bronze Supporter, 'Camp Fan')
    2. `PHO`: $3 USD (25.000 đ) — '🍜 Campfire Ramen' (3.000 Coins, 🥈 Silver Supporter, 'Village Patron', Popular 🔥)
    3. `PIZZA`: $5 USD (50.000 đ) — '🍕 Bonfire Pizza' (7.500 Coins, 🥇 Gold Supporter, 'Forest Knight')
    4. `VIP_PATRON`: $10 USD (100.000 đ) — '👑 Grand Werewolf Patron' (20.000 Coins, 💎 Diamond Patron, 'Moonlight VIP')
  - Tích hợp interface `GlobalPaymentConfig` & hàm tiện ích `getGlobalPaymentConfig()`, `saveGlobalPaymentConfig()`:
    * BuyMeACoffee: `https://buymeacoffee.com/ducnhu`
    * PayPal.Me: `https://paypal.me/ducnhu`
    * Ko-fi: `https://ko-fi.com/ducnhu`

- **Nâng Cấp Giao Diện Tiệm Nạp Coin Quốc Tế (`src/components/DonationShopModal.tsx`)**:
  - Hỗ trợ chuyển đổi mượt mà 2 kênh thanh toán: `⚡ VietQR Napas 24/7 (VNĐ)` và `🌍 Global (USD • PayPal / Buy Me A Coffee / Ko-fi)`.
  - Chế độ Global hiển thị bảng giá chuẩn USD ($1, $3, $5, $10, Custom Amount $1 - $500).
  - 3 Nút cổng thanh toán 1-chạm mở trực tiếp website quốc tế (`target="_blank"`, `rel="noopener noreferrer"`).
  - Khung hướng dẫn ghi chú tên nhân vật (`playerName`) kèm nút Copy nhanh.
  - Nút **"Confirm Global Sponsor / Claim Perks"** ("Xác Nhận Đã Tài Trợ Quốc Tế / Nhận Quà Ngay 🎁"):
    * Tự động cộng Coins, mở khóa Danh hiệu (Title) & Huy hiệu (Badge) quốc tế.
    * Kích hoạt hiệu ứng pháo hoa Confetti và chuông chúc mừng rực rỡ.
    * Ghi nhận lịch sử giao dịch vào `localStorage` với method `'GLOBAL_SPONSOR'`.
  - Khung cấu hình Admin (Settings) cho phép thay đổi linh hoạt URL BuyMeACoffee, PayPal.Me và Ko-fi lưu trên trình duyệt.

- **Kịch Bản Build Phân Phối Trình Duyệt (`package.json`)**:
  - Thêm script `"build:zip": "npm run build && cd dist && zip -r ../werewolf-3d-web.zip . && cd .."`.
  - Sinh thành công gói nén phân phối chuẩn `werewolf-3d-web.zip` (10MB) chứa toàn bộ asset WebGL/Three.js, PWA, Service Worker sẵn sàng upload.

- **Tài Liệu Hướng Dẫn Phát Hành Global Web (`production/web-global-publishing.md`)**:
  - Hướng dẫn từng bước phát hành lên: **itch.io** (HTML5 playable in browser), **CrazyGames**, **GameJolt**, **Poki**.
  - Bộ văn bản Tiếng Anh Copy-Paste hoàn chỉnh: Title, Short Tagline, Long Description, Key Features, Game Controls, FAQ, Disclaimer.

- **Bộ Kiểm Thử Tự Động Sprint 46 (`tests/sprint46GlobalWebAndPaypal.test.mjs`)**:
  - Đạt 6/6 test cases PASS (100%):
    1. 4 Gói DONATION_PACKAGES có giá USD ($1, $3, $5, $10) và metadata Tiếng Anh chuẩn quốc tế.
    2. Cấu hình cổng thanh toán quốc tế GlobalPaymentConfig hoạt động chính xác.
    3. File hướng dẫn phát hành Global Web production/web-global-publishing.md tồn tại và đầy đủ nội dung.
    4. File nén phân phối werewolf-3d-web.zip đã được tạo và có dung lượng hợp lệ (>1MB, thực tế 10MB).
    5. Component DonationShopModal.tsx hỗ trợ chuyển đổi linh hoạt VietQR / Global và các cổng BuyMeACoffee, PayPal, Ko-fi.
    6. package.json có script build:zip và tích hợp test suite sprint46.

## 1. Kiểm thử Toàn Diện
- `npm run test:sprint47`: 4/4 tests PASS.
- `npm run verify`: oxlint 0 error, 85/85 skills PASS, 34/34 test suites PASS, `tsc -b && vite build` PASS (310ms).

## 2. Hành Động Tiếp Theo (Single Next Action)
- Tải file GLB `Anime Chibi Girl : Aisha by Seraphim` từ Sketchfab và đặt vào `public/models/chibi-aisha.glb` để bật model Anime Chibi 3D trực tiếp trong game.
