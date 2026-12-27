#include "Sim/PondParry.h"
#include "PondInk.h"
#include "PondMatch.h"

#include "Misc/CommandLine.h"

namespace
{
double ParrySeed(int32 Tick, int32 Id)
{
    return FMath::Frac(FMath::Abs(FMath::Sin(Tick * .73 + Id * 1.4) * 43758.5453));
}
}

void FPondInk::DrawParry(const FPondMatch& Match, double Previous)
{
    const auto& Round = Match.Round;
    const auto& P = Round.Hero.Pose;
    const auto& Threat = Round.Watched;
    int32 Id = 0;
    double X = 0, Z = 0;
    if (!Match.Intro && Round.State == hk::RoundState::Playing)
    {
        if (Threat.Id == -1) Id = -1;
        else if (Threat.Id)
            for (const auto& Foe : Round.Foes)
                if (Foe.Id == Threat.Id)
                {
                    Id = Foe.Id;
                    X = Foe.Pose.X;
                    Z = Foe.Pose.Z;
                    break;
                }
    }
    Clashes.RemoveAll([&](const FClash& C) { return Now - C.Shape.Born >= .34; });
    for (const auto& Cue : Match.Cues)
    {
        const auto& E = Cue.Event;
        if (E.Type != hk::PondCue::Parry) continue;
        const double Seed = ParrySeed(Cue.Tick, E.Foe);
        Clashes.Add({{Previous, E.X, E.Z, E.Facing, .3 + Seed * .3, int(E.Value)}, Seed});
    }
    Glints.Reset();
    if (!Id) Watch = {};
    if (!Id && Clashes.IsEmpty())
    {
        Glints.Flush();
        return;
    }

    // Cosmetic variation must not advance the combat RNG.
    if (Id != Watch.Id) WatchSeed = ParrySeed(Round.Tick, Id);
    FVector Right, Up, Ahead, Eye, Target;
    double Bank;
    float Fov;
    Match.Lens.Axes(Match.DisplayAspect, Right, Up, Ahead);
    Match.Lens.Frame(Match.DisplayAspect, Eye, Target, Bank, Fov);
    Eye *= .01;
    static const FColor Soul = FLinearColor::FromSRGBColor(FColor(95, 240, 255)).ToFColor(false);
    static const FColor Steel = FLinearColor::FromSRGBColor(FColor(232, 251, 255)).ToFColor(false);
    const auto Project = [&](const FVector& P0) {
        const auto D = P0 - Eye;
        return FVector2D(D | Right, D | Up) / FMath::Max(.1, D | Ahead);
    };
    const auto Draw = [&](const hk::ParryGlint& G, double Seed) {
        const FVector From(G.X, G.Z, G.Y), To(G.ToX, G.ToZ, G.ToY);
        const double Sin = FMath::Sin(G.Turn), Cos = FMath::Cos(G.Turn);
        const bool bCut = G.Kind == hk::ParryGlint::Cut;
        // The web strokes have constant width in camera space, even when one
        // endpoint is closer to the camera than the other.
        FVector Normal = Up;
        if (bCut)
        {
            const auto Delta = Project(To) - Project(From);
            const double Length = Delta.Size();
            if (Length > 1e-5) Normal = (Up * Delta.X - Right * Delta.Y) / Length;
        }
        Glints.Quad(Glints.Points.Num());
        for (double V : {-1., 1.})
            for (double U : {-1., 1.})
            {
                const auto Offset = Right * (U * Cos - V * Sin) + Up * (U * Sin + V * Cos);
                const FVector At = bCut ? (U < 0 ? From : To) + Normal * (V * G.Size) : From + Offset * G.Size;
                const FVector Ray = At - Eye;
                const FVector Place = At - Ray * (G.Pull / FMath::Max(1., Ray.Size()));
                Glints.Vertex(Place, {bCut ? U * .5 + .5 : U, V}, {G.Power, 2. * int32(G.Kind) + G.Cover},
                              {G.Head, G.Tail}, {G.Age, Seed}, G.Steel ? Steel : Soul);
            }
    };
    Watch.Update(Now, Id, Threat.In, P.X, P.Z, X, Z, [&](const hk::ParryGlint& G) { Draw(G, WatchSeed); });
#if !UE_BUILD_SHIPPING
    const int32 WarningVertices = Glints.Points.Num();
    if (Id && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureParry")))
        UE_LOG(LogTemp, Display, TEXT("Pond parry %d id %d left %.9f vertices %d"),
               Round.Tick, Id, Threat.In, Glints.Points.Num());
#endif
    for (const auto& C : Clashes)
    {
        C.Shape.Update(Now, [&](const hk::ParryGlint& G) {
            Draw(G, FMath::Frac(C.Seed + .381966 * int32(G.Kind) + (G.Steel ? .25 : 0.)));
        });
    }
#if !UE_BUILD_SHIPPING
    if (!Clashes.IsEmpty() && FParse::Param(FCommandLine::Get(), TEXT("HonKiemCounterTape")))
        UE_LOG(LogTemp, Display, TEXT("Pond clash %d side %d vertices %d"),
               Round.Tick, Clashes.Last().Shape.Side, Glints.Points.Num() - WarningVertices);
#endif
    Glints.Flush();
}
