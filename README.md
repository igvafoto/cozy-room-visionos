# 小窝 · visionOS 独立 App（Xcode 工程）

把网页版「小窝」3D 多房间，包成一个能在 **Apple Vision Pro** 上独立运行的 App。
不挑系统版本 —— 即使是 visionOS 1.x 也能装（因为这是一个原生 App，不靠 Safari 的「添加到主屏幕」）。

原理：App 里是一个**全屏 WebView**，直接加载线上那个已经调稳定的小窝网页
（`https://igvafoto.github.io/cozy-room/`）。Three.js / WebGL / 拖拽交互全部照常工作。

---

## 一、你需要准备

| 东西 | 说明 |
|------|------|
| 一台 Mac | 装 **Xcode**（Mac App Store 免费，约 7GB+，装一次就好） |
| 一个 Apple ID | 你登录 Vision Pro 和 Mac 用的那个就行 |
| 你的 Vision Pro | 先开启「开发者模式」：头显里 **设置 → 隐私与安全 → 开发者模式 → 打开**，按提示重启头显 |

> 签名说明：用**免费 Apple ID** 签名的 App 有效期是 **7 天**，到期把头显连回 Mac、在 Xcode 点一次 ▶ Run 重装即可。
> 想一年不重装，就花 $99 开[苹果开发者账号](https://developer.apple.com/)，Xcode 里 Team 选那个付费账号即可。

---

## 二、安装步骤（约 10 分钟）

1. **拿到代码**
   - 在这个仓库点绿色 `Code` → `Download ZIP`，解压；或在 Mac 终端 `git clone` 本仓库。
   - 你会得到一个 `CozyRoomApp.swift` 文件。

2. **新建 Xcode 工程**
   - 打开 Xcode → `Create New Project`（或 `File → New → Project`）
   - 左上角平台选 **visionOS**，模板选 **App** → 下一步
   - `Product Name` 填「小窝」，`Interface` 选 `SwiftUI`，`Language` 选 `Swift` → 下一步 → 选个保存位置 → `Create`

3. **换掉默认代码**
   - 在 Xcode 左侧文件列表，删除自动生成的 `*App.swift`（默认叫 `小窝App.swift` 之类）和 `ContentView.swift`。
   - 把本仓库的 `CozyRoomApp.swift` **拖进**左侧文件列表（选「Copy if needed」）。
   - 现在工程里应该只有 `CozyRoomApp.swift` + `Assets.xcassets`。

4. **连上头显**
   - 用 USB-C 线连 Vision Pro 和 Mac；或保证两者**同一个 Apple ID + 同一个 Wi-Fi**（无线也行）。
   - 头显上若弹出「信任此电脑」，点信任。

5. **选设备并运行**
   - Xcode 窗口顶部中间，设备下拉里选你的 **Apple Vision Pro**。
   - 第一次会让你选 `Team`：选 `Add an Account…` → 登录你的 Apple ID（自动签名）。
   - 点 ▶ **Run**（或快捷键 Cmd+R）。
   - 等待编译 → 头显上自动安装并打开「小窝」，就能玩了。

---

## 三、常见问题

- **编译报错「Signing」相关**：Xcode 里点工程名 → `Signing & Capabilities` → `Team` 选你的 Apple ID；`Bundle Identifier` 改成你自己的（比如 `com.你的名字.cozyroom`），别和别人重。
- **头显里找不到设备**：确认头显已开「开发者模式」、已连 Mac、且同一 Apple ID。
- **拖拽 / 旋转家具没反应**：visionOS 的手势映射到网页指针事件偶尔要调。把现象告诉我，我再改 `CozyRoomApp.swift` 里的交互配置。
- **打开后空白 / 一直转**：App 需要**联网**才能加载线上小窝。确认头显有网；若仍空白，头显 Safari 打开那个链接确认网页本身正常。

---

## 四、想换成离线也能开？（进阶）

当前版本运行时联网加载网页。若要**完全离线**，可以把网页文件（index.html / main.js / vendor 等）打进 App，
并用 App 内嵌的迷你 HTTP 服务器本地托管。需要的话告诉我，我给你加这一版。

---

## 文件说明

- `CozyRoomApp.swift` —— 整个 App 的全部代码（一个全屏 WebView 加载小窝网页）。
- `README.md` —— 你正在看的这份说明。
