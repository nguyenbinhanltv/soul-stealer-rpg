#include "../PondSurface.h"

#if PLATFORM_MAC
#include "Engine/GameViewportClient.h"
#include "GenericPlatform/GenericWindow.h"
#include "Mac/CocoaThread.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Widgets/SWindow.h"
#import <WebKit/WebKit.h>

using FPondMessages = TQueue<FString, EQueueMode::Spsc>;

// Keep the web content local. The view has no URL field, navigation or external bridge.
@interface HKPondHost : NSObject<WKNavigationDelegate, WKScriptMessageHandler>
{
@public
    WKWebView* View;
    TSharedPtr<FPondMessages, ESPMode::ThreadSafe> Messages;
    BOOL Began;
}
@end

@implementation HKPondHost
- (void)webView:(WKWebView*)WebView decidePolicyForNavigationAction:(WKNavigationAction*)Action
    decisionHandler:(void (^)(WKNavigationActionPolicy))Reply
{
    const BOOL Initial = !Began && Action.targetFrame.isMainFrame &&
        [Action.request.URL.absoluteString isEqualToString:@"https://hon-kiem.invalid/"];
    if (Initial) Began = YES;
    Reply(Initial ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView*)WebView
{
    if (Messages) Messages->Enqueue(TEXT("{\"action\":\"lost\"}"));
}

- (void)userContentController:(WKUserContentController*)Controller didReceiveScriptMessage:(WKScriptMessage*)Message
{
    if (!Messages || !Message.frameInfo.isMainFrame || ![Message.body isKindOfClass:[NSString class]]) return;
    NSString* Body = Message.body;
    // A user-exported report includes up to 3,600 frame intervals.
    const bool Report = [Body hasPrefix:@"{\"action\":\"export\",\"value\":"];
    // Only the transparent PNG from the picture screen may exceed the report limit.
    const bool Stamp = [Body hasPrefix:@"{\"action\":\"inscription\",\"ticket\":"];
    const NSUInteger Limit = Stamp ? 1048576 + 96 : (Report ? 98304 : 16384);
    if (Body.length <= Limit) Messages->Enqueue(FString(UTF8_TO_TCHAR(Body.UTF8String)));
}

- (void)webView:(WKWebView*)WebView didFailProvisionalNavigation:(WKNavigation*)Navigation withError:(NSError*)Error
{
    if (Messages) Messages->Enqueue(TEXT("{\"action\":\"lost\"}"));
    UE_LOG(LogTemp, Error, TEXT("Pond UI navigation failed %ld"), (long)Error.code);
}
@end

namespace
{
class FPondMacSurface final : public FPondSurface
{
public:
    TSharedPtr<FPondMessages, ESPMode::ThreadSafe> Messages = MakeShared<FPondMessages, ESPMode::ThreadSafe>();
    HKPondHost* Host = nil;

    virtual ~FPondMacSurface() override
    {
        HKPondHost* Target = Host;
        if (!Target) return;
        MainThreadCall(^{
            Target->Messages.Reset();
            [Target->View.configuration.userContentController removeScriptMessageHandlerForName:@"honkiem"];
            Target->View.navigationDelegate = nil;
            [Target->View stopLoading];
            [Target->View removeFromSuperview];
#if !__has_feature(objc_arc)
            [Target->View release];
            Target->View = nil;
            [Target release];
#endif
        }, true);
    }

    void Script(const FString& JS) override
    {
        HKPondHost* Target = Host;
        NSString* Code = [NSString stringWithUTF8String:TCHAR_TO_UTF8(*JS)];
        MainThreadCall(^{
            [Target->View evaluateJavaScript:Code completionHandler:nil];
        }, false);
    }

    bool Receive(FString& Data) override { return Messages->Dequeue(Data); }

    void Focus() override
    {
        HKPondHost* Target = Host;
        MainThreadCall(^{
            [Target->View.window makeFirstResponder:Target->View];
        }, false);
    }

#if !UE_BUILD_SHIPPING
    FString Batch;

    void Capture(const FString& Name) override
    {
        HKPondHost* Target = Host;
        if (Batch.IsEmpty())
        {
            Batch = FGuid::NewGuid().ToString(EGuidFormats::Digits);
            UE_LOG(LogTemp, Display, TEXT("Pond UI batch %s"), *Batch);
        }
        const auto Folder = FPaths::ProjectSavedDir() / TEXT("Diagnostics/UI") / Batch;
        IFileManager::Get().MakeDirectory(*Folder, true);
        const auto File = FPaths::ConvertRelativePathToFull(Folder / (Name + TEXT(".png")));
        NSString* Path = [NSString stringWithUTF8String:TCHAR_TO_UTF8(*File)];
        MainThreadCall(^{
            // Match interface-web.mjs on the isolated capture view. Rectangles are
            // CSS pixels, independent of Retina backing scale and window chrome.
            NSString* Measure =
                @"JSON.stringify({size:[innerWidth,innerHeight],buttons:[...document.querySelectorAll("
                @"'.ui h1,.ui h2,.ui button,.ui .controls,.ui .title__sub,.ui [role=group]')]"
                @".filter(e=>e.offsetWidth).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);"
                @"return {name:e.getAttribute('aria-label')||e.innerText,tag:e.tagName,classes:e.className,"
                @"rect:[r.x,r.y,r.width,r.height],font:s.fontFamily,size:s.fontSize,color:s.color}})})";
            [Target->View evaluateJavaScript:Measure completionHandler:^(id Data, NSError* Failure) {
                NSString* Output = [[Path stringByDeletingPathExtension] stringByAppendingPathExtension:@"json"];
                if (Failure || ![Data isKindOfClass:NSString.class] ||
                    ![(NSString*)Data writeToFile:Output atomically:YES encoding:NSUTF8StringEncoding error:nullptr])
                {
                    UE_LOG(LogTemp, Error, TEXT("Pond UI could not record layout"));
                }
            }];
            [Target->View takeSnapshotWithConfiguration:nil completionHandler:^(NSImage* Image, NSError* Error) {
                NSBitmapImageRep* Rep = [NSBitmapImageRep imageRepWithData:Image.TIFFRepresentation];
                if (!Rep)
                {
                    UE_LOG(LogTemp, Error, TEXT("Pond UI snapshot unavailable"));
                    return;
                }
                NSData* Bytes = [Rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
                BOOL Saved = [Bytes writeToFile:Path atomically:YES];
                UE_LOG(LogTemp, Display, TEXT("Pond UI snapshot %d %dx%d error %ld"), int(Saved),
                    int(Rep.pixelsWide), int(Rep.pixelsHigh), (long)Error.code);
            }];
        }, false);
    }

    // Development probes target only the active game window, through NSApplication's local queue.
    void Key(int32 Code, TCHAR Character, bool bPressed) override
    {
        HKPondHost* Target = Host;
        MainThreadCall(^{
            NSWindow* Window = Target->View.window;
            if (!Window.keyWindow) return;
            const unichar C = unichar(Character);
            NSString* Text = [NSString stringWithCharacters:&C length:1];
            NSEvent* Event = [NSEvent keyEventWithType:bPressed ? NSEventTypeKeyDown : NSEventTypeKeyUp
                location:NSZeroPoint modifierFlags:0 timestamp:NSProcessInfo.processInfo.systemUptime
                windowNumber:Window.windowNumber context:nil characters:Text charactersIgnoringModifiers:Text
                isARepeat:NO keyCode:Code];
            [NSApp postEvent:Event atStart:NO];
        }, false);
    }

    void Click(double X, double Y) override
    {
        HKPondHost* Target = Host;
        MainThreadCall(^{
            NSWindow* Window = Target->View.window;
            if (!Window.keyWindow) return;
            NSPoint Where = NSMakePoint(X, Target->View.bounds.size.height - Y);
            for (int I = 0; I < 2; ++I)
            {
                NSEvent* Event = [NSEvent mouseEventWithType:I ? NSEventTypeLeftMouseUp : NSEventTypeLeftMouseDown
                    location:Where modifierFlags:0 timestamp:NSProcessInfo.processInfo.systemUptime
                    windowNumber:Window.windowNumber context:nil eventNumber:0 clickCount:1 pressure:1];
                [NSApp postEvent:Event atStart:NO];
            }
        }, false);
    }
#endif
};
}

TSharedPtr<FPondSurface> FPondSurface::Open(UGameViewportClient* Viewport, bool bProbe)
{
    const auto Frame = Viewport ? Viewport->GetWindow() : TSharedPtr<SWindow>();
    const auto Native = Frame ? Frame->GetNativeWindow() : TSharedPtr<FGenericWindow>();
    if (!Native || !Native->GetOSWindowHandle())
    {
        UE_LOG(LogTemp, Error, TEXT("Pond UI window unavailable: viewport %d frame %d native %d"),
               int(Viewport != nullptr), int(Frame.IsValid()), int(Native.IsValid()));
        return {};
    }
    NSWindow* Window = (__bridge NSWindow*)Native->GetOSWindowHandle();
    FString Source;
    const auto File = FPaths::ProjectContentDir() / TEXT("PondUI/Interface.html");
    if (!FFileHelper::LoadFileToString(Source, *File))
    {
        UE_LOG(LogTemp, Error, TEXT("Pond UI missing. Run node scripts/ue5/interface.mjs --install before packaging."));
        return {};
    }
    const auto Result = MakeShared<FPondMacSurface>();
    NSString* Html = [NSString stringWithUTF8String:TCHAR_TO_UTF8(*Source)];
    MainThreadCall(^{
        NSView* Content = Window.contentView;
        if (!Content)
        {
            UE_LOG(LogTemp, Error, TEXT("Pond UI viewport has no Cocoa content view"));
            return;
        }
        HKPondHost* Target = [[HKPondHost alloc] init];
        Result->Host = Target;
        Target->Messages = Result->Messages;
        WKWebViewConfiguration* Config = [[WKWebViewConfiguration alloc] init];
        [Config.userContentController addScriptMessageHandler:Target name:@"honkiem"];
        Config.preferences.javaScriptCanOpenWindowsAutomatically = NO;
        if (bProbe) Config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
        WKWebView* Web = [[WKWebView alloc] initWithFrame:Content.bounds configuration:Config];
        Target->View = Web;
        Web.navigationDelegate = Target;
        Web.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        Web.underPageBackgroundColor = NSColor.clearColor;
        // macOS 15 WebKit paints a solid canvas even when underPageBackgroundColor is clear.
        // This development-only adapter depends on a non-public macOS WebKit property.
#if !UE_BUILD_SHIPPING
        if ([Web respondsToSelector:NSSelectorFromString(@"_setDrawsBackground:")])
            [Web setValue:@NO forKey:@"drawsBackground"];
        else
#endif
        {
            UE_LOG(LogTemp, Error, TEXT("Pond UI transparency unavailable"));
            Target->Messages->Enqueue(TEXT("{\"action\":\"lost\"}"));
#if !__has_feature(objc_arc)
            [Config release];
#endif
            return;
        }
        if (bProbe) UE_LOG(LogTemp, Display, TEXT("Pond UI window %d transparent 1"), int(Window.windowNumber));
        [Content addSubview:Web positioned:NSWindowAbove relativeTo:nil];
        [Window makeFirstResponder:Web];
        [Web loadHTMLString:Html baseURL:[NSURL URLWithString:@"https://hon-kiem.invalid/"]];
        UE_LOG(LogTemp, Display, TEXT("Pond UI mounted %.1f x %.1f, scale %.2f"),
            double(Web.bounds.size.width), double(Web.bounds.size.height), double(Window.backingScaleFactor));
#if !__has_feature(objc_arc)
        [Config release];
#endif
    }, true);
    if (!Result->Host) return {};
    return Result;
}
#endif
