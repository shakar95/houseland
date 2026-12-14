import UIKit
import WebKit
import Capacitor
import AuthenticationServices
import CryptoKit
import Security

private func resolveDeviceLocale() -> (language: String, isRtl: Bool) {
    let preferred = Locale.preferredLanguages.first ?? Locale.current.identifier
    let parts = preferred.lowercased().split { $0 == "-" || $0 == "_" }.map(String.init)
    let lang = parts.first ?? "en"

    let rtlLangs: Set<String> = ["ar", "ckb", "fa", "he", "iw", "ur", "ps", "sd", "ug", "yi", "dv", "syr", "arc"]
    let rtlScripts: Set<String> = ["arab", "hebr", "syrc", "thaa", "nkoo", "adlm"]

    var isRtl = false
    if let script = parts.first(where: { $0.count == 4 && $0.allSatisfy({ $0.isLetter }) }) {
        isRtl = rtlScripts.contains(script)
    } else if rtlLangs.contains(lang) {
        isRtl = true
    } else if lang == "ku" {
        let region = parts.first(where: { $0.count == 2 && $0.allSatisfy({ $0.isLetter }) })
        isRtl = region != "tr"
    } else if Locale.characterDirection(forLanguage: lang) == .rightToLeft {
        isRtl = true
    }

    return (preferred, isRtl)
}

@objc(NativeAppleAuthPlugin)
public class NativeAppleAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "NativeAppleAuthPlugin"
    public let jsName = "NativeAppleAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startWebAuth", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getDeviceLocale", returnType: CAPPluginReturnPromise),
    ]

    private var pendingCall: CAPPluginCall?
    private var currentRawNonce: String?
    private var activeController: ASAuthorizationController?
    private var activeWebAuthSession: ASWebAuthenticationSession?

    private func randomNonceString(length: Int = 32) -> String {
        let charset = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        var remainingLength = length

        while remainingLength > 0 {
            let randoms: [UInt8] = (0 ..< 16).map { _ in
                var random: UInt8 = 0
                let status = SecRandomCopyBytes(kSecRandomDefault, 1, &random)
                if status != errSecSuccess {
                    return UInt8.random(in: 0...255)
                }
                return random
            }

            for random in randoms {
                if remainingLength == 0 {
                    break
                }
                if random < charset.count {
                    result.append(charset[Int(random)])
                    remainingLength -= 1
                }
            }
        }

        return result
    }

    private func sha256(_ input: String) -> String {
        let inputData = Data(input.utf8)
        let hashedData = SHA256.hash(data: inputData)
        return hashedData.compactMap { String(format: "%02x", $0) }.joined()
    }

    @objc public func getDeviceLocale(_ call: CAPPluginCall) {
        let info = resolveDeviceLocale()
        call.resolve([
            "language": info.language,
            "isRtl": info.isRtl,
        ])
    }

    @objc public func signIn(_ call: CAPPluginCall) {
        let rawNonce = randomNonceString()
        let hashedNonce = sha256(rawNonce)

        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                call.reject("Plugin deallocated", "APPLE_AUTH_ERROR")
                return
            }

            if let staleCall = self.pendingCall {
                staleCall.reject("Sign in superseded by a new request", "SUPERSEDED")
                self.pendingCall = nil
            }

            self.pendingCall = call
            self.currentRawNonce = rawNonce

            let provider = ASAuthorizationAppleIDProvider()
            let request = provider.createRequest()
            request.requestedScopes = [.fullName, .email]
            request.nonce = hashedNonce

            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            self.activeController = controller
            controller.performRequests()
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        if let win = self.bridge?.viewController?.view.window {
            return win
        }
        if let scene = UIApplication.shared.connectedScenes
            .first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene,
           let win = scene.windows.first(where: { $0.isKeyWindow }) ?? scene.windows.first {
            return win
        }
        return UIWindow()
    }

    @objc public func startWebAuth(_ call: CAPPluginCall) {
        guard let urlStr = call.getString("url"), let url = URL(string: urlStr) else {
            call.reject("Invalid auth URL", "INVALID_URL")
            return
        }
        let callbackScheme = call.getString("callbackScheme") ?? "com.houseland.app"

        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                call.reject("Plugin deallocated", "WEB_AUTH_ERROR")
                return
            }

            self.activeWebAuthSession?.cancel()
            self.activeWebAuthSession = nil

            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: callbackScheme) { [weak self] callbackURL, error in
                DispatchQueue.main.async {
                    self?.activeWebAuthSession = nil
                    if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                        call.reject("Sign in canceled", "CANCELED", error)
                        return
                    }
                    if let error = error {
                        call.reject(error.localizedDescription, "WEB_AUTH_ERROR", error)
                        return
                    }
                    guard let callbackURL = callbackURL else {
                        call.reject("No callback URL returned", "WEB_AUTH_ERROR")
                        return
                    }
                    call.resolve(["url": callbackURL.absoluteString])
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.activeWebAuthSession = session
            if !session.start() {
                self.activeWebAuthSession = nil
                call.reject("Failed to start authentication session", "WEB_AUTH_ERROR")
            }
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        if let win = self.bridge?.viewController?.view.window {
            return win
        }
        if let scene = UIApplication.shared.connectedScenes
            .first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene,
           let win = scene.windows.first(where: { $0.isKeyWindow }) ?? scene.windows.first {
            return win
        }
        return UIWindow()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let call = self.pendingCall else { return }
            let rawNonce = self.currentRawNonce
            defer {
                self.pendingCall = nil
                self.currentRawNonce = nil
                self.activeController = nil
            }

            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8),
                  !idToken.isEmpty,
                  let nonce = rawNonce else {
                call.reject("Unable to fetch Apple identity token", "APPLE_AUTH_ERROR")
                return
            }

            var result: [String: Any] = [
                "idToken": idToken,
                "nonce": nonce,
            ]
            if let email = credential.email, !email.isEmpty {
                result["email"] = email
            }
            if let givenName = credential.fullName?.givenName, !givenName.isEmpty {
                result["givenName"] = givenName
            }
            if let familyName = credential.fullName?.familyName, !familyName.isEmpty {
                result["familyName"] = familyName
            }
            call.resolve(result)
        }
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let call = self.pendingCall else { return }
            defer {
                self.pendingCall = nil
                self.currentRawNonce = nil
                self.activeController = nil
            }

            if let authError = error as? ASAuthorizationError, authError.code == .canceled {
                call.reject("Sign in canceled", "CANCELED", error)
            } else {
                let nsErr = error as NSError
                call.reject("Apple Sign-In error (\(nsErr.domain) \(nsErr.code)): \(error.localizedDescription)", "APPLE_AUTH_ERROR", error)
            }
        }
    }
}

@objc(HouselandBridgeViewController)
class HouselandBridgeViewController: CAPBridgeViewController {
    override open func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let config = super.webViewConfiguration(for: instanceConfiguration)
        let info = resolveDeviceLocale()
        if let jsonData = try? JSONSerialization.data(withJSONObject: ["language": info.language, "isRtl": info.isRtl]),
           let jsonStr = String(data: jsonData, encoding: .utf8) {
            let script = WKUserScript(
                source: "window.__HOUSELAND_DEVICE_LOCALE__ = \(jsonStr);",
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            )
            config.userContentController.addUserScript(script)
        }
        return config
    }

    override open func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(NativeAppleAuthPlugin())
        webView?.allowsBackForwardNavigationGestures = false
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = HouselandBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
