#include "Sim/PondReticle.h"
#include "PondInk.h"
#include "PondMatch.h"

void FPondInk::DrawLock(const FPondMatch& Match, double Dt)
{
    const auto& Round = Match.Round;
    const auto* Target = Round.Target.Find(Round.Foes);
    FVector At = FVector::ZeroVector;
    if (Target)
        for (const auto& View : Match.Views)
            if (View.Id == Target->Id) At = View.Shown * 0.01;
    const bool Launch = Match.Cues.ContainsByPredicate([](const FPondSignal& S) {
        return S.Event.Type == hk::PondCue::VolleyLaunch;
    });
    Reticle.Advance(Dt, Target ? Target->Id : 0, At.X, At.Y, Target ? Target->Radius : 0,
        Launch, Round.Pair->Phase == hk::PairPhase::Flying);
    Aim.Reset();
    if (Reticle.Presence > 0)
    {
        // Thin strips and inward pointers share one alpha-composited draw below the slash.
        const double R = Reticle.Extent(), Fade = Reticle.Opacity();
        const double Light = Fade * (1.05 + 1.6 * Reticle.Flash);
        const FColor Cyan(0, 188, 255);
        const FVector Centre(Reticle.X, Reticle.Z, 0.05);
        const auto Along = [](double Angle) { return FVector(FMath::Cos(Angle), -FMath::Sin(Angle), 0); };
        const auto Row = [&](FVector P, FVector Width, double Strength) {
            for (const double Side : {-1.0, 1.0})
                Aim.Vertex(P + Width * Side, {0.32, 0}, {Light * Strength, Fade * 0.9 * Strength},
                    {0, 0}, {0, 0}, Cyan);
        };
        constexpr double Tau = 2 * UE_DOUBLE_PI;
        for (int32 I = 0; I < 3; ++I)
        {
            const double Angle = I * Tau / 3 - Reticle.Turn;
            const auto Dir = Along(Angle);
            const double Start = R * (1.02 - 0.12 * Reticle.Tight);
            Aim.Quad(Aim.Points.Num());
            const auto Tangent = FVector(-Dir.Y, Dir.X, 0);
            Row(Centre + Dir * Start, Tangent * 0.001, 1);
            Row(Centre + Dir * (Start + R * 0.26), Tangent * 0.04, 1);
            for (int32 J = 0; J <= 32; ++J)
            {
                const double T = J / 32.0;
                const auto Out = Along(Angle + (0.1 + 0.8 * T) * Tau / 3);
                const double Width = 0.025 - 0.017 * FMath::SmoothStep(0.52, 0.8, FMath::Abs(T - 0.5) * 1.6);
                if (J < 32) Aim.Quad(Aim.Points.Num());
                Row(Centre + Out * R, Out * Width, 1);
            }
        }
        for (int32 I = 0; I < 24; ++I)
        {
            Aim.Quad(Aim.Points.Num());
            for (double Part : {0.5, 1.0})
            {
                const auto Dir = Along((I + Part) * Tau / 24 + Reticle.Turn * 1.6);
                Row(Centre + Dir * (0.84 * R), Dir * 0.009, 0.55);
            }
        }
    }
    Aim.Flush();
}
