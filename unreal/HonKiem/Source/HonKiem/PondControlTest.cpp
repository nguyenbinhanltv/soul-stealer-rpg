#include "PondController.h"

#if !UE_BUILD_SHIPPING
#include "InputKeyEventArgs.h"
#include "PondMatch.h"
#include "PondPose.h"
#include "Components/PoseableMeshComponent.h"
#include "Components/StaticMeshComponent.h"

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
        {EKeys::K, hk::Volley}, {EKeys::R, hk::Wheel}, {EKeys::L, hk::Wheel},
        {EKeys::C, hk::Formation}, {EKeys::I, hk::Formation},
        {EKeys::X, hk::Myriad}, {EKeys::O, hk::Myriad},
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
    for (int32 I = 0; I < 100; ++I)
    {
        Tap(EKeys::Gamepad_FaceButton_Top);
        if (Read().Keys != hk::Wheel || Read().Keys) return false;
        Tap(EKeys::Gamepad_FaceButton_Right);
        if (Read().Keys != hk::Formation || Read().Keys) return false;
        Send(EKeys::Gamepad_LeftTriggerAxis, IE_Axis, 0.35f);
        if (Read().Keys) return false;
        Send(EKeys::Gamepad_LeftTriggerAxis, IE_Axis, 0.36f);
        if (Read().Keys != hk::Myriad) return false;
        Send(EKeys::Gamepad_LeftTriggerAxis, IE_Axis, 0.9f);
        if (Read().Keys) return false;
        Send(EKeys::Gamepad_LeftTriggerAxis, IE_Axis, 0);
    }
    // Holding both zoom triggers through resume must not cast a volley or Myriad.
    Tap(EKeys::P);
    for (const auto& Key : {EKeys::Gamepad_LeftTriggerAxis, EKeys::Gamepad_RightTriggerAxis})
        Send(Key, IE_Axis, 1);
    Tap(EKeys::P);
    if (Match->Paused) return false;
    for (const auto& Key : {EKeys::Gamepad_LeftTriggerAxis, EKeys::Gamepad_RightTriggerAxis})
    {
        Send(Key, IE_Axis, 1);
        if (Read().Keys) return false;
        Send(Key, IE_Axis, 0);
    }
    Send(EKeys::Gamepad_LeftTriggerAxis, IE_Axis, 1);
    if (Read().Keys != hk::Myriad) return false;
    Send(EKeys::Gamepad_LeftTriggerAxis, IE_Axis, 0);
    UE_LOG(LogTemp, Display, TEXT("Pond pad 300 synthetic wheel, formation and Myriad presses, zoom release passed"));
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
    if (!Match->Start(true) || !TestTouch(*Match) || !Match->Start(true)) return false;
    auto& R = Match->Round;
    for (int32 Pass = 0; Pass < 3; ++Pass)
    {
        while (R.Foes.size() < 20)
            R.Foes.push_back(hk::PondHusk::Spawn(++R.LastId, 3, 4, R.Hero, R.Random));
        if (!Match->Advance(0, 0, false) || Match->Views.Num() != 20) return false;
        TSet<int32> Unique;
        for (int32 I = 0; I < Match->Views.Num(); ++I)
        {
            const auto Id = Match->Views[I].Id;
            if (!hk::PondLock{Id}.Find(R.Foes) || !Match->Foes[I]->Mesh->IsVisible()) return false;
            Unique.Add(Id);
        }
        if (Unique.Num() != 20) return false;
        R.Foes.erase(R.Foes.begin() + 1, R.Foes.begin() + 13);
    }
    if (!Match->Start(true)) return false;
    for (int32 I = 0; I < Match->Views.Num(); ++I)
        if (Match->Foes[I]->Mesh->IsVisible() != (I < 2)) return false;
    auto& Fan = R.Pair->Blades;
    while (Fan.size() < FPondMatch::Capacity)
        R.Arsenal.Gain(*R.Pair, R.Hero, R.Random, ++R.LastId);
    for (int32 Tier = 1; Tier <= 5; ++Tier)
    {
        for (auto& B : Fan)
        {
            B.Kind = static_cast<hk::BladeKind>(B.Slot % 3);
            B.Tier = Tier;
        }
        if (!Match->Advance(0, 0, false)) return false;
        for (const auto& B : Fan)
        {
            for (const auto Type : {hk::PondCue::BladeLaunch, hk::PondCue::BladeImpact})
            {
                FPondSignal Signal{{Type, B.Id}, R.Tick, 0, FVector::ZeroVector, 0, 0};
                if (!Signal.BindBlade(*R.Pair) || Signal.Family != B.Kind ||
                    !FMath::IsNearlyEqual(Signal.At.X, B.Pose.Place.X * 100)) return false;
            }
            auto* Blade = Match->Blades[B.Slot];
            if (!Blade->IsVisible() || !Blade->GetStaticMesh() || !Blade->GetRelativeTransform().IsValid()) return false;
        }
    }
    Fan[0].Tier = Fan[3].Tier = 2;
    Fan[0].PartnerId = Fan[3].Id;
    Fan[3].PartnerId = Fan[0].Id;
    if (!R.Arsenal.Finish(*R.Pair) || !Match->Advance(0, 0, false) || Match->Blades[5]->IsVisible()) return false;
    if (!Match->Start(true) || Match->Blades[2]->IsVisible()) return false;
    Match->Paused = Match->Intro = true;
    Tap(EKeys::M);
    if (!Match->FirstWave || !Match->Intro || R.Training || !R.Foes.empty()) return false;
    Tap(EKeys::Enter);
    if (Match->Paused || Match->Intro) return false;
    Tap(EKeys::R);
    if (Read().Keys != hk::Wheel) return false;
    // The idle web control turns auto-slash off on tick one.
    if (R.Hero.AutoSlash) Tap(EKeys::F);
    for (int32 I = 0; I < 1600 && R.State == hk::RoundState::Playing; ++I)
        if (!Match->Advance(hk::TickSeconds, I * 1000.0 / 60, false)) return false;
    if (R.State != hk::RoundState::Defeat || R.Tick != 935 || R.Kills)
    {
        UE_LOG(LogTemp, Error, TEXT("Pond idle diverged tick %d kills %d auto %d"), R.Tick, R.Kills, int32(R.Hero.AutoSlash));
        return false;
    }
    Tap(EKeys::Enter);
    if (R.Tick || R.Kills || R.Points || R.Health != 120 || !Match->FirstWave) return false;
    Match->Paused = Match->Intro = true;
    Tap(EKeys::Gamepad_Special_Left);
    if (Match->FirstWave || !R.Training || R.Foes.size() != 2) return false;
    UE_LOG(LogTemp, Display, TEXT("Pond spring idle defeat 935, retry and return passed"));
    UE_LOG(LogTemp, Display, TEXT("Pond arsenal 6 blades, 5 tiers, merge and reset passed"));
    UE_LOG(LogTemp, Display, TEXT("Pond roster 20 simultaneous, 24 replacements, reset to pair passed"));
    return true;
}

bool APondController::TestTouch(FPondMatch& Game)
{
    auto& UI = Game.Touch;
    struct FViewport { double W, H, L = 0, T = 0, R = 0, B = 0; };
    for (const auto& V : {FViewport{1280, 720}, FViewport{1680, 720}, FViewport{960, 720},
                         FViewport{1560, 720, 94, 24, 27, 38}, FViewport{1560, 720, 27, 24, 94, 38}})
    {
        UI.Arrange(V.W, V.H, V.L, V.T, V.R, V.B);
        if (!UI.Ready || UI.Buttons.Num() != 4) return false;
        for (const auto& A : UI.Buttons)
        {
            if (A.At.X - A.Radius < UI.Middle || A.At.X + A.Radius > V.W - V.R + 0.01 ||
                A.At.Y - A.Radius < V.T || A.At.Y + A.Radius > V.H - V.B + 0.01) return false;
            for (const auto& B : UI.Buttons)
                if (&A != &B && FVector2D::Distance(A.At, B.At) <= A.Radius + B.Radius) return false;
        }
        for (bool Intro : {false, true})
        {
            const double X = UI.MenuX(Intro), U = UI.Unit;
            const FVector2D StartPoint(X, UI.MenuTop + 336 * U);
            if (X - 228 * U < V.L || X + 228 * U > V.W - V.R || UI.MenuTop - 77 * U < V.T ||
                StartPoint.Y + 43 * U > V.H - V.B || !UI.MainButton(StartPoint, true, Intro) ||
                UI.MainButton(StartPoint, true, !Intro)) return false;
        }
    }
    UE_LOG(LogTemp, Display, TEXT("Pond layout 16:9, 21:9, 4:3, 19.5:9 left and right passed"));
    UI.Arrange(1740, 780, 100, 21, 62, 44);
    const auto Device = IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
    auto Send = [&](uint32 Id, ETouchType::Type Type, FVector2D At) {
        InputTouch(FTouchId(Device, static_cast<ETouchIndex::Type>(Id)), Type, At,
                   Type == ETouchType::Ended ? 0 : 1, 0);
    };
    auto Sample = [&]() {
        return Game.Keys.Sample(Game.Axis, Game.Held, FPlatformTime::Seconds() * 1000.0);
    };
    int32 Count = 0;
    for (const auto& B : UI.Buttons)
    {
        if (B.At.X + B.Radius > 1678.01 || B.At.Y + B.Radius > 736.01 || B.At.X - B.Radius <= UI.Middle) return false;
        for (int32 I = 0; I < 100; ++I)
        {
            Send(0, ETouchType::Began, B.At);
            Send(0, ETouchType::Moved, {100, 200});
            Send(0, ETouchType::Ended, {100, 200});
            if (Sample().Keys != B.Button || Sample().Keys) return false;
            ++Count;
        }
    }
    // The same contact index on two touch devices must not release both held actions.
    const auto OtherDevice = FInputDeviceId::CreateFromInternalId(Device.GetId() == 7 ? 8 : 7);
    const FTouchId Second(OtherDevice, ETouchIndex::Touch1);
    Send(0, ETouchType::Began, UI.Buttons[2].At);
    InputTouch(Second, ETouchType::Began, UI.Buttons[3].At, 1, 0);
    if (UI.Held.Num() != 2 || Sample().Keys != (hk::Dash | hk::DashHeld | hk::Volley | hk::VolleyHeld)) return false;
    Send(0, ETouchType::Ended, UI.Buttons[2].At);
    if (Sample().Keys != hk::VolleyHeld || !UI.Held.Contains(Second)) return false;
    InputTouch(Second, ETouchType::Ended, UI.Buttons[3].At, 0, 0);
    if (!UI.Held.IsEmpty() || Sample().Keys) return false;
    UE_LOG(LogTemp, Display, TEXT("Pond touch duplicate index on distinct devices passed"));

    const FVector2D Start(332, 491);
    Send(3, ETouchType::Began, Start);
    Send(3, ETouchType::Moved, Start + FVector2D(6 * UI.Scale, 0));
    if (Sample().X) return false;
    Send(3, ETouchType::Moved, Start + FVector2D(120 * UI.Scale, 0));
    if (Sample().X < 98 || UI.Base.X <= Start.X) return false;
    Send(6, ETouchType::Began, UI.Buttons[2].At);
    Send(7, ETouchType::Began, UI.Buttons[3].At);
    Send(8, ETouchType::Began, UI.Buttons[2].At);
    auto Read = Sample();
    if (Read.Keys != (hk::Dash | hk::DashHeld | hk::Volley | hk::VolleyHeld) || Read.X < 98) return false;
    Send(6, ETouchType::Ended, Start);
    Send(3, ETouchType::Ended, Start);
    Read = Sample();
    if (Read.X || Read.Z || Read.Keys != (hk::DashHeld | hk::VolleyHeld)) return false;
    Suspend();
    if (!Game.Paused || !UI.Held.IsEmpty() || UI.Thumb.IsSet() || Sample().Keys) return false;
    Send(8, ETouchType::Ended, Start);
    Send(7, ETouchType::Ended, Start);
    const FVector2D Resume(UI.Middle, UI.MenuTop + 336 * UI.Unit);
    for (int32 I = 0; I < 100; ++I)
    {
        Send(0, ETouchType::Began, Resume);
        Send(0, ETouchType::Ended, Resume);
        if (Game.Paused || Sample().Keys) return false;
        const FVector2D Auto(UI.Right - 191 * UI.Unit, UI.Top + 19 * UI.Unit);
        Send(0, ETouchType::Began, Auto);
        Send(0, ETouchType::Ended, Auto);
        if (Sample().Keys != hk::ToggleAuto || Sample().Keys) return false;
        const FVector2D Pause(UI.Right - 40 * UI.Unit, UI.Top + 19 * UI.Unit);
        Send(0, ETouchType::Began, Pause);
        Send(0, ETouchType::Ended, Pause);
        if (!Game.Paused || Sample().Keys) return false;
    }
    UE_LOG(LogTemp, Display, TEXT("Pond touch %d taps, 100 pause/resume/auto cycles, 4 contacts and focus loss passed"), Count);
    return true;
}
#endif
