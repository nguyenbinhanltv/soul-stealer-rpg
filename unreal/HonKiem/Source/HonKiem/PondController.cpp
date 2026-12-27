#include "PondController.h"

#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "InputKeyEventArgs.h"
#include "Misc/CoreDelegates.h"
#include "PondDesktop.h"
#include "PondMatch.h"
#include "PondScene.h"

namespace
{
hk::Key ButtonFor(FKey Key)
{
    if (Key == EKeys::J || Key == EKeys::LeftMouseButton || Key == EKeys::Gamepad_FaceButton_Left)
        return hk::Slash;
    if (Key == EKeys::SpaceBar || Key == EKeys::LeftShift || Key == EKeys::RightShift ||
        Key == EKeys::Gamepad_FaceButton_Bottom) return hk::Dash;
    if (Key == EKeys::E || Key == EKeys::K || Key == EKeys::RightMouseButton ||
        Key == EKeys::Gamepad_RightShoulder || Key == EKeys::Gamepad_RightTriggerAxis) return hk::Volley;
    if (Key == EKeys::R || Key == EKeys::L || Key == EKeys::Gamepad_FaceButton_Top) return hk::Wheel;
    if (Key == EKeys::C || Key == EKeys::I || Key == EKeys::Gamepad_FaceButton_Right) return hk::Formation;
    if (Key == EKeys::X || Key == EKeys::O || Key == EKeys::Gamepad_LeftTriggerAxis) return hk::Myriad;
    if (Key == EKeys::Q || Key == EKeys::Gamepad_LeftShoulder) return hk::CycleTarget;
    if (Key == EKeys::F || Key == EKeys::Gamepad_RightThumbstick) return hk::ToggleAuto;
    return static_cast<hk::Key>(0);
}
}

void APondController::BeginPlay()
{
    Super::BeginPlay();
    bShowMouseCursor = true;
    FInputModeGameAndUI Mode;
    Mode.SetHideCursorDuringCapture(false).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
    SetInputMode(Mode);
    FCoreDelegates::ApplicationWillDeactivateDelegate.AddUObject(this, &APondController::Suspend);
    FCoreDelegates::ApplicationWillEnterBackgroundDelegate.AddUObject(this, &APondController::Suspend);
    IPlatformInputDeviceMapper::Get().GetOnInputDeviceConnectionChange().AddUObject(this, &APondController::DeviceChanged);
}

void APondController::EndPlay(const EEndPlayReason::Type Reason)
{
    FCoreDelegates::ApplicationWillDeactivateDelegate.RemoveAll(this);
    FCoreDelegates::ApplicationWillEnterBackgroundDelegate.RemoveAll(this);
    IPlatformInputDeviceMapper::Get().GetOnInputDeviceConnectionChange().RemoveAll(this);
    Super::EndPlay(Reason);
}

FPondMatch* APondController::Playing() const
{
    const auto* Scene = Cast<APondScene>(GetViewTarget());
    return Scene && Scene->AcceptsInput() ? Scene->GetMatch() : nullptr;
}

void APondController::ResetControls()
{
    for (const auto& Key : {EKeys::Gamepad_LeftTriggerAxis, EKeys::Gamepad_RightTriggerAxis})
        if (Down.Contains(Key)) CarriedTriggers.Add(Key);
    Down.Reset();
    Stick = FVector2D::ZeroVector;
    if (auto* Game = Playing()) Game->ResetInput();
}

void APondController::Suspend()
{
    MenuPad = {};
    ResetControls();
    if (auto* Game = Playing()) Game->Paused = true;
}

void APondController::DeviceChanged(EInputDeviceConnectionState State, FPlatformUserId, FInputDeviceId Device)
{
    if (State == EInputDeviceConnectionState::Disconnected && Device == Pad)
    {
        Pad = INPUTDEVICEID_NONE;
        Suspend();
        CarriedTriggers.Reset();
        if (auto* Scene = Cast<APondScene>(GetViewTarget()))
            if (auto* View = Scene->InterfaceView()) View->InputDevice(INPUTDEVICEID_NONE);
    }
}

void APondController::FlushPressedKeys()
{
    Super::FlushPressedKeys();
    Suspend();
}

void APondController::ReadControls(FPondMatch& Game)
{
    hk::Stick Direction = hk::Stick::Pad(Stick.X, -Stick.Y);
    Game.Held = 0;
    for (const auto& Physical : Down)
    {
        const FKey Key = Logical(Physical);
        if (Key == EKeys::D || Key == EKeys::Right || Key == EKeys::Gamepad_DPad_Right) ++Direction.X;
        if (Key == EKeys::A || Key == EKeys::Left || Key == EKeys::Gamepad_DPad_Left) --Direction.X;
        if (Key == EKeys::S || Key == EKeys::Down || Key == EKeys::Gamepad_DPad_Down) ++Direction.Z;
        if (Key == EKeys::W || Key == EKeys::Up || Key == EKeys::Gamepad_DPad_Up) --Direction.Z;
        Game.Held |= ButtonFor(Key);
    }
    Direction.X += Game.Touch.Axis.X;
    Direction.Z += Game.Touch.Axis.Z;
    Game.Axis = Direction;
    for (const auto& Pair : Game.Touch.Held) Game.Held |= Pair.Value;
}

namespace
{
void Navigate(FPondDesktop& View, hk::PondMenuPad::Step Way)
{
    using Step = hk::PondMenuPad::Step;
    switch (Way)
    {
    case Step::Up: View.Pad(EKeys::Gamepad_DPad_Up); break;
    case Step::Down: View.Pad(EKeys::Gamepad_DPad_Down); break;
    case Step::Left: View.Pad(EKeys::Gamepad_DPad_Left); break;
    case Step::Right: View.Pad(EKeys::Gamepad_DPad_Right); break;
    case Step::Still: break;
    }
}
}

void APondController::MenuKey(FPondDesktop& View, const FInputKeyEventArgs& Params, bool Pressed)
{
    const auto& Key = Params.Key;
    const double Amount = FMath::IsFinite(Params.AmountDepressed) ? Params.AmountDepressed : 0.;
    if (Key == EKeys::Gamepad_LeftX) MenuPad.Move.X = Amount;
    else if (Key == EKeys::Gamepad_LeftY) MenuPad.Move.Z = -Amount;
    else if (Key == EKeys::Gamepad_RightX) MenuPad.Look.X = Amount;
    else if (Key == EKeys::Gamepad_RightY) MenuPad.Look.Z = -Amount;
    else if (Key == EKeys::Gamepad_LeftTriggerAxis) MenuPad.Further = Pressed;
    else if (Key == EKeys::Gamepad_RightTriggerAxis) MenuPad.Nearer = Pressed;
    else
    {
        if (Params.Event == IE_Repeat) return;
        if (Key == EKeys::Gamepad_DPad_Left) MenuPad.Left = Pressed;
        else if (Key == EKeys::Gamepad_DPad_Right) MenuPad.Right = Pressed;
        else if (Key == EKeys::Gamepad_DPad_Up) MenuPad.Up = Pressed;
        else if (Key == EKeys::Gamepad_DPad_Down) MenuPad.Down = Pressed;
        else
        {
            if (Pressed && MenuPad.Ready()) View.Pad(Key);
            return;
        }
        // Preserve taps that begin and end between two engine frames.
        Navigate(View, MenuPad.Walk(0));
    }
}

void APondController::PollMenuPad(FPondDesktop& View, FPondMatch& Match, double Seconds)
{
    if (!Match.Intro && !Match.Paused && Match.Round.State == hk::RoundState::Playing)
    {
        MenuPad = {};
        return;
    }
    const double Dt = FMath::Clamp(Seconds, 0., .1);
    Navigate(View, MenuPad.Walk(Dt));
    if (auto& Picture = Match.Lens.Picture)
    {
        const auto Motion = MenuPad.Camera(Dt);
        Picture->Turn(Motion.Yaw, Motion.Pitch);
        Picture->Approach(Motion.Zoom);
    }
}

bool APondController::InputKey(const FInputKeyEventArgs& Params)
{
    auto* Game = Playing();
    if (!Game || Params.bIsTouchEvent) return Super::InputKey(Params);
    const auto& Key = Params.Key;
    auto* Scene = Cast<APondScene>(GetViewTarget());
    auto* Desktop = Scene ? Scene->InterfaceView() : nullptr;
    if (Params.IsGamepad()) Pad = Params.InputDevice;
    const bool Analog = Key == EKeys::Gamepad_LeftTriggerAxis || Key == EKeys::Gamepad_RightTriggerAxis;
    const bool Press = Analog ? Params.AmountDepressed > 0.35f :
        Params.Event == IE_Pressed || Params.Event == IE_DoubleClick;
    const bool MenuOpen = Game->Paused || Game->Round.State != hk::RoundState::Playing || (Desktop && Game->Intro);
    if (Analog)
    {
        if (!Press) CarriedTriggers.Remove(Key);
        else if (MenuOpen) CarriedTriggers.Add(Key);
        else if (CarriedTriggers.Contains(Key)) return true;
    }
    if (Desktop)
    {
        if (Params.IsGamepad())
        {
            if (Press || (!Analog && Params.Event == IE_Axis && FMath::Abs(Params.AmountDepressed) > .2f))
                Desktop->InputDevice(Params.InputDevice);
        }
        else if (Press) Desktop->InputDevice(INPUTDEVICEID_NONE);
        // Cocoa also delivers clicks to WKWebView. Let the DOM hit-test the
        // visible control before issuing any mouse attack to the native match.
        if (Key.IsMouseButton()) return true;
        if (MenuOpen)
        {
            if (!Press) Down.Remove(Key);
            if (Params.IsGamepad()) MenuKey(*Desktop, Params, Press);
            return Params.IsGamepad();
        }
        if (!Params.IsGamepad() && (Key == EKeys::M || Key == EKeys::V || Key == EKeys::F3 ||
            Key == EKeys::One || Key == EKeys::Two || Key == EKeys::Three || Key == EKeys::Four))
            return false;
    }
    if (Press && !Down.Contains(Key))
    {
        if (!Desktop && (Key == EKeys::M || Key == EKeys::Gamepad_Special_Left) &&
            (Game->Intro || Game->Round.State != hk::RoundState::Playing))
        {
            ChangeMode(*Game);
            Down.Add(Key);
            return true;
        }
        if (!Desktop && Key == EKeys::LeftMouseButton)
        {
            float X, Y;
            if (GetMousePosition(X, Y) && MenuPress(*Game, FVector2D(X, Y))) return true;
        }
        if (Key == EKeys::P || Key == EKeys::Escape || Key == EKeys::Gamepad_Special_Right)
        {
            if (Game->Round.State == hk::RoundState::Playing)
            {
                ResetControls();
                Game->Paused = !Game->Paused;
                if (!Game->Paused) Game->Intro = false;
                Down.Add(Key);
            }
            return true;
        }
        if (Key == EKeys::Enter || Key == EKeys::Gamepad_FaceButton_Bottom)
        {
            if (Game->Round.State != hk::RoundState::Playing || Game->Paused)
            {
                ContinueGame(*Game);
                return true;
            }
        }
        if (Key == EKeys::I && Game->Paused)
        {
            Game->Precise = !Game->Precise;
            Game->Keys.SetPrecise(Game->Precise);
            Down.Add(Key);
            return true;
        }
    }
    if (Game->Paused || Game->Round.State != hk::RoundState::Playing)
    {
        if (!Press) Down.Remove(Key);
        return Super::InputKey(Params);
    }

    if (Key == EKeys::Gamepad_LeftX || Key == EKeys::Gamepad_LeftY)
    {
        if (Key == EKeys::Gamepad_LeftX) Stick.X = Params.AmountDepressed;
        else Stick.Y = Params.AmountDepressed;
        ReadControls(*Game);
        return true;
    }
    if (Params.Event == IE_Released || (Analog && !Press))
    {
        Down.Remove(Key);
        ReadControls(*Game);
    }
    else if (Press && !Down.Contains(Key))
    {
        Down.Add(Key);
        ReadControls(*Game);
        const auto Button = ButtonFor(Logical(Key));
        if (Button) Game->Keys.Press(Button, Game->Axis, FPlatformTime::Seconds() * 1000.0);
    }
    return Desktop || ButtonFor(Key) != 0 || Super::InputKey(Params);
}

void APondController::SetPointer(FPondMatch& Game, int32 Buttons)
{
    for (FKey Key : { EKeys::LeftMouseButton, EKeys::RightMouseButton })
    {
        const bool bPressed = (Buttons & (Key == EKeys::LeftMouseButton ? 1 : 2)) != 0;
        if (bPressed == Down.Contains(Key)) continue;
        if (bPressed)
        {
            Down.Add(Key);
            Game.Keys.Press(ButtonFor(Key), Game.Axis, FPlatformTime::Seconds() * 1000);
        }
        else Down.Remove(Key);
        ReadControls(Game);
    }
}
