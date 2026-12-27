#include "Sim/PondParry.h"
#include "PondInk.h"
#include "PondMatch.h"

#include "Misc/CommandLine.h"

void FPondInk::DrawParry(const FPondMatch& Match)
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
    Glints.Reset();
    if (!Id)
    {
        Watch = {};
        Glints.Flush();
        return;
    }

    // Cosmetic variation must not advance the combat RNG.
    if (Id != Watch.Id) WatchSeed = FMath::Frac(FMath::Abs(FMath::Sin(Round.Tick * .73 + Id * 1.4) * 43758.5453));
    FVector Right, Up, Ahead, Eye, Target;
    double Bank;
    float Fov;
    Match.Lens.Axes(Match.DisplayAspect, Right, Up, Ahead);
    Match.Lens.Frame(Match.DisplayAspect, Eye, Target, Bank, Fov);
    Eye *= .01;
    const auto Tint = FLinearColor::FromSRGBColor(FColor(95, 240, 255)).ToFColor(false);
    Watch.Update(Now, Id, Threat.In, P.X, P.Z, X, Z, [&](const hk::ParryGlint& G) {
        const double Sin = FMath::Sin(G.Turn), Cos = FMath::Cos(G.Turn);
        Glints.Quad(Glints.Points.Num());
        for (double V : {-1., 1.})
            for (double U : {-1., 1.})
            {
                const auto Offset = Right * (U * Cos - V * Sin) + Up * (U * Sin + V * Cos);
                const FVector At = FVector(G.X, G.Z, G.Y) + Offset * G.Size;
                const FVector Ray = At - Eye;
                const FVector Place = At - Ray * (G.Pull / FMath::Max(1., Ray.Size()));
                Glints.Vertex(Place, {U, V}, {G.Power, 2. * int32(G.Kind) + G.Cover}, {G.Head, G.Tail},
                              {G.Age, WatchSeed}, Tint);
            }
    });
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureParry")))
        UE_LOG(LogTemp, Display, TEXT("Pond parry %d id %d left %.9f vertices %d"),
               Round.Tick, Id, Threat.In, Glints.Points.Num());
#endif
    Glints.Flush();
}
