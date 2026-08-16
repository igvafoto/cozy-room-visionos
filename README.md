# 小窝 · 离线版独立 App（Apple Vision Pro）

## 这是什么

把整个 3D 小窝（房间、家具、拖拽、旋转）**完整打包进一个 App**。安装后**永远不联网、不依赖任何网站**——无论你在什么网络环境下，点开就能玩。不挑 visionOS 版本（1.x 也能装）。

> 之前你遇到「网站打不开」，正是因为在线版要从网上加载。这版彻底把网页塞进 App 自己身体里，再也不碰网络。

## 你需要准备

- 一台 **Mac 电脑**（用来编译安装）
- **Xcode**（Mac App Store 免费下载，约 7GB+，装一次就好）
- 你的 **Apple ID**（免费账号即可签名；有效期 7 天，到期重装一次）
- **Apple Vision Pro** 头显

## 在 Mac 上安装（5 步）

### 1. 下载工程

打开这个链接，点右上角 **Code → Download ZIP**，解压得到 `cozy-room-visionos` 文件夹：

https://github.com/igvafoto/cozy-room-visionos

文件夹里应有：`CozyRoomApp.swift`、`README.md`、`web/`（里面是 3D 网页的全部文件）。

### 2. 新建 Xcode 工程

- 打开 Xcode → **Create New Project**（或菜单 File → New → Project）
- 平台选 **visionOS**，模板选 **App**，点 Next
- Product Name 填 `CozyRoom`（随意），Interface 选 **SwiftUI**，Language 选 **Swift**
- 选个本地保存位置，Create

### 3. 替换代码 + 加入网页资源（最关键）

在 Xcode 左侧文件列表里：

- **删除** Xcode 自动生成的那个带 `@main` 的文件（通常叫 `CozyRoomApp.swift`）
- 把下载文件夹里的 **`CozyRoomApp.swift`** 拖进左侧文件列表
- 把下载文件夹里的 **`web` 文件夹** 拖进左侧文件列表
  - ⚠️ 弹出的选项窗口里，一定要选 **「Create folder references」**（蓝色文件夹图标），并勾选 **Add to targets** 里你的工程名
  - 这步做对了，App 里才会有网页；做错（选了 Group，黄色文件夹）离线网页就加载不出来

### 4. 连接头显并运行

- 用 **USB-C 线**把 Vision Pro 连到 Mac（或同一 Apple ID + 同一 Wi-Fi 无线连接）
- Xcode 顶部设备选择器选你的 **Apple Vision Pro**
- 第一次在 **Signing & Capabilities** 的 Team 里登录你的 **Apple ID**（Xcode 自动签名；若报错，检查头显已开「开发者模式」）
- 点左上角 **▶ Run**（或 Cmd+R），编译完会自动安装并打开

### 5. 信任开发者（仅首次）

头显上若提示「不受信任的开发者」：

- 头显 **设置 → 通用 → VPN 与设备管理 → 开发者 App** → 信任你的 Apple ID

## 常见问题

- **打开后白屏**：99% 是 `web` 文件夹没以「蓝色文件夹(folder reference)」加入，或没勾选 target。回到第 3 步重新拖入。
- **Xcode 报 Sendable / 并发相关错误**：在工程的 **Build Settings** 里把 **Swift Language Mode** 设为 **Swift 5** 即可。
- **7 天后续航**：免费 Apple ID 签名的 App 有效期 7 天。到期后把头显连回 Mac，Xcode 里点一次 Run 重装即可。想一年不重装需 $99 开发者账号。
- **头显要先开「开发者模式」**：头显 **设置 → 隐私与安全 → 开发者模式 → 打开**，按提示重启头显。

## 技术说明（给好奇的你）

App 内部用 `WKWebView` 加载一个**内嵌的极简本地 HTTP 服务器**（`http://127.0.0.1`），由它提供打包好的 3D 网页。这样既绕开了 `file://` 下 ES module 的跨域限制，又能完全离线运行。
