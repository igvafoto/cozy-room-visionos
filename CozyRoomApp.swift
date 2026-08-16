import SwiftUI
import WebKit

@main
struct CozyRoomApp: App {
    var body: some Scene {
        WindowGroup {
            CozyRoomView()
        }
    }
}

struct CozyRoomView: View {
    var body: some View {
        WebViewContainer(url: URL(string: "https://igvafoto.github.io/cozy-room/")!)
            .ignoresSafeArea()
    }
}

/// 一个铺满窗口的 WKWebView，加载线上「小窝」3D 网页。
/// 用 WebView 包原生 App 的好处：不挑 visionOS 版本（1.x 也能装），
/// 且网页里的 Three.js / ES module / WebGL 全部走真实 http，无需本地服务器。
struct WebViewContainer: UIViewRepresentable {
    let url: URL

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        let webView = WKWebView(frame: .zero, configuration: config)
        // 与网页背景一致的米色，避免加载瞬间露白
        webView.backgroundColor = UIColor(red: 0.953, green: 0.933, blue: 0.902, alpha: 1)
        webView.isOpaque = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        webView.scrollView.isScrollEnabled = false
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
