import SwiftUI
import WebKit
import Network
import Foundation

/// 小窝 · 离线版独立 App
/// 把整个 3D 网页（Three.js / 家具代码 / 图标）打包进 App 内部，
/// 由内嵌的极简 HTTP 服务器以 http://127.0.0.1 提供，
/// 因此彻底不依赖任何外部网站、不挑网络环境、不挑 visionOS 版本（1.x 也能装）。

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
        WebViewContainer()
            .ignoresSafeArea()
    }
}

/// 内嵌极简 HTTP 服务器：把 App 包内的 web 目录以 http 提供给 WKWebView。
/// 关键：ES module（import * as THREE from './vendor/three.module.js'）在 file:// 下
/// 会被浏览器的 CORS 拦截，走 http://127.0.0.1 则完全正常。
final class MiniServer {
    private var listener: NWListener?
    private let webRoot: URL
    private let queue = DispatchQueue(label: "cozy.miniserver")
    var onReady: ((UInt16) -> Void)?
    var onError: ((Error) -> Void)?

    init(webRoot: URL) {
        self.webRoot = webRoot
    }

    func start() {
        do {
            let listener = try NWListener(using: NWParameters.tcp)
            self.listener = listener
            listener.stateUpdateHandler = { [weak self] state in
                switch state {
                case .ready:
                    if let port = listener.port?.rawValue {
                        self?.onReady?(port)
                    }
                case .failed(let err):
                    self?.onError?(err)
                default:
                    break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                self?.handle(connection: connection)
            }
            listener.start(queue: queue)
        } catch {
            self.onError?(error)
        }
    }

    func stop() {
        listener?.cancel()
        listener = nil
    }

    private func handle(connection: NWConnection) {
        connection.stateUpdateHandler = { _ in }
        connection.start(queue: queue)
        receive(connection: connection)
    }

    private func receive(connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) { [weak self] data, _, _, _ in
            guard let self = self, let data = data, !data.isEmpty else {
                connection.cancel()
                return
            }
            // 解析请求行：GET /path HTTP/1.1
            if let requestLine = String(data: data, encoding: .utf8)?.split(separator: "\n").first {
                let parts = requestLine.split(separator: " ")
                let path = parts.count > 1 ? String(parts[1]) : "/"
                self.respond(connection: connection, path: path)
            } else {
                connection.cancel()
            }
        }
    }

    private func respond(connection: NWConnection, path: String) {
        // 默认首页
        var p = path
        if p == "/" { p = "/index.html" }
        // 去掉查询串
        if let q = p.firstIndex(of: "?") { p.removeSubrange(q...) }
        // 防目录穿越（../）
        var clean = p.components(separatedBy: "/").filter { $0 != ".." && $0 != "." }.joined(separator: "/")
        if clean.hasPrefix("/") { clean.removeFirst() }
        let url = webRoot.appendingPathComponent(clean)

        let fm = FileManager.default
        var body: Data
        var status: String
        var contentType: String
        if fm.fileExists(atPath: url.path) {
            do {
                body = try Data(contentsOf: url)
                contentType = Self.mime(for: url.pathExtension)
                status = "200 OK"
            } catch {
                body = Data("404".utf8)
                contentType = "text/plain"
                status = "404 Not Found"
            }
        } else {
            body = Data("404".utf8)
            contentType = "text/plain"
            status = "404 Not Found"
        }

        var header = "HTTP/1.1 \(status)\r\n"
        header += "Content-Type: \(contentType); charset=utf-8\r\n"
        header += "Content-Length: \(body.count)\r\n"
        header += "Connection: close\r\n\r\n"
        var response = Data(header.utf8)
        response.append(body)

        connection.send(content: response, completion: .contentProcessed({ _ in
            connection.cancel()
        }))
    }

    static func mime(for ext: String) -> String {
        switch ext {
        case "html", "htm":          return "text/html"
        case "js", "mjs":            return "application/javascript"
        case "css":                  return "text/css"
        case "json":                return "application/json"
        case "png":                 return "image/png"
        case "jpg", "jpeg":         return "image/jpeg"
        case "svg":                 return "image/svg+xml"
        case "ico":                 return "image/x-icon"
        case "wasm":                return "application/wasm"
        default:                    return "application/octet-stream"
        }
    }
}

struct WebViewContainer: UIViewRepresentable {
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

        // 启动内嵌服务器，就绪后用 http://127.0.0.1:端口 加载离线网页
        context.coordinator.start { [weak webView] port in
            guard let webView = webView else { return }
            let url: URL
            if port > 0 {
                url = URL(string: "http://127.0.0.1:\(port)/")!
            } else {
                // 兜底：若 App 包内没找到 web 资源，退回线上（极少发生）
                url = URL(string: "https://igvafoto.github.io/cozy-room/")!
            }
            webView.load(URLRequest(url: url))
        }

        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    final class Coordinator {
        private var server: MiniServer?

        func start(completion: @escaping (UInt16) -> Void) {
            guard let webRoot = Bundle.main.url(forResource: "web", withExtension: nil) else {
                completion(0)
                return
            }
            let server = MiniServer(webRoot: webRoot)
            server.onReady = { port in
                DispatchQueue.main.async { completion(port) }
            }
            server.onError = { _ in
                DispatchQueue.main.async { completion(0) }
            }
            server.start()
            self.server = server
        }
    }
}
