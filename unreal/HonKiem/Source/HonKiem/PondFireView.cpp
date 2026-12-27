#include "PondInk.h"
#include "PondMatch.h"
#include "Sim/PondFire.h"
#include "Misc/CommandLine.h"

void FPondInk::DrawFire(const FPondMatch& Match)
{
    const auto& Shots = Match.Round.Shots;
    if (Shots.Out.empty() && Shots.Returned.empty() && !Fire.Count) return;
    Fire.Reset();
    Pools.Reset();
    FVector Right, Up, Ahead;
    Match.Lens.Axes(Match.DisplayAspect, Right, Up, Ahead);
    const auto Draw = [&](const hk::WispShot& B, bool Returned) {
        const hk::PondFire Seen(B, Returned, Match.Frame.Alpha, Match.Frame.FoeAlpha);
        const FVector V(B.VX, B.VZ, 0);
        const auto Axis = Seen.Project(V | Right, V | Up, V | Ahead);
        const FVector Along = Right * Axis.U + Up * Axis.V, Across = Right * Axis.V - Up * Axis.U;
        const FVector Center(Seen.X, Seen.Z, hk::PondFire::Height);
        const int32 K = Fire.Points.Num();
        for (double Y : {-Axis.Tail, 0., 1.7})
            for (double X : {-1.9, 1.9})
                Fire.Vertex(Center + (Along * Y + Across * X) * Seen.Radius,
                    {X, Y}, {Seen.Age, Seen.Seed}, {FMath::Max(Axis.Tail, .00001), Seen.Side}, {0, 0}, FColor::White);
        Fire.Quad(K);
        Fire.Quad(K + 2);
        const int32 L = Pools.Points.Num();
        for (double Y : {-1., 1.})
            for (double X : {-1., 1.})
                Pools.Vertex({Seen.X + X * B.Radius * 3.4, Seen.Z + Y * B.Radius * 3.4, .045},
                    {X, Y}, {0, 0}, {1, Seen.Side}, {1, 0}, FColor::White);
        Pools.Quad(L);
    };
    for (const auto& B : Shots.Out) Draw(B, false);
    for (const auto& B : Shots.Returned) Draw(B, true);
    Fire.Flush();
    Pools.Flush();
#if !UE_BUILD_SHIPPING
    if (Match.Frame.Steps && FParse::Param(FCommandLine::Get(), TEXT("HonKiemWaveCapture")) &&
        (Match.Round.Tick == 1749 || Match.Round.Tick == 1762 || Match.Round.Tick == 2417))
        UE_LOG(LogTemp, Display, TEXT("Pond fire tick %d out %d returned %d vertices %d ground %d"),
            Match.Round.Tick, int32(Shots.Out.size()), int32(Shots.Returned.size()), Fire.Count, Pools.Count);
#endif
}
