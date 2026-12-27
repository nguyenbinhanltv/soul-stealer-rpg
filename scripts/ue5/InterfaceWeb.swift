// Load the untouched production web build in the same system WebKit as the Mac game.
// This is a local reference probe. It never opens a player's web data store.
import AppKit
import WebKit

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

final class Reference: NSObject, WKNavigationDelegate {
    func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }

    func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }

    func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
        fail("The web reference process terminated")
    }

    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        view.callAsyncJavaScript("""
            const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
            while (!window.__HON_KIEM__?.app.complete) {
                if (window.__HON_KIEM__?.hud.get().error) throw Error(window.__HON_KIEM__.hud.get().error);
                await wait(100);
            }
            const {app, hud} = window.__HON_KIEM__;
            app.adaptive = false;
            await document.fonts.ready;
            const screens = {};
            async function shoot(name, delay = 950) {
                await wait(delay);
                const elements = [...document.querySelectorAll(
                    '.ui h1,.ui h2,.ui button,.ui .controls,.ui .title__sub,.ui [role=group]')];
                screens[name] = {screen: hud.get().screen, size: [innerWidth,innerHeight],
                    buttons: elements.filter(e => e.offsetWidth).map(e => {
                        const r = e.getBoundingClientRect(), s = getComputedStyle(e);
                        return {name:e.getAttribute('aria-label') || e.innerText, tag:e.tagName,
                            classes:e.className, rect:[r.x,r.y,r.width,r.height],
                            font:s.fontFamily, size:s.fontSize, color:s.color};
                    })};
            }
            await shoot('title', 1800);
            app.openSettings();
            await shoot('settings');
            app.closeSettings();
            await wait(750);
            app.showSandbox(true);
            await shoot('sandbox');
            app.showSandbox(false);
            await wait(750);
            app.start();
            await shoot('playing', 2500);
            app.pause();
            await shoot('paused');
            return JSON.stringify({agent:navigator.userAgent,screens});
            """, arguments: [:], in: nil, in: .page) { result in
                switch result {
                case let .success(value):
                    guard let json = value as? String else { fail("No web reference") }
                    print(json)
                    exit(0)
                case let .failure(error): fail(String(describing: error))
                }
            }
    }
}

guard CommandLine.arguments.count == 2, let url = URL(string: CommandLine.arguments[1]),
      url.scheme == "http", url.host == "127.0.0.1", url.port != nil else {
    fail("Expected a local preview URL")
}
let runner = NSApplication.shared
runner.setActivationPolicy(.accessory)
let rect = NSRect(x: 0, y: 0, width: 1280, height: 720)
let window = NSWindow(contentRect: rect, styleMask: [.titled], backing: .buffered, defer: false)
window.title = "Hồn Kiếm · Web 09d97f4"
let config = WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
let view = WKWebView(frame: rect, configuration: config)
let reference = Reference()
view.navigationDelegate = reference
window.contentView = view
window.orderFrontRegardless()
view.load(URLRequest(url: url))
DispatchQueue.main.asyncAfter(deadline: .now() + 270) { fail("Web reference timed out") }
runner.run()
