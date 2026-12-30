import AuthenticationServices
import Capacitor
import StoreKit
import UIKit

/// The web view of the app, together with the two things of Apple's that no package brings.
class ShellController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppleAccountPlugin())
        bridge?.registerPluginInstance(RatingPlugin())
    }
}

/// Apple's own sheet to sign in. The page sends a hashed nonce and gets Apple's token back, which Supabase then checks (src/lib/apple.ts).
@objc(AppleAccountPlugin)
class AppleAccountPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    let identifier = "AppleAccountPlugin"
    let jsName = "AppleAccount"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "choose", returnType: CAPPluginReturnPromise)]
    private var waiting: CAPPluginCall?

    @objc func choose(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce") else { return call.reject("No nonce", "unavailable") }
        DispatchQueue.main.async {
            self.waiting?.reject("Asked again", "cancelled")
            self.waiting = call
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.email]
            request.nonce = nonce
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        let call = waiting
        waiting = nil
        guard let id = authorization.credential as? ASAuthorizationAppleIDCredential, let data = id.identityToken, let token = String(data: data, encoding: .utf8) else {
            call?.reject("Apple sent no token", "unavailable")
            return
        }
        call?.resolve(["token": token])
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        let call = waiting
        waiting = nil
        call?.reject(error.localizedDescription, (error as? ASAuthorizationError)?.code == .canceled ? "cancelled" : "unavailable")
    }
}

/// The App Store's card for a rating. Apple decides whether it shows, and never says whether it did (src/lib/rating.ts).
@objc(RatingPlugin)
class RatingPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "RatingPlugin"
    let jsName = "Rating"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "ask", returnType: CAPPluginReturnPromise)]

    @objc func ask(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else { return call.reject("No window") }
            AppStore.requestReview(in: scene)
            call.resolve()
        }
    }
}
