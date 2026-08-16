# 小窝 · 离线版独立 App（Apple Vision Pro）

## 这是什么

把整个 3D 小窝（房间、家具、拖拽、旋转）**完整打包进一个 App**。安装后**永远不联网、不依赖任何网站**——无论你在什么网络环境下，点开就能玩。不挑 visionOS 版本（1.x 也能装）。

> 之前你遇到「网站打不开」，正是因为在线版要从网上加载。这版彻底把网页塞进 App 自己身体里，再也不碰网络。

## 你需要准备

- 一台 **Mac 电脑**（用来编译安装）
- **Xcode**（Mac App Store 免费下载，约 7GB+，装一次就好）
- 你的 **Apple ID**（免费账号即可签名；有效期 7 天，到期重装一次）
- **Apple Vision Pro** 头显

## 在 Mac 上安装（4 步，超简单）

### 1. 下载工程

打开这个链接，点右上角 **Code → Download ZIP**，解压得到一个文件夹：

https://github.com/igvafoto/cozy-room-visionos

> 文件夹里已经是一个**完整的 Xcode 工程**：`CozyRoom.xcodeproj`（双击即用）、`CozyRoomApp.swift`（全部代码）、`web/`（3D 网页全部文件）。**你不用自己建工程、不用拖文件**，这些坑我都替你做掉了。

### 2. 双击打开工程

双击文件夹里的 **`CozyRoom.xcodeproj`**，会自动用 Xcode 打开。

- 第一次打开若提示「不受信任的开发者 / 无法验证」，在弹窗里点「**打开**」即可。
- 打开后左侧能看到：`CozyRoomApp.swift`（代码）和一个**蓝色**的 `web` 文件夹（这就是离线网页，蓝色 = 完整打包进 App，白屏克星）。

### 3. 连接头显并运行

- 用 **USB-C 线**把 Vision Pro 连到 Mac（或同一 Apple ID + 同一 Wi-Fi 无线连接）
- Xcode 顶部设备选择器选你的 **Apple Vision Pro**
  - 第一次连：头显需先开「**开发者模式**」——头显 **设置 → 隐私与安全 → 开发者模式 → 打开**，按提示重启头显
- 在左侧工程根节点选 **CozyRoom → Signing & Capabilities**，第一次在 **Team** 里登录你的 **Apple ID**（Xcode 自动签名）
- 点左上角 **▶ Run**（或 Cmd+R），编译完会自动安装并打开，就能玩了

### 4. 信任开发者（仅首次）

头显上若提示「不受信任的开发者」：

- 头显 **设置 → 通用 → VPN 与设备管理 → 开发者 App** → 信任你的 Apple ID

## 常见问题

- **打开后白屏**：说明 `web` 文件夹没正确打包（正常情况下它应该是**蓝色**文件夹且已勾选进 App）。重新 Download ZIP 解压、双击 `CozyRoom.xcodeproj` 再 Run 一次即可。
- **Xcode 报 Swift 并发 / Sendable 错误**：在工程的 **Build Settings → Swift Language Mode** 设为 **Swift 5**（工程已默认设好，一般不用动）。
- **7 天后续航**：免费 Apple ID 签名的 App 有效期 7 天。到期后把头显连回 Mac，Xcode 里点一次 Run 重装即可。想一年不重装需 $99 开发者账号。
- **没有头显的「开发者模式」选项**：系统是 1.x 也行，开发者模式入口在「设置 → 隐私与安全」里，滚动到最下面。

## 技术说明（给好奇的你）

App 内部用 `WKWebView` 加载一个**内嵌的极简本地 HTTP 服务器**（`http://127.0.0.1`），由它提供打包好的 3D 网页。这样既绕开了 `file://` 下 ES module 的跨域限制，又能完全离线运行。
