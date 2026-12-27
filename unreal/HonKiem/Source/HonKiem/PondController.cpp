#include "PondController.h"

#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "InputKeyEventArgs.h"
#include "Misc/CoreDelegates.h"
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
    Down.Reset();
    Stick = FVector2D::ZeroVector;
    if (auto* Game = Playing()) Game->ResetInput();
}

void APondController::Suspend()
{
    ResetControls();
    if (auto* Game = Playing()) Game->Paused = true;
}

void APondController::DeviceChanged(EInputDeviceConnectionState State, FPlatformUserId, FInputDeviceId Device)
{
    if (State == EInputDeviceConnectionState::Disconnected && Device == Pad)
    {
        Pad = INPUTDEVICEID_NONE;
        Suspend();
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
    Direction.X += Down.Contains(EKeys::D) + Down.Contains(EKeys::Right) + Down.Contains(EKeys::Gamepad_DPad_Right)
        - Down.Contains(EKeys::A) - Down.Contains(EKeys::Left) - Down.Contains(EKeys::Gamepad_DPad_Left);
    Direction.Z += Down.Contains(EKeys::S) + Down.Contains(EKeys::Down) + Down.Contains(EKeys::Gamepad_DPad_Down)
        - Down.Contains(EKeys::W) - Down.Contains(EKeys::Up) - Down.Contains(EKeys::Gamepad_DPad_Up);
    Direction.X += Game.Touch.Axis.X;
    Direction.Z += Game.Touch.Axis.Z;
    Game.Axis = Direction;
    Game.Held = 0;
    for (const auto& Key : Down) Game.Held |= ButtonFor(Key);
    for (const auto& Pair : Game.Touch.Held) Game.Held |= Pair.Value;
}

bool APondController::InputKey(const FInputKeyEventArgs& Params)
{
    auto* Game = Playing();
    if (!Game || Params.bIsTouchEvent) return Super::InputKey(Params);
    const auto& Key = Params.Key;
    if (Params.IsGamepad()) Pad = Params.InputDevice;
    const bool Analog = Key == EKeys::Gamepad_RightTriggerAxis;
    const bool Press = Analog ? Params.AmountDepressed >= 0.35f :
        Params.Event == IE_Pressed || Params.Event == IE_DoubleClick;
    if (Press && !Down.Contains(Key))
    {
        if ((Key == EKeys::M || Key == EKeys::Gamepad_Special_Left) &&
            (Game->Intro || Game->Round.State != hk::RoundState::Playing))
        {
            ChangeMode(*Game);
            Down.Add(Key);
            return true;
        }
        if (Key == EKeys::LeftMouseButton)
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
        const auto Button = ButtonFor(Key);
        if (Button) Game->Keys.Press(Button, Game->Axis, FPlatformTime::Seconds() * 1000.0);
    }
    return ButtonFor(Key) != 0 || Super::InputKey(Params);
}
