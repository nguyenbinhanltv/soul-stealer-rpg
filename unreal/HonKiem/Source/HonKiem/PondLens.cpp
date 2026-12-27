#include "PondLens.h"
#include "PondMatch.h"
#include <algorithm>

// Arena axes in metres (web X, Z, Y). Ordinary play, no optional target framing.
void FPondLens::Update(const FPondMatch& Game, double Seconds)
{
    using hk::PondCue;
    const auto& R = Game.Round;
    if (R.Tick < Tick) *this = {};
    Tick = R.Tick;
    ShakeScale = Game.ShakeScale;
    const double Dt = FMath::Clamp(Seconds, 0.0, 0.1);
    if (Picture)
    {
        if (Game.Paused && !Game.Intro)
        {
            Picture->Update(Dt);
            return;
        }
        Picture.reset();
    }
    if (Game.Intro)
    {
        DisplayTime += Game.TitleElapsed;
        Shot.Update(hk::PondView::Title, Game.DisplayAspect, Game.TitleElapsed, DisplayTime, {}, {}, false, 0);
        return;
    }
    if (Game.Paused) return;
    DisplayTime += Dt;
    Time += Dt;
    const hk::PondEvent* Last = nullptr;
    auto Rattle = [&](double Amount) { Shake = FMath::Min(1.0, Shake + Amount); };
    for (const auto& Cue : Game.Cues)
    {
        const auto& E = Cue.Event;
        const FVector Dir(E.DirX, E.DirZ, 0);
        switch (E.Type)
        {
        case PondCue::Hit:
            Last = &E;
            if (E.Source == hk::HitSource::Katana) Kick += Dir * (E.Critical ? 0.14 : 0.06);
            break;
        case PondCue::Killed:
            if (Last && Last->Foe == E.Foe && !E.FromBlade())
            {
                Kick += FVector(Last->DirX, Last->DirZ, 0) * 0.11;
                Rattle(0.09);
            }
            else Rattle(0.05);
            break;
        case PondCue::Parry:
        case PondCue::Cut:
            if (E.Type == PondCue::Parry || E.CutIndex == 6)
            {
                const bool Parry = E.Type == PondCue::Parry;
                Rattle(Parry ? 0.34 : 0.22);
                Kick += FVector(FMath::Sin(Cue.Facing), FMath::Cos(Cue.Facing), 0) * (Parry ? -0.24 : 0.22);
            }
            break;
        case PondCue::Collision: Rattle(E.Value > 0 ? 0.14 : 0.2); break;
        case PondCue::PlayerHit: Kick += Dir * 0.3; Rattle(0.5); break;
        case PondCue::MyriadStart: Rattle(0.3); break;
        case PondCue::MyriadRise: Rattle(0.36); break;
        case PondCue::MyriadFall: Rattle(1); break;
        case PondCue::Skyfall: Rattle(.42); break;
        case PondCue::BoltCaught: Rattle(E.Full ? .6 : .45); break;
        case PondCue::Died: Rattle(0.7); break;
        default: break;
        }
    }
    const bool Fallen = R.State == hk::RoundState::Defeat;
    const double Wheel = R.Pair ? R.Pair->Hub.Presence : 0;
    const bool Quiet = Game.Looks && !R.Gifts.Open && !Fallen && Wheel == 0 && (R.Hero.Act == hk::Action::Sheathe ||
        (R.Hero.Home && R.Hero.Act == hk::Action::Idle)) &&
        std::none_of(R.Foes.begin(), R.Foes.end(), [](const auto& Foe) { return Foe.Life.HP > 0; });
    const FVector Root = Game.ActorLocation * .01;
    std::array<hk::Point3, 3> Places{};
    if (R.Gifts.Open)
        for (size_t I = 0; I < Places.size(); ++I)
            Places[I] = {R.Gifts.Flowers[I].X, 0, R.Gifts.Flowers[I].Z};
    using Stage = hk::SpringOrdeal::Stage;
    const bool Ordeal = R.Storm.Phase == Stage::Gathers || R.Storm.Phase == Stage::Falls;
    const auto View = Fallen ? hk::PondView::Dead : R.Call.Active ? hk::PondView::Calling :
        Ordeal ? hk::PondView::Ordeal : Quiet ? hk::PondView::Rest : hk::PondView::Play;
    Shot.Update(View,
        Game.DisplayAspect, Dt, DisplayTime, {Root.X, Root.Z, Root.Y}, {R.Hero.Pose.VX, 0, R.Hero.Pose.VZ},
        R.Hero.Act == hk::Action::Ride, Wheel, std::span(Places).first(R.Gifts.Open ? Places.size() : 0),
        {R.Call.X, 0, R.Call.Z});
    Kick *= FMath::Exp(-9 * Dt);
    Shake = FMath::Max(0.0, Shake - Dt * 1.7);
}

void FPondLens::Frame(double Aspect, FVector& At, FVector& Target, double& Roll, float& Fov) const
{
    const double Slope = FMath::Tan(FMath::DegreesToRadians(Shot.Field * .5));
    Fov = static_cast<float>(2 * FMath::RadiansToDegrees(FMath::Atan(Aspect * Slope)));
    if (Picture)
    {
        const auto From = Picture->Eye();
        const auto& To = Picture->At.Focus;
        At = FVector(From.X, From.Z, From.Y) * 100;
        Target = FVector(To.X, To.Z, To.Y) * 100;
        Roll = 0;
        return;
    }
    const auto Wave = [&](int32 Seed) {
        return (FMath::Sin(Time * 41 + Seed * 17) * 0.6 + FMath::Sin(Time * 67 + Seed * 31) * 0.4) * Shake * Shake * ShakeScale;
    };
    const auto Eye = Shot.Eye();
    const auto& P = Shot.Focus;
    Target = (FVector(P.X, P.Z, P.Y) + Kick * ShakeScale) * 100;
    At = (FVector(Eye.X + Wave(1) * .45, Eye.Z, Eye.Y + Wave(2) * .35) + Kick * ShakeScale) * 100;
    // Three.js rolls around local +Z (backwards), opposite to UE camera roll.
    Roll = -FMath::RadiansToDegrees(Wave(3) * 0.02);
}

void FPondLens::Axes(double Aspect, FVector& Right, FVector& Up, FVector& Ahead) const
{
    FVector Eye, Look;
    double Bank;
    float Fov;
    Frame(Aspect, Eye, Look, Bank, Fov);
    Ahead = (Look - Eye).GetSafeNormal();
    Right = FVector::CrossProduct(FVector::UpVector, Ahead).GetSafeNormal().RotateAngleAxis(Bank, Ahead);
    Up = FVector::CrossProduct(Ahead, Right);
}
