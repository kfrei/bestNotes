import UIKit
import WebKit
import Capacitor

// MARK: - AppDelegate (Multi-Scene: iPad Main + HDMI External Projector)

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
        if connectingSceneSession.role == .windowExternalDisplayNonInteractive ||
           connectingSceneSession.role == .windowExternalDisplay {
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

// MARK: - External HDMI / AirPlay Projector Manager (0ms local Swift relay)

final class ExternalDisplayManager {
    static let shared = ExternalDisplayManager()

    weak var mainController: ExplainBoardsBridgeViewController?
    weak var hdmiController: HdmiProjectorViewController?
    private var legacyExternalWindow: UIWindow?

    private var lastPayloadJson: String?
    private var lastViewportJson: String?
    private var screenObserversInstalled = false

    var isHdmiConnected: Bool {
        return hdmiController != nil
    }

    func startScreenFallbackObserverIfNeeded() {
        guard !screenObserversInstalled else { return }
        screenObserversInstalled = true
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleScreenDidConnect(_:)),
            name: UIScreen.didConnectNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleScreenDidDisconnect(_:)),
            name: UIScreen.didDisconnectNotification,
            object: nil
        )
        // Check if an HDMI display is already plugged in at launch
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
            self?.attachFallbackWindowIfNeeded()
        }
    }

    @objc private func handleScreenDidConnect(_ notification: Notification) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in
            self?.attachFallbackWindowIfNeeded()
        }
    }

    @objc private func handleScreenDidDisconnect(_ notification: Notification) {
        if let disconnected = notification.object as? UIScreen,
           legacyExternalWindow?.screen === disconnected {
            tearDownFallbackWindow()
        }
    }

    private func attachFallbackWindowIfNeeded() {
        // If ExternalDisplaySceneDelegate already owns the external screen, do nothing
        if hdmiController != nil { return }
        let screens = UIScreen.screens
        guard screens.count > 1, let extScreen = screens.first(where: { $0 !== UIScreen.main }) else {
            return
        }
        extScreen.overscanCompensation = .none
        let window = UIWindow(frame: extScreen.bounds)
        window.screen = extScreen
        let projectorVC = HdmiProjectorViewController()
        window.rootViewController = projectorVC
        window.backgroundColor = UIColor(red: 253/255, green: 251/255, blue: 247/255, alpha: 1.0)
        window.isHidden = false
        window.makeKeyAndVisible()
        self.legacyExternalWindow = window
        print("[ExplainBoards-HDMI] Attached fallback 16:9 external window: \(extScreen.bounds)")
    }

    private func tearDownFallbackWindow() {
        if let vc = legacyExternalWindow?.rootViewController as? HdmiProjectorViewController {
            unregisterHdmi(vc)
        }
        legacyExternalWindow?.isHidden = true
        legacyExternalWindow = nil
    }

    func registerMain(_ vc: ExplainBoardsBridgeViewController) {
        mainController = vc
        startScreenFallbackObserverIfNeeded()
        notifyMainOfHdmiStatus()
    }

    func registerHdmi(_ vc: HdmiProjectorViewController) {
        hdmiController = vc
        notifyMainOfHdmiStatus()
    }

    func unregisterHdmi(_ vc: HdmiProjectorViewController) {
        if hdmiController === vc {
            hdmiController = nil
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

    func forwardToHdmi(jsonString: String, isViewport: Bool = false) {
        if isViewport {
            lastViewportJson = jsonString
        } else {
            lastPayloadJson = jsonString
        }
        guard let hdmiWebView = hdmiController?.webView else { return }
        let js = "window.__explainboardsReceiveNativeHdmi && window.__explainboardsReceiveNativeHdmi(\(jsonString));"
        DispatchQueue.main.async {
            hdmiWebView.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    func replayLatestToHdmi() {
        guard let hdmiWebView = hdmiController?.webView else { return }
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if let payload = self.lastPayloadJson {
                let js = "window.__explainboardsReceiveNativeHdmi && window.__explainboardsReceiveNativeHdmi(\(payload));"
                hdmiWebView.evaluateJavaScript(js, completionHandler: nil)
            }
            if let viewport = self.lastViewportJson {
                let js = "window.__explainboardsReceiveNativeHdmi && window.__explainboardsReceiveNativeHdmi(\(viewport));"
                hdmiWebView.evaluateJavaScript(js, completionHandler: nil)
            }
        }
        // Also ask the main iPad WebView to push fresh state now that HDMI is ready
        DispatchQueue.main.async { [weak self] in
            let js = "window.dispatchEvent(new CustomEvent('explainboards:hdmi-ready'));"
            self?.mainController?.webView?.evaluateJavaScript(js, completionHandler: nil)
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
        window.makeKeyAndVisible()
        self.window = window
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        guard let url = URLContexts.first?.url else { return }
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }
}

// MARK: - External Display Scene Delegate (HDMI / USB-C / AirPlay Clean Canvas Only)

@objc(ExternalDisplaySceneDelegate)
class ExternalDisplaySceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        windowScene.screen.overscanCompensation = .none
        let window = UIWindow(windowScene: windowScene)
        let projectorVC = HdmiProjectorViewController()
        window.rootViewController = projectorVC
        window.backgroundColor = UIColor(red: 253/255, green: 251/255, blue: 247/255, alpha: 1.0)
        self.window = window
        window.makeKeyAndVisible()
        print("[ExplainBoards-HDMI] ExternalDisplaySceneDelegate connected! bounds=\(windowScene.coordinateSpace.bounds)")
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        if let projectorVC = window?.rootViewController as? HdmiProjectorViewController {
            ExternalDisplayManager.shared.unregisterHdmi(projectorVC)
        }
        window = nil
    }
}

// MARK: - Main iPad Bridge ViewController (Apple Pencil 2 / Pro + Haptics + Google OAuth Popup + HDMI Sender)

class ExplainBoardsBridgeViewController: CAPBridgeViewController, UIPencilInteractionDelegate, WKScriptMessageHandler, WKUIDelegate {

    private let lightHaptic = UIImpactFeedbackGenerator(style: .light)
    private let mediumHaptic = UIImpactFeedbackGenerator(style: .medium)
    private let selectionHaptic = UISelectionFeedbackGenerator()
    private var messageHandlerRegistered = false
    private var pencilInteractionInstalled = false
    private weak var oauthPopupController: UIViewController?
    private weak var oauthPopupWebView: WKWebView?

    private static let safariIpadUserAgent =
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"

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
        ExternalDisplayManager.shared.notifyMainOfHdmiStatus()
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

        // Disable system iPadOS Scribble on the WebView so Apple Pencil draws smoothly at 120Hz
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

    // MARK: - WKUIDelegate (Support Firebase Google Sign-In & Google Drive OAuth Popups)

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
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

    // MARK: - Apple Pencil Pro Squeeze -> Toggle Color & Tool Palette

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

    // MARK: - JS -> Native Bridge (HDMI Relay + Haptics)

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "explainboardsNative",
              let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }

        switch type {
        case "hdmi-sync":
            if let json = body["json"] as? String {
                ExternalDisplayManager.shared.forwardToHdmi(jsonString: json, isViewport: false)
            }
        case "hdmi-viewport":
            if let json = body["json"] as? String {
                ExternalDisplayManager.shared.forwardToHdmi(jsonString: json, isViewport: true)
            }
        case "hdmi-query":
            ExternalDisplayManager.shared.notifyMainOfHdmiStatus()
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
}

// MARK: - HDMI External Display ViewController (Lightweight Full-Screen 16:9 Clean Canvas Only)

class HdmiProjectorViewController: UIViewController, WKScriptMessageHandler {

    private(set) var webView: WKWebView?
    private var readyHandlerRegistered = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 253/255, green: 251/255, blue: 247/255, alpha: 1.0)

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.defaultWebpagePreferences.preferredContentMode = .desktop
        config.userContentController.add(self, name: "explainboardsHdmiReceiver")
        readyHandlerRegistered = true

        let wv = WKWebView(frame: view.bounds, configuration: config)
        wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        wv.isOpaque = true
        wv.backgroundColor = UIColor(red: 253/255, green: 251/255, blue: 247/255, alpha: 1.0)
        wv.scrollView.bounces = false
        wv.scrollView.isScrollEnabled = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.isUserInteractionEnabled = false
        wv.customUserAgent =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"

        view.addSubview(wv)
        self.webView = wv

        ExternalDisplayManager.shared.registerHdmi(self)

        if let hdmiUrl = URL(string: "https://explainboards.web.app/?hdmi=1&nativeHdmi=1") {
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
            ExternalDisplayManager.shared.replayLatestToHdmi()
        }
    }
}
