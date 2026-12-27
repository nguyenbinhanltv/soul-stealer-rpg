#include "PondController.h"
#include "PondMatch.h"

void APondController::ChangeMode(FPondMatch& Game)
{
    if (!Game.Intro && Game.Round.State == hk::RoundState::Playing) return;
    ResetControls();
    Game.FirstWave = !Game.FirstWave;
    if (!Game.Start(Game.Round.Hero.AutoSlash))
        UE_LOG(LogTemp, Error, TEXT("Pond mode reset failed"));
    Game.Paused = Game.Intro = true;
}

void APondController::ContinueGame(FPondMatch& Game)
{
    ResetControls();
    if (Game.Round.State != hk::RoundState::Playing && !Game.Start(Game.Round.Hero.AutoSlash))
    {
        UE_LOG(LogTemp, Error, TEXT("Pond restart failed"));
        return;
    }
    Game.Paused = Game.Intro = false;
}

bool APondController::MenuPress(FPondMatch& Game, FVector2D At)
{
    const auto& UI = Game.Touch;
    if (!UI.Ready) return false;
    const bool Live = Game.Round.State == hk::RoundState::Playing;
    if (Game.Paused || !Live)
    {
        if ((Game.Intro || (!Live && Game.EndSeconds > 0.45)) &&
            UI.Box(At, UI.MenuX(Game.Intro), UI.MenuTop - 53 * UI.Unit, 228, 24)) ChangeMode(Game);
        else if (UI.MainButton(At, Live, Game.Intro) && (Live || Game.EndSeconds > 0.45)) ContinueGame(Game);
        else if (Live && UI.Box(At, UI.MenuX(Game.Intro), UI.MenuTop + 251 * UI.Unit, 162, 32))
        {
            Game.Precise = !Game.Precise;
            Game.Keys.SetPrecise(Game.Precise);
        }
        return true;
    }
    if (UI.Box(At, UI.Right - 40 * UI.Unit, UI.Top + 19 * UI.Unit, 54, 36))
    {
        Suspend();
        return true;
    }
    if (UI.Box(At, UI.Right - 191 * UI.Unit, UI.Top + 19 * UI.Unit, 87, 36))
    {
        Game.Keys.Press(hk::ToggleAuto, Game.Axis, FPlatformTime::Seconds() * 1000);
        return true;
    }
    return false;
}

bool APondController::InputTouch(FInputDeviceId Device, uint32 Handle, ETouchType::Type Type,
                                 const FVector2D& Where, float Force, uint32 PadIndex, uint64 Timestamp)
{
    auto* Game = Playing();
    if (!Game || PadIndex != 0 || !Game->Touch.Ready)
        return Super::InputTouch(Device, Handle, Type, Where, Force, PadIndex, Timestamp);
    auto& UI = Game->Touch;
    UI.Visible = true;
    const uint64 Id = (static_cast<uint64>(static_cast<uint32>(Device.GetId())) << 32) | Handle;
    const bool IsStick = UI.Thumb.IsSet() && UI.Thumb.GetValue() == Id;
    if (Type == ETouchType::Ended)
    {
        if (IsStick)
        {
            UI.Thumb.Reset();
            UI.Knob = FVector2D::ZeroVector;
            UI.Axis = {};
        }
        UI.Held.Remove(Id);
        ReadControls(*Game);
        return true;
    }
    if (Type != ETouchType::Began)
    {
        if (IsStick && !Game->Paused && !Where.ContainsNaN())
        {
            UI.Move(Where);
            ReadControls(*Game);
        }
        return true;
    }
    if (IsStick || UI.Held.Contains(Id) || Where.ContainsNaN() || MenuPress(*Game, Where)) return true;
    for (const auto& Button : UI.Buttons)
    {
        if (!Button.Contains(Where)) continue;
        const bool AlreadyDown = UI.Held.FindKey(Button.Button) != nullptr;
        UI.Held.Add(Id, Button.Button);
        ReadControls(*Game);
        if (!AlreadyDown) Game->Keys.Press(Button.Button, Game->Axis, FPlatformTime::Seconds() * 1000.0);
        return true;
    }
    if (Where.X < UI.Middle && !UI.Thumb.IsSet())
    {
        UI.Thumb = Id;
        UI.Base = Where;
        UI.Move(Where);
    }
    return true;
}
