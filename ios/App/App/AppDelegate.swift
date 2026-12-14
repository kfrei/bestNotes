import UIKit
import WebKit
import Capacitor

// MARK: - AppDelegate (Multi-Scene: iPad Main + GoodNotes-style 16:9 External HDMI Display)

@main
class AppDelegate: UIResponder, UIApplicationDelegate {

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        return true
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        if connectingSceneSession.role == .windowExternalDisplayNonInteractive {
            print("🟢 [ExplainBoards-HDMI] Configuring ExternalDisplaySceneDelegate for 16:9 monitor")
            let config = UISceneConfiguration(
                name: "External HDMI Projector",
                sessionRole: connectingSceneSession.role
            )
            config.delegateClass = ExternalDisplaySceneDelegate.self
            return config
        }
        let config = UISceneConfiguration(
            name: "Default Configuration",
            sessionRole: connectingSceneSession.role
        )
        config.delegateClass = MainSceneDelegate.self
        return config
    }

    func application(
        _ app: UIApplication,
        open url: URL,
        options: [UIApplication.OpenURLOptionsKey: Any] = [:]
    ) -> Bool {
        if url.isFileURL {
            ExternalFileImportManager.shared.handleIncomingFile(url)
            return true
        }
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(
        _ application: UIApplication,
        continue userActivity: NSUserActivity,
        restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
    ) -> Bool {
        return ApplicationDelegateProxy.shared.application(
            application,
            continue: userActivity,
            restorationHandler: restorationHandler
        )
    }
}

// MARK: - External HDMI / AirPlay Projector Manager (0ms local Swift 60fps packet relay)

final class ExternalDisplayManager {
    static let shared = ExternalDisplayManager()

    weak var mainController: ExplainBoardsBridgeViewController?
    weak var hdmiController: HdmiProjectorViewController?

    private var cachedPagesJson: String?
    private var cachedSimJson: String?
    private var cachedVpJson: String?
    private var isReceiverDomReady = false

    var isHdmiConnected: Bool {
        return hdmiController != nil
    }

    func registerMain(_ vc: ExplainBoardsBridgeViewController) {
        mainController = vc
        notifyMainOfHdmiStatus()
    }

    func registerHdmi(_ vc: HdmiProjectorViewController) {
        hdmiController = vc
        isReceiverDomReady = false
        notifyMainOfHdmiStatus()
    }

    func unregisterHdmi(_ vc: HdmiProjectorViewController) {
        if hdmiController === vc {
            hdmiController = nil
            isReceiverDomReady = false
            notifyMainOfHdmiStatus()
        }
    }

    func notifyMainOfHdmiStatus() {
        let connected = isHdmiConnected
        let size = hdmiController?.view.bounds.size ?? .zero
        let js = """
        window.dispatchEvent(new CustomEvent('explainboards:hdmi-status', {
          detail: { connected: \(connected ? "true" : "false"), width: \(Int(size.width)), height: \(Int(size.height)) }
        }));
        """
        DispatchQueue.main.async { [weak self] in
            self?.mainController?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    func forwardPacketToHdmi(kind: String, jsonString: String) {
        switch kind {
        case "pages":
            cachedPagesJson = jsonString
        case "sim":
            cachedSimJson = jsonString
        case "vp":
            cachedVpJson = jsonString
        default:
            break
        }
        guard isReceiverDomReady, let hdmiWebView = hdmiController?.webView else { return }
        let js = "window.__explainboardsReceiveNativeHdmi && window.__explainboardsReceiveNativeHdmi(\(jsonString));"
        DispatchQueue.main.async {
            hdmiWebView.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    func markReceiverReadyAndReplay() {
        isReceiverDomReady = true
        guard let hdmiWebView = hdmiController?.webView else { return }
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if let pages = self.cachedPagesJson {
                hdmiWebView.evaluateJavaScript(
                    "window.__explainboardsReceiveNativeHdmi && window.__explainboardsReceiveNativeHdmi(\(pages));",
                    completionHandler: nil
                )
            }
            if let vp = self.cachedVpJson {
                hdmiWebView.evaluateJavaScript(
                    "window.__explainboardsReceiveNativeHdmi && window.__explainboardsReceiveNativeHdmi(\(vp));",
                    completionHandler: nil
                )
            }
            if let sim = self.cachedSimJson {
                hdmiWebView.evaluateJavaScript(
                    "window.__explainboardsReceiveNativeHdmi && window.__explainboardsReceiveNativeHdmi(\(sim));",
                    completionHandler: nil
                )
            }
            // Also ask main iPad WebView to push fresh pages + viewport immediately
            self.mainController?.webView?.evaluateJavaScript(
                "window.dispatchEvent(new CustomEvent('explainboards:hdmi-ready'));",
                completionHandler: nil
            )
        }
    }
}

// MARK: - External PDF / Image Open-In Manager (iPadOS Share Sheet & Files App)

final class ExternalFileImportManager {
    static let shared = ExternalFileImportManager()

    private struct PendingFile {
        let name: String
        let mimeType: String
        let base64: String
    }

    private var pendingFile: PendingFile?
    private var isJsReady = false

    func handleIncomingFile(_ url: URL) {
        guard url.isFileURL else { return }
        // CRITICAL on iPadOS: acquire security-scoped access & copy/read synchronously
        // BEFORE scene(_:openURLContexts:) returns, otherwise iOS revokes sandbox access!
        let needsStop = url.startAccessingSecurityScopedResource()
        var coordinatedData: Data?
        var coordError: NSError?
        let coordinator = NSFileCoordinator()
        coordinator.coordinate(readingItemAt: url, options: .withoutChanges, error: &coordError) { readUrl in
            coordinatedData = try? Data(contentsOf: readUrl)
        }
        if coordinatedData == nil {
            coordinatedData = try? Data(contentsOf: url)
        }
        if needsStop {
            url.stopAccessingSecurityScopedResource()
        }

        guard let data = coordinatedData, !data.isEmpty else {
            print("⚠️ [ExplainBoards-OpenIn] Failed to read incoming file: \(url.lastPathComponent) err=\(String(describing: coordError))")
            return
        }

        let fileName = url.lastPathComponent.isEmpty ? "Imported.pdf" : url.lastPathComponent
        let ext = url.pathExtension.lowercased()
        let mimeType: String
        switch ext {
        case "pdf": mimeType = "application/pdf"
        case "png": mimeType = "image/png"
        case "jpg", "jpeg": mimeType = "image/jpeg"
        case "webp": mimeType = "image/webp"
        case "heic": mimeType = "image/heic"
        default: mimeType = "application/octet-stream"
        }

        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let b64 = data.base64EncodedString()
            let payload = PendingFile(name: fileName, mimeType: mimeType, base64: b64)
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.pendingFile = payload
                print("📄 [ExplainBoards-OpenIn] Ready to deliver '\(fileName)' (\(data.count) bytes, jsReady=\(self.isJsReady))")
                self.flushPendingToWebView()
            }
        }
    }

    func markJsReadyAndFlush() {
        isJsReady = true
        flushPendingToWebView()
    }

    func flushPendingToWebView() {
        guard let file = pendingFile,
              let webView = ExternalDisplayManager.shared.mainController?.webView else { return }

        let dict: [String: String] = [
            "name": file.name,
            "mimeType": file.mimeType,
            "base64": file.base64,
        ]
        guard let jsonData = try? JSONSerialization.data(withJSONObject: dict),
              let jsonStr = String(data: jsonData, encoding: .utf8) else { return }

        let js = """
        (function() {
          if (typeof window.__ebReceiveExternalFile === 'function') {
            window.__ebReceiveExternalFile(\(jsonStr));
            return true;
          }
          return false;
        })();
        """
        DispatchQueue.main.async { [weak self] in
            webView.evaluateJavaScript(js) { result, error in
                if let delivered = result as? Bool, delivered == true {
                    print("✅ [ExplainBoards-OpenIn] Delivered '\(file.name)' to JS!")
                    self?.pendingFile = nil
                } else {
                    print("⏳ [ExplainBoards-OpenIn] JS receiver not ready yet (err=\(String(describing: error))), keeping pending...")
                }
            }
        }
    }
}

// MARK: - Main Scene Delegate (iPad 13" Air / Pro Fullscreen)

@objc(MainSceneDelegate)
class MainSceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        let rootVC = ExplainBoardsBridgeViewController()
        window.rootViewController = rootVC
        window.backgroundColor = UIColor(red: 253/255, green: 251/255, blue: 247/255, alpha: 1.0)
        self.window = window
        window.makeKeyAndVisible()

        if let url = connectionOptions.urlContexts.first?.url, url.isFileURL {
            ExternalFileImportManager.shared.handleIncomingFile(url)
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        guard let url = URLContexts.first?.url else { return }
        if url.isFileURL {
            ExternalFileImportManager.shared.handleIncomingFile(url)
            return
        }
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }
}

// MARK: - External Display Scene Delegate (16:9 HDMI / AirPlay — Clean Page Only, No Menus)

@objc(ExternalDisplaySceneDelegate)
class ExternalDisplaySceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        print("🟢 [ExplainBoards-HDMI] ExternalDisplaySceneDelegate.willConnectTo role=\(session.role.rawValue)")
        guard let windowScene = scene as? UIWindowScene else { return }
        windowScene.screen.overscanCompensation = .none
        let externalWindow = UIWindow(windowScene: windowScene)
        externalWindow.frame = windowScene.coordinateSpace.bounds
        let projectorVC = HdmiProjectorViewController()
        externalWindow.rootViewController = projectorVC
        externalWindow.backgroundColor = UIColor(red: 241/255, green: 243/255, blue: 246/255, alpha: 1.0)
        self.window = externalWindow
        externalWindow.makeKeyAndVisible()
        print("🟢 [ExplainBoards-HDMI] 16:9 External window active! bounds=\(windowScene.coordinateSpace.bounds)")
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        if let projectorVC = window?.rootViewController as? HdmiProjectorViewController {
            ExternalDisplayManager.shared.unregisterHdmi(projectorVC)
        }
        window?.windowScene = nil
        window = nil
        print("⚪ [ExplainBoards-HDMI] External display disconnected")
    }
}

// MARK: - Main iPad Bridge ViewController (Apple Pencil 2 / Pro + Haptics + Google OAuth Popup + HDMI Sender)

class ExplainBoardsBridgeViewController: CAPBridgeViewController, UIPencilInteractionDelegate, WKScriptMessageHandler, WKUIDelegate {

    private let lightHaptic = UIImpactFeedbackGenerator(style: .light)
    private let mediumHaptic = UIImpactFeedbackGenerator(style: .medium)
    private let selectionHaptic = UISelectionFeedbackGenerator()
    private var messageHandlerRegistered = false
    private var pencilInteractionInstalled = false
    private var externalDisplayAccessoryRegistration: AnyObject?
    private weak var oauthPopupController: UIViewController?
    private weak var oauthPopupWebView: WKWebView?

    static let safariIpadUserAgent =
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"

    // Status bar (time, date, Wi-Fi, Focus, battery) is shown in white over the navy bar:
    // Capacitor reads UIStatusBarHidden=false + UIStatusBarStyleLightContent from Info.plist.

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 253/255, green: 251/255, blue: 247/255, alpha: 1.0)

        lightHaptic.prepare()
        mediumHaptic.prepare()
        selectionHaptic.prepare()

        configureWebViewForIpad()
        ExternalDisplayManager.shared.registerMain(self)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        configureWebViewForIpad()
        registerExternalDisplayAccessoryIfNeeded()
        ExternalDisplayManager.shared.notifyMainOfHdmiStatus()
    }

    /// iPadOS 27+: External displays are no longer handed to apps automatically via Info.plist.
    /// Apps must register a `UISceneAccessory.externalNonInteractive` (like GoodNotes) so the system
    /// presents our dedicated 16:9 clean-page scene instead of mirroring the whole iPad UI.
    private func registerExternalDisplayAccessoryIfNeeded() {
        guard externalDisplayAccessoryRegistration == nil else { return }
        if #available(iOS 27.0, *) {
            let config = UISceneConfiguration(
                name: "External HDMI Projector",
                sessionRole: .windowExternalDisplayNonInteractive
            )
            config.delegateClass = ExternalDisplaySceneDelegate.self
            let accessory = UISceneAccessory.externalNonInteractive(sceneConfiguration: config)
            let registration = registerSceneAccessory(accessory)
            registration.isEnabled = true
            externalDisplayAccessoryRegistration = registration
            print("🟢 [ExplainBoards-HDMI] Registered iPadOS 27 external display scene accessory (available=\(registration.isAvailable))")
        }
    }

    /// Editor open -> dedicated clean 16:9 page scene. Library/folders -> system mirrors the iPad.
    private func setExternalDisplayAccessoryEnabled(_ enabled: Bool) {
        if #available(iOS 27.0, *) {
            registerExternalDisplayAccessoryIfNeeded()
            guard let registration = externalDisplayAccessoryRegistration as? UISceneAccessoryRegistration else { return }
            if registration.isEnabled != enabled {
                registration.isEnabled = enabled
                print("🟢 [ExplainBoards-HDMI] External clean page \(enabled ? "ENABLED (editor)" : "DISABLED -> mirroring library")")
            }
        }
    }

    deinit {
        if messageHandlerRegistered {
            webView?.configuration.userContentController.removeScriptMessageHandler(forName: "explainboardsNative")
        }
    }

    private func configureWebViewForIpad() {
        guard let wv = webView else { return }
        wv.isOpaque = true
        wv.backgroundColor = UIColor(red: 253/255, green: 251/255, blue: 247/255, alpha: 1.0)
        wv.allowsBackForwardNavigationGestures = false
        wv.scrollView.bounces = false
        wv.scrollView.isScrollEnabled = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.scrollView.pinchGestureRecognizer?.isEnabled = false
        wv.customUserAgent = Self.safariIpadUserAgent
        wv.uiDelegate = self

        // iPadOS 26+: remove the frosted white "scroll edge effect" blur under the status bar,
        // so the status bar sits cleanly on our navy top bar (like GoodNotes).
        if #available(iOS 26.0, *) {
            wv.scrollView.topEdgeEffect.isHidden = true
            wv.scrollView.leftEdgeEffect.isHidden = true
            wv.scrollView.rightEdgeEffect.isHidden = true
            wv.scrollView.bottomEdgeEffect.isHidden = true
        }
        let navy = UIColor(red: 27/255, green: 42/255, blue: 74/255, alpha: 1.0)
        view.backgroundColor = navy
        wv.underPageBackgroundColor = navy

        disableScribbleRecursively(in: wv)

        if !pencilInteractionInstalled {
            let pencilInteraction = UIPencilInteraction()
            pencilInteraction.delegate = self
            pencilInteraction.isEnabled = true
            wv.addInteraction(pencilInteraction)
            pencilInteractionInstalled = true
        }

        if !messageHandlerRegistered {
            wv.configuration.userContentController.add(self, name: "explainboardsNative")
            messageHandlerRegistered = true
        }
    }

    private func disableScribbleRecursively(in rootView: UIView) {
        for interaction in rootView.interactions {
            if interaction is UIScribbleInteraction {
                rootView.removeInteraction(interaction)
            }
        }
        for subview in rootView.subviews {
            disableScribbleRecursively(in: subview)
        }
    }

    // MARK: - WKUIDelegate (Google Sign-In & Google Drive OAuth Popups)

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        // Route non-OAuth external links to Safari cleanly while keeping Google Sign-In / Drive OAuth in-app
        if let targetUrl = navigationAction.request.url,
           let host = targetUrl.host?.lowercased(),
           !host.isEmpty {
            let isAllowedInAppPopup =
                host == "explainboards.web.app" ||
                host.hasSuffix(".firebaseapp.com") ||
                host.hasSuffix(".google.com") ||
                host == "google.com" ||
                host.hasSuffix(".apple.com")
            if !isAllowedInAppPopup {
                UIApplication.shared.open(targetUrl, options: [:], completionHandler: nil)
                return nil
            }
        }

        let popupWebView = WKWebView(frame: .zero, configuration: configuration)
        popupWebView.customUserAgent = Self.safariIpadUserAgent
        popupWebView.uiDelegate = self
        popupWebView.autoresizingMask = [.flexibleWidth, .flexibleHeight]

        let popupVC = UIViewController()
        popupVC.view.backgroundColor = .systemBackground
        popupWebView.frame = popupVC.view.bounds
        popupVC.view.addSubview(popupWebView)
        popupVC.navigationItem.title = "Σύνδεση Google"
        popupVC.navigationItem.leftBarButtonItem = UIBarButtonItem(
            title: "Κλείσιμο",
            style: .plain,
            target: self,
            action: #selector(dismissOAuthPopup)
        )

        let nav = UINavigationController(rootViewController: popupVC)
        nav.modalPresentationStyle = .formSheet
        oauthPopupController = nav
        oauthPopupWebView = popupWebView
        present(nav, animated: true, completion: nil)
        return popupWebView
    }

    func webViewDidClose(_ webView: WKWebView) {
        if webView === oauthPopupWebView {
            dismissOAuthPopup()
        }
    }

    @objc private func dismissOAuthPopup() {
        oauthPopupController?.dismiss(animated: true, completion: nil)
        oauthPopupController = nil
        oauthPopupWebView = nil
    }

    // MARK: - Apple Pencil 2 & Pencil Pro Double-Tap -> Toggle Eraser

    private func dispatchPencilDoubleTap() {
        lightHaptic.impactOccurred()
        let js = "window.dispatchEvent(new CustomEvent('explainboards:pencil-double-tap'));"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
        dispatchPencilDoubleTap()
    }

    @available(iOS 17.5, *)
    func pencilInteraction(_ interaction: UIPencilInteraction, didReceiveTap tap: UIPencilInteraction.Tap) {
        dispatchPencilDoubleTap()
    }

    // MARK: - Apple Pencil Pro Squeeze -> Toggle Curved Beige Palette

    @available(iOS 17.5, *)
    func pencilInteraction(_ interaction: UIPencilInteraction, didReceiveSqueeze squeeze: UIPencilInteraction.Squeeze) {
        guard squeeze.phase == .ended else { return }
        mediumHaptic.impactOccurred()

        var xJs = "null"
        var yJs = "null"
        if let hoverPose = squeeze.hoverPose {
            let loc = hoverPose.location
            xJs = String(format: "%.1f", loc.x)
            yJs = String(format: "%.1f", loc.y)
        }

        let js = """
        window.dispatchEvent(new CustomEvent('explainboards:pencil-squeeze', {
          detail: { x: \(xJs), y: \(yJs) }
        }));
        """
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    // MARK: - JS -> Native Bridge (60fps HDMI Packet Relay + Haptics)

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "explainboardsNative",
              let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }

        switch type {
        case "hdmi-packet":
            let kind = body["kind"] as? String ?? ""
            if let json = body["json"] as? String {
                ExternalDisplayManager.shared.forwardPacketToHdmi(kind: kind, jsonString: json)
            }
        case "hdmi-sync":
            if let json = body["json"] as? String {
                ExternalDisplayManager.shared.forwardPacketToHdmi(kind: "sync", jsonString: json)
            }
        case "hdmi-query":
            ExternalDisplayManager.shared.notifyMainOfHdmiStatus()
        case "hdmi-accessory":
            let enabled = body["enabled"] as? Bool ?? true
            setExternalDisplayAccessoryEnabled(enabled)
        case "read-pasteboard":
            handleReadNativePasteboard()
        case "external-file-ready":
            ExternalFileImportManager.shared.markJsReadyAndFlush()
        case "haptic":
            let style = body["style"] as? String ?? "light"
            switch style {
            case "medium":
                mediumHaptic.impactOccurred()
            case "selection":
                selectionHaptic.selectionChanged()
            default:
                lightHaptic.impactOccurred()
            }
        default:
            break
        }
    }

    // MARK: - Native UIPasteboard & Hardware Keyboard Cmd+Z / Cmd+Shift+Z

    override var keyCommands: [UIKeyCommand]? {
        let undoCmd = UIKeyCommand(
            input: "z",
            modifierFlags: .command,
            action: #selector(handleNativeUndoShortcut)
        )
        let redoCmd = UIKeyCommand(
            input: "z",
            modifierFlags: [.command, .shift],
            action: #selector(handleNativeRedoShortcut)
        )
        if #available(iOS 15.0, *) {
            undoCmd.wantsPriorityOverSystemBehavior = true
            redoCmd.wantsPriorityOverSystemBehavior = true
        }
        return [undoCmd, redoCmd]
    }

    @objc private func handleNativeUndoShortcut() {
        let js = "window.dispatchEvent(new CustomEvent('explainboards:native-undo'));"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    @objc private func handleNativeRedoShortcut() {
        let js = "window.dispatchEvent(new CustomEvent('explainboards:native-redo'));"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    private func handleReadNativePasteboard() {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let pb = UIPasteboard.general
            var payload: [String: Any] = ["kind": "empty"]

            // 1. Try UIPasteboard.general.image directly (covers PNG, JPEG, HEIC, Universal Clipboard from Mac, Chrome/Safari Copy Image)
            var resolvedImage: UIImage? = pb.image
            if resolvedImage == nil {
                let rawTypes = ["public.png", "public.jpeg", "org.webmproject.webp", "com.compuserve.gif", "public.tiff"]
                for uti in rawTypes {
                    if let data = pb.data(forPasteboardType: uti), let img = UIImage(data: data) {
                        resolvedImage = img
                        break
                    }
                }
            }

            if let rawImg = resolvedImage {
                // Keep pasted images crisp while capping giant Retina screenshots so WKWebView JS bridge stays fast
                let maxDim: CGFloat = 2200
                let w = rawImg.size.width * rawImg.scale
                let h = rawImg.size.height * rawImg.scale
                let finalImg: UIImage
                if max(w, h) > maxDim && max(w, h) > 0 {
                    let ratio = maxDim / max(w, h)
                    let targetSize = CGSize(width: floor(w * ratio), height: floor(h * ratio))
                    let format = UIGraphicsImageRendererFormat()
                    format.scale = 1.0
                    let renderer = UIGraphicsImageRenderer(size: targetSize, format: format)
                    finalImg = renderer.image { _ in
                        rawImg.draw(in: CGRect(origin: .zero, size: targetSize))
                    }
                } else {
                    finalImg = rawImg
                }

                if let png = finalImg.pngData(), png.count <= 4_500_000 {
                    payload = [
                        "kind": "image",
                        "dataUrl": "data:image/png;base64,\(png.base64EncodedString())"
                    ]
                } else if let jpg = finalImg.jpegData(compressionQuality: 0.90) {
                    payload = [
                        "kind": "image",
                        "dataUrl": "data:image/jpeg;base64,\(jpg.base64EncodedString())"
                    ]
                }
            } else if let url = pb.url {
                payload = [
                    "kind": "text",
                    "text": url.absoluteString
                ]
            } else if let str = pb.string, !str.isEmpty {
                payload = [
                    "kind": "text",
                    "text": str
                ]
            }

            guard let jsonData = try? JSONSerialization.data(withJSONObject: payload, options: []),
                  let jsonStr = String(data: jsonData, encoding: .utf8) else {
                return
            }
            let js = "window.dispatchEvent(new CustomEvent('explainboards:native-paste', { detail: \(jsonStr) }));"
            DispatchQueue.main.async {
                self?.webView?.evaluateJavaScript(js, completionHandler: nil)
            }
        }
    }
}

// MARK: - HDMI External Display ViewController (Full-Screen 16:9 Clean Page Only)

class HdmiProjectorViewController: UIViewController, WKScriptMessageHandler {

    private(set) var webView: WKWebView?
    private var readyHandlerRegistered = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 241/255, green: 243/255, blue: 246/255, alpha: 1.0)

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.defaultWebpagePreferences.preferredContentMode = .desktop
        if #available(iOS 14.0, *) {
            config.limitsNavigationsToAppBoundDomains = true
        }
        config.userContentController.add(self, name: "explainboardsHdmiReceiver")
        readyHandlerRegistered = true

        let wv = WKWebView(frame: view.bounds, configuration: config)
        wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        wv.isOpaque = true
        wv.backgroundColor = UIColor(red: 241/255, green: 243/255, blue: 246/255, alpha: 1.0)
        wv.scrollView.bounces = false
        wv.scrollView.isScrollEnabled = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.isUserInteractionEnabled = false
        wv.customUserAgent = ExplainBoardsBridgeViewController.safariIpadUserAgent

        view.addSubview(wv)
        self.webView = wv

        ExternalDisplayManager.shared.registerHdmi(self)

        if let hdmiUrl = URL(string: "https://explainboards.web.app/?tv=1&hdmi=1&nativeHdmi=1") {
            wv.load(URLRequest(url: hdmiUrl))
        }
    }

    deinit {
        if readyHandlerRegistered {
            webView?.configuration.userContentController.removeScriptMessageHandler(forName: "explainboardsHdmiReceiver")
        }
        ExternalDisplayManager.shared.unregisterHdmi(self)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "explainboardsHdmiReceiver",
              let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }

        if type == "hdmi-receiver-ready" {
            ExternalDisplayManager.shared.markReceiverReadyAndReplay()
        }
    }
}
