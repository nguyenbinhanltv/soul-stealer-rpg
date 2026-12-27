#include "PondDesktop.h"

#if !UE_BUILD_SHIPPING
#include "PondMatch.h"
#include "PondController.h"
#include "InputKeyEventArgs.h"
#include "Misc/CommandLine.h"
#include "HAL/PlatformTime.h"
#include "PondSurface.h"
#include "PondPicture.h"

void FPondDesktop::Exercise(const FPondMatch& Match, APondController& Controls)
{
    const double Now = FPlatformTime::Seconds();
    const bool Direct = FParse::Param(FCommandLine::Get(), TEXT("HonKiemDirectInput"));
    const bool PictureProbe = FParse::Param(FCommandLine::Get(), TEXT("HonKiemPictureCapture"));
    const bool PadPicture = PictureProbe && FParse::Param(FCommandLine::Get(), TEXT("HonKiemPicturePad"));
    if (!TestStart)
    {
        TestStart = Now;
        UE_LOG(LogTemp, Display, TEXT("Pond UI input path %s"), PadPicture ? TEXT("picture synthetic pad") : PictureProbe ? TEXT("picture DOM") : Direct ? TEXT("controller and DOM") : TEXT("AppKit"));
    }
    const double Age = Now - TestStart;
    if (Age > 34)
    {
        UE_LOG(LogTemp, Error, TEXT("Pond UI probe stalled at stage %d"), Stage);
        FPlatformMisc::RequestExitWithStatus(false, 1);
        return;
    }
    if (!bReady || Age < 2.5 + Stage * 0.9) return;
    if (PictureProbe)
    {
        if (Capture && Capture->Busy()) return;
        const auto& Lens = Match.Lens;
        const bool Active = Lens.Picture.has_value();
        const auto At = Active ? Lens.Picture->Eye() : Lens.Shot.Eye();
        UE_LOG(LogTemp, Display, TEXT("Pond UI probe %d %s tick %d camera %.6f %.6f %.6f style %d"),
               Stage, *Screen, Match.Round.Tick, At.X, At.Y, At.Z, int32(Lens.Style));
        const auto Button = [&](const TCHAR* Text) {
            Surface->Script(FString::Printf(TEXT("[...document.querySelectorAll('.menu:not([inert]) button')].find("
                "b=>(b.getAttribute('aria-label')||b.innerText).trim().toLowerCase()==='%s')?.click()"), Text));
        };
        const auto Input = [&](FKey Key, EInputEvent Type, float Amount) {
            FInputKeyEventArgs Event;
            Event.Key = Key;
            Event.Event = Type;
            Event.AmountDepressed = Amount;
            Event.InputDevice = IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
            Controls.InputKey(Event);
        };
        const auto Press = [&](FKey Key) {
            Input(Key, IE_Pressed, 1);
            Input(Key, IE_Released, 0);
        };
        if (PadPicture)
        {
            if (Stage == 6)
            {
                Input(EKeys::Gamepad_RightX, IE_Axis, 0);
                Input(EKeys::Gamepad_RightY, IE_Axis, 0);
                Input(EKeys::Gamepad_RightTriggerAxis, IE_Axis, 0);
            }
            if (Stage == 0 || Stage == 2 || Stage == 6 || Stage == 9 || Stage == 11 || Stage == 15)
            {
                if (Stage == 0) Press(EKeys::Gamepad_FaceButton_Bottom);
                else Press(Stage == 11 ? EKeys::Gamepad_FaceButton_Right : EKeys::Gamepad_Special_Right);
                ++Stage;
                return;
            }
            if (Stage == 5)
            {
                Input(EKeys::Gamepad_RightX, IE_Axis, .55f);
                Input(EKeys::Gamepad_RightY, IE_Axis, .25f);
                Input(EKeys::Gamepad_RightTriggerAxis, IE_Axis, .95f);
                ++Stage;
                return;
            }
        }
        switch (Stage++)
        {
        case 0: Surface->Script(TEXT("document.activeElement.click()")); break;
        case 1: case 14: Surface->Script(TEXT("window.honkiem.key('KeyV')")); break;
        case 2: case 6: case 9: Button(TEXT("save picture")); break;
        case 3: case 7: case 10:
            Surface->Script(TEXT("window.webkit.messageHandlers.honkiem.postMessage(JSON.stringify({action:'check',"
                "value:'picture '+document.querySelector('.picture__said')?.textContent}))"));
            break;
        case 4: Button(TEXT("woodblock print")); break;
        case 5:
            Surface->Script(TEXT("(()=>{const t=document.querySelector('.picture .turntable');"
                "t.dispatchEvent(new WheelEvent('wheel',{deltaY:-260,bubbles:true,cancelable:true}));"
                "window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',cancelable:true}))})()"));
            break;
        case 8: Button(TEXT("as it is")); break;
        case 11: Button(TEXT("back")); break;
        case 12: Button(TEXT("paint this moment")); break;
        case 15: Surface->Script(TEXT("window.honkiem.key('Escape')")); break;
        case 16: FPlatformMisc::RequestExitWithStatus(false, Match.Paused || Match.Intro || Active ? 1 : 0); break;
        default: break;
        }
        return;
    }
    // Test both Begin and Restart, then enter practice in the same process.
    const bool bRun = Match.FirstWave && Match.WaveLimit == 2 && Match.bFinishOrdeal && !Match.Round.Training;
    if (((Stage == 10 || Stage == 21) && (!bRun || Match.Session.RunSeed != 12345 || Match.Round.Safe)) ||
        (Stage == 25 && (!bRun || Match.Session.RunSeed != 321 || !Match.Round.Safe ||
                         !Match.Session.Fighting || Match.Session.Director.Remaining + Match.Round.Kills != 32)))
    {
        UE_LOG(LogTemp, Error, TEXT("Pond UI wrong session at stage %d"), Stage);
        FPlatformMisc::RequestExitWithStatus(false, 1);
        return;
    }
    // Direct mode is deterministic when the OS directs keyboard focus to a
    // different application. AppKit mode separately verifies real window routing.
    const auto Send = [&](const FKey& Key, bool Down) {
        FInputKeyEventArgs Event;
        Event.Key = Key;
        Event.Event = Down ? IE_Pressed : IE_Released;
        Event.AmountDepressed = Down ? 1 : 0;
        Event.InputDevice = IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        Controls.InputKey(Event);
    };
    const auto Move = [&](bool Down) {
        if (Direct) Send(EKeys::W, Down);
        else Surface->Key(13, 'w', Down);
    };
    const auto Volley = [&](bool Down) {
        if (Direct) Send(EKeys::E, Down);
        else Surface->Key(14, 'e', Down);
    };
    const auto Tap = [&](int32 Code, TCHAR Key) {
        if (!Direct)
        {
            Surface->Key(Code, Key, true);
            Surface->Key(Code, Key, false);
        }
        else if (Screen == TEXT("playing"))
        {
            const FKey Button = Code == 8 ? EKeys::C : Code == 3 ? EKeys::F : Code == 35 ? EKeys::P : EKeys::Escape;
            Send(Button, true);
            Send(Button, false);
        }
        else if (Code == 36)
            Surface->Script(TEXT("document.activeElement.click()"));
        else
            Surface->Script(FString::Printf(TEXT("window.dispatchEvent(new KeyboardEvent('keydown',{code:'%s',key:'%s',cancelable:true}))"),
                Code == 46 ? TEXT("KeyM") : TEXT("Escape"), Code == 46 ? TEXT("m") : TEXT("Escape")));
    };
    const auto Click = [&](int32 X, int32 Y) {
        if (!Direct) Surface->Click(X, Y);
        else Surface->Script(FString::Printf(TEXT("(()=>{const x=%d,y=%d,t=document.elementFromPoint(x,y);"
            "for(const n of ['pointerdown','pointerup']) t.dispatchEvent(new PointerEvent(n,{clientX:x,clientY:y,button:0,"
            "buttons:n==='pointerdown'?1:0,pointerType:'mouse',bubbles:true})); (t.closest('button')||t).click?.()})()"), X,Y));
    };
    UE_LOG(LogTemp, Display, TEXT("Pond UI probe %d %s tick %d held %d axes %.0f %.0f hp %.0f auto %d"),
           Stage, *Screen, Match.Round.Tick, Match.Held, Match.Axis.X, Match.Axis.Z, Match.Round.Health,
           int(Match.Round.Hero.AutoSlash));
    if (Stage == 0 || Stage == 4 || Stage == 7 || Stage == 12 || Stage == 15)
        Surface->Script(TEXT("window.webkit.messageHandlers.honkiem.postMessage(JSON.stringify({action:'check',value:[...document.querySelectorAll('.ui .menu:not([inert]) h1,.ui .menu:not([inert]) h2,.ui .hud:not([inert]) .headline__title')].map(e=>e.innerText).join(' ').replace(/\\s+/g,' ').slice(0,40)}))"));
    switch (Stage++)
    {
    case 0: Surface->Capture(TEXT("PondTitle")); break;
    case 1: Tap(46, 'm'); break;
    case 2: Tap(46, 'm'); break;
    case 3: Click(1196, 84); break;
    case 4: Surface->Capture(TEXT("PondSettings")); break;
    case 5: Tap(53, 27); break;
    case 6: Click(1108, 84); break;
    case 7: Surface->Capture(TEXT("PondSandbox")); break;
    case 8: Tap(53, 27); break;
    case 9: Tap(36, 13); break;
    case 10: Move(true); break;
    case 11: Move(false); break;
    case 12: Surface->Capture(TEXT("PondPlaying")); break;
    case 13: Click(1088, 42); Tap(8, 'c'); break;
    case 14:
        Surface->Script(TEXT("window.webkit.messageHandlers.honkiem.postMessage(JSON.stringify({action:'check',"
            "value:'formation '+document.querySelector('.hud .fan')?.dataset.formation}))"));
        Tap(53, 27);
        break;
    case 15: Surface->Capture(TEXT("PondPaused")); break;
    case 16: Tap(53, 27); break;
    case 17: Tap(3, 'f'); Volley(true); break;
    case 18:
        Surface->Script(TEXT("window.webkit.messageHandlers.honkiem.postMessage(JSON.stringify({action:'check',"
            "value:'volley '+document.querySelector('.hud .fan')?.dataset.volley}))"));
        Volley(false);
        break;
    case 19: Click(1237, 42); break;
    case 20: Click(150, 248); break;
    case 21: Tap(35, 'p'); break;
    case 22: Click(154, 397); break;
    case 23: Click(1108, 84); break;
    case 24: Click(331, 660); break;
    case 25: Click(532, 319); break;
    case 26: Tap(53, 27); break;
    case 27: Surface->Script(TEXT("document.querySelector('.paused .practice-result button')?.click()")); break;
    case 28: Surface->Script(TEXT("[...document.querySelectorAll('.paused .menu__actions button')]"
        ".find(e=>e.textContent.trim()==='Back to title')?.click()")); break;
    case 29: FPlatformMisc::RequestExitWithStatus(false, Match.Intro ? 0 : 1); break;
    default: break;
    }
}
#endif
