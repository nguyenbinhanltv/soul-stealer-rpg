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
    if (Game.Paused) return;
    const double Dt = FMath::Clamp(Seconds, 0.0, 0.1);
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
        case PondCue::Died: Rattle(0.7); break;
        default: break;
        }
    }
    const bool Fallen = R.State == hk::RoundState::Defeat;
    // In this paired-Husk arena there is no offer, wheel or companion.
    // Return to the web's quiet shot as the ronin puts his sword away.
    const bool Quiet = !Fallen && (R.Hero.Act == hk::Action::Sheathe ||
        (R.Hero.Home && R.Hero.Act == hk::Action::Idle)) &&
        std::none_of(R.Foes.begin(), R.Foes.end(), [](const auto& Foe) { return Foe.Life.HP > 0; });
    const FVector Ahead = Fallen ? FVector::ZeroVector : FVector(R.Hero.Pose.VX, R.Hero.Pose.VZ, 0) * 0.16;
    const auto Part = [&](double Rate) { return 1 - FMath::Exp(-Rate * Dt); };
    Lean = FMath::Lerp(Lean, Ahead, Part(3.2));
    const FVector Desired = (Game.ActorLocation * 0.01 + Lean) * (Fallen ? 1.0 : 0.94);
    Focus.X = FMath::Lerp(Focus.X, Desired.X, Part(7));
    Focus.Y = FMath::Lerp(Focus.Y, Desired.Y, Part(7));
    Focus.Z = FMath::Lerp(Focus.Z, Fallen ? 0.5 : (Quiet ? 1.05 : 0.9), Part(3));
    Distance = FMath::Lerp(Distance, Fallen ? 11.0 : (Quiet ? 11.5 : 18.5), Part(2.6));
    Yaw = FMath::Lerp(Yaw, Fallen ? 0.25 : 0.0, Part(2.6));
    Pitch = FMath::Lerp(Pitch, Fallen ? 0.6 : (Quiet ? 0.52 : 0.82), Part(2.6));
    Kick *= FMath::Exp(-9 * Dt);
    Shake = FMath::Max(0.0, Shake - Dt * 1.7);
}

void FPondLens::Frame(double Aspect, FVector& At, FVector& Target, double& Roll, float& Fov) const
{
    const double Fit = FMath::Max(0.46, Aspect);
    const double Narrow = FMath::Clamp((1.45 - Fit) / (1.45 - 0.46), 0.0, 1.0);
    const double Slope = FMath::Tan(UE_DOUBLE_PI / 12 * (1 + Narrow * 0.35));
    const double Width = Distance * FMath::Tan(UE_DOUBLE_PI / 12) * 1.45 * (1 - Narrow * 0.15);
    const double Range = Narrow > 0 ? Width / (Slope * Fit) : Distance;
    const auto Wave = [&](int32 Seed) {
        return (FMath::Sin(Time * 41 + Seed * 17) * 0.6 + FMath::Sin(Time * 67 + Seed * 31) * 0.4) * Shake * Shake;
    };
    const double Flat = FMath::Cos(Pitch) * Range;
    Target = (Focus + Kick) * 100;
    At = Target + FVector(FMath::Sin(Yaw) * Flat + Wave(1) * 0.45, FMath::Cos(Yaw) * Flat,
                          FMath::Sin(Pitch) * Range + Wave(2) * 0.35) * 100;
    // Three.js rolls around local +Z (backwards), opposite to UE camera roll.
    Roll = -FMath::RadiansToDegrees(Wave(3) * 0.02);
    Fov = static_cast<float>(2 * FMath::RadiansToDegrees(FMath::Atan(Aspect * Slope)));
}
