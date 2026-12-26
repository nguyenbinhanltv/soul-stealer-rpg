#include "PondController.h"

#if !UE_BUILD_SHIPPING
#include "InputKeyEventArgs.h"
#include "PondMatch.h"

bool APondController::TestControls()
{
    FPondMatch* Match = Playing();
    if (!Match) return false;
    ResetControls();
    Match->Paused = false;
    auto Send = [&](FKey Key, EInputEvent Type, float Amount = 1.0f) {
        FInputKeyEventArgs Event;
        Event.Key = Key;
        Event.Event = Type;
        Event.AmountDepressed = Amount;
        Event.InputDevice = IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        InputKey(Event);
    };
    auto Tap = [&](FKey Key) {
        Send(Key, IE_Pressed);
        Send(Key, IE_Repeat);
        Send(Key, IE_Released, 0);
    };
    auto Read = [&]() {
        return Match->Keys.Sample(Match->Axis, Match->Held, FPlatformTime::Seconds() * 1000.0);
    };
    struct FCase { FKey Key; hk::Key Want; };
    const FCase Cases[] = {
        {EKeys::J, hk::Slash}, {EKeys::LeftMouseButton, hk::Slash}, {EKeys::SpaceBar, hk::Dash},
        {EKeys::LeftShift, hk::Dash}, {EKeys::E, hk::Volley}, {EKeys::RightMouseButton, hk::Volley},
        {EKeys::Q, hk::CycleTarget}, {EKeys::F, hk::ToggleAuto},
        {EKeys::Gamepad_FaceButton_Left, hk::Slash}, {EKeys::Gamepad_FaceButton_Bottom, hk::Dash},
        {EKeys::Gamepad_RightShoulder, hk::Volley}, {EKeys::Gamepad_LeftShoulder, hk::CycleTarget},
        {EKeys::Gamepad_RightThumbstick, hk::ToggleAuto}
    };
    int32 Count = 0;
    for (const auto& Item : Cases)
    {
        for (int32 I = 0; I < 100; ++I)
        {
            Tap(Item.Key);
            if (Read().Keys != Item.Want || Read().Keys != 0) return false;
            ++Count;
        }
    }
    Send(EKeys::W, IE_Pressed);
    Send(EKeys::D, IE_Pressed);
    auto Axis = Read();
    if (Axis.X != 70 || Axis.Z != -70) return false;
    Send(EKeys::J, IE_Pressed);
    Send(EKeys::SpaceBar, IE_Pressed);
    Send(EKeys::RightMouseButton, IE_Pressed);
    const auto Held = Read();
    if (!Held.Down(hk::DashHeld) || !Held.Down(hk::Slash) || !Held.Down(hk::VolleyHeld)) return false;
    FlushPressedKeys();
    Axis = Read();
    if (!Match->Paused || Axis.X || Axis.Z || Axis.Keys) return false;
    Tap(EKeys::I);
    Tap(EKeys::Enter);
    if (!Match->Precise || Match->Paused) return false;
    Send(EKeys::Left, IE_Pressed);
    Tap(EKeys::SpaceBar);
    Send(EKeys::Left, IE_Released, 0);
    Send(EKeys::Right, IE_Pressed);
    Axis = Read();
    if (Axis.X != -99 || !Axis.Down(hk::PreciseDash) || Read().X != 99) return false;
    Send(EKeys::Right, IE_Released, 0);
    Tap(EKeys::P);
    Tap(EKeys::I);
    Tap(EKeys::P);
    if (Match->Precise || Match->Paused) return false;
    Send(EKeys::Gamepad_LeftX, IE_Axis, 0.1f);
    if (Read().X) return false;
    Send(EKeys::Gamepad_LeftY, IE_Axis, 1.0f);
    if (Read().Z >= -90) return false;
    Send(EKeys::Gamepad_RightTriggerAxis, IE_Axis, 0.7f);
    if (!Read().Down(hk::Volley)) return false;
    Send(EKeys::Gamepad_RightTriggerAxis, IE_Axis, 0.9f);
    if (Read().Keys != hk::VolleyHeld) return false;
    DeviceChanged(EInputDeviceConnectionState::Disconnected, PLATFORMUSERID_NONE, Pad);
    Axis = Read();
    if (!Match->Paused || Axis.X || Axis.Z || Axis.Keys) return false;
    Tap(EKeys::Gamepad_Special_Right);
    if (Match->Paused) return false;
    Match->Clock.Freeze(0.05, 2);
    Tap(EKeys::SpaceBar);
    for (int32 I = 0; I < 10 && Match->Round.Tick == 0; ++I)
        if (!Match->Advance(hk::TickSeconds, FPlatformTime::Seconds() * 1000, false)) return false;
    if (Match->Round.Tick != 1 || Match->Round.Hero.Act != hk::Action::Dash || Read().Keys) return false;
    UE_LOG(LogTemp, Display, TEXT("Pond controls %d synthetic taps, axes, holds, focus, pause, disconnect and freeze passed"), Count);
    return Match->Start(true);
}
#endif
