# Hướng dẫn Build — Nhật Ký Bubble Ngày

## Tổng quan

| Môi trường | Kết quả |
|------------|---------|
| `npm run dev` | Web dev server (có iPhone frame mockup) |
| `npm run build` | Build tĩnh vào `/dist` |
| Capacitor + Android Studio | File APK / AAB cài được trên Android |
| Capacitor + Xcode (macOS) | File IPA cài được trên iOS |

Khi chạy trong Capacitor native shell, app tự detect (`window.Capacitor.isNativePlatform()`) và bỏ iPhone frame, hiển thị full-screen với safe area tự động.

---

## Yêu cầu

### Chung
- Node.js ≥ 18
- npm ≥ 9

### Android
- [Android Studio](https://developer.android.com/studio) (bản mới nhất)
- Android SDK 34+
- JDK 17+ (Android Studio tự đi kèm)
- Máy Windows / macOS / Linux đều được

### iOS
- macOS (bắt buộc)
- [Xcode](https://developer.apple.com/xcode/) ≥ 15
- Apple Developer account (miễn phí để test trên máy thật, $99/năm để lên App Store)
- CocoaPods: `sudo gem install cocoapods`

---

## Cấu hình hiện tại

```json
// capacitor.config.json
{
  "appId": "com.nomadium.dayplanner",
  "appName": "Stone Day Planner",
  "webDir": "dist"
}
```

Sửa `appId` và `appName` nếu cần trước khi build release.

---

## Quy trình build mỗi lần thay đổi code

```bash
# 1. Build web app ra /dist
npm run build

# 2. Sync /dist vào thư mục native
npx cap sync
```

Chạy 2 lệnh này **mỗi lần** trước khi mở Android Studio / Xcode.

---

## Android

### Lần đầu setup

```bash
# (đã cài sẵn trong repo — chỉ cần nếu chưa có thư mục android/)
npx cap add android
```

### Build APK debug (test nhanh)

```bash
npm run build && npx cap sync
npx cap open android
```

Trong Android Studio:
- Chờ Gradle sync xong
- **Run > Run 'app'** để chạy trên emulator hoặc thiết bị thật
- Hoặc **Build > Build Bundle(s) / APK(s) > Build APK(s)** để ra file `.apk`

### Build AAB release (lên Play Store)

Trong Android Studio:
1. **Build > Generate Signed Bundle / APK**
2. Chọn **Android App Bundle** (khuyến nghị cho Play Store)
3. Tạo hoặc chọn keystore (lưu keystore ở nơi an toàn, mất là không update được app)
4. Chọn **release** build variant
5. Finish → file `.aab` xuất ra trong `android/app/release/`

### Lưu ý Android

- **Keystore**: Backup file `.jks` và mật khẩu ở nơi khác ngoài repo. Mất keystore = không thể cập nhật app trên Play Store.
- **Edge-to-edge**: App đã dùng `env(safe-area-inset-*)`. Nếu status bar bị che nội dung, cài thêm:
  ```bash
  npm install @capacitor/status-bar
  ```
  Rồi gọi trong `main.jsx` khi app khởi động:
  ```js
  import { StatusBar, Style } from '@capacitor/status-bar';
  if (window?.Capacitor?.isNativePlatform()) {
    StatusBar.setStyle({ style: Style.Dark });
    StatusBar.setBackgroundColor({ color: '#0c0a07' });
    StatusBar.setOverlaysWebView({ overlay: true }); // Android only
  }
  ```
- **Minimum SDK**: Mặc định Capacitor 8 đặt minSdk = 23 (Android 6.0). Có thể chỉnh trong `android/variables.gradle`.

---

## iOS

### Lần đầu setup (macOS)

```bash
npm install @capacitor/ios
npx cap add ios
cd ios/App && pod install && cd ../..
```

### Build và chạy

```bash
npm run build && npx cap sync
npx cap open ios
```

Trong Xcode:
- Chọn scheme **App**
- Chọn thiết bị/simulator ở toolbar
- **Product > Run** (⌘R) để chạy
- **Product > Archive** để tạo build cho App Store / TestFlight

### Lưu ý iOS

- **Signing**: Trong Xcode > Signing & Capabilities, chọn Team và để Xcode tự quản lý provisioning profile.
- **Bundle ID**: Phải khớp với `appId` trong `capacitor.config.json` (`com.nomadium.dayplanner`).
- **Safe area**: Đã xử lý qua `env(safe-area-inset-*)` trong CSS + `viewport-fit=cover` trong `index.html`. Dynamic Island và notch được cover tự động.
- **Status bar**: `apple-mobile-web-app-status-bar-style: black-translucent` đã có trong `index.html` — status bar sẽ trong suốt trên nền tối của app.

---

## Live reload khi dev trên thiết bị thật

Thay vì build mỗi lần, có thể dùng live reload:

```bash
# Lấy IP máy tính trong LAN
ipconfig  # Windows
ifconfig  # macOS/Linux

# Chạy dev server
npm run dev
```

Thêm vào `capacitor.config.json`:
```json
{
  "server": {
    "url": "http://192.168.x.x:5173",
    "cleartext": true
  }
}
```

Sau đó `npx cap sync` và chạy app từ Android Studio / Xcode. App sẽ load từ dev server trên máy tính — HMR hoạt động như trên browser.

> ⚠️ Nhớ xoá `server.url` trong `capacitor.config.json` trước khi build release, không thì app production sẽ load từ máy dev của bạn.

---

## Lỗi thường gặp

### `SyntaxError: Unexpected token '='` trên Android WebView
Android WebView cũ không hiểu logical assignment operators (`??=`, `||=`, `&&=`) của ES2021.  
**Đã fix** trong `vite.config.js` với `build.target: ['chrome80', 'es2019']` — esbuild tự transpile xuống.  
Nếu vẫn gặp lỗi JS tương tự, hạ target xuống `chrome76` hoặc `es2018`.

### `[ERROR:gl_surface_egl.cc] eglChooseConfig failed`
Warning GPU của Android emulator — vô hại, bỏ qua.

---

## Checklist trước khi release

- [ ] Xoá `server.url` trong `capacitor.config.json` (nếu có dùng live reload)
- [ ] `npm run build` ra build production (không có `--mode development`)
- [ ] `npx cap sync`
- [ ] Tăng `versionCode` / `versionName` trong `android/app/build.gradle` (Android)
- [ ] Tăng `CFBundleShortVersionString` / `CFBundleVersion` trong `ios/App/Info.plist` (iOS)
- [ ] Test trên thiết bị thật trước khi submit
- [ ] Backup keystore (Android) ở nơi an toàn

---

## Cấu trúc liên quan

```
bubble-planner/
├── src/
│   ├── App.jsx          # Mount() detect native vs browser
│   └── styles.css       # .native-root với safe-area-inset-*
├── index.html           # viewport-fit=cover, apple meta tags
├── capacitor.config.json
├── android/             # Native Android project (Android Studio)
├── dist/                # Web build output (gitignored)
└── BUILDING.md          # File này
```
