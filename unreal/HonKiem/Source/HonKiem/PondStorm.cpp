#include "PondStorm.h"
#include "PondMatch.h"
#include "PondPose.h"
#include "PondRibbons.h"
#include "Components/StaticMeshComponent.h"
#include "Misc/CommandLine.h"

namespace
{
hk::Point3 StormPoint(FVector P) { return {P.X, P.Z, P.Y}; }
FVector StormVector(hk::Point3 P) { return {P.X, P.Z, P.Y}; }
}

bool FPondStorm::Setup(AActor* Owner, USceneComponent* Arena)
{
    Blades.Reserve(9);
    return Bolts.Setup(Owner, Arena, TEXT("/Game/PondStorm/Lightning.Lightning"), 11);
}

void FPondStorm::ReadBlades(const FPondMatch& Match)
{
    Blades.Reset();
    if (!Match.Ribbons) return;
    for (const auto& B : Match.DrawnBlades())
    {
        const auto* Mesh = Match.Blades[B.Slot];
        if (!Mesh || !Mesh->IsVisible()) continue;
        const auto& Pose = Mesh->GetRelativeTransform();
        const FVector Grip = Pose.GetLocation() * .01;
        const FVector Axis = Pose.TransformVector(FVector::UpVector);
        const double Middle = Match.Ribbons->Middle(int32(B.Kind), B.Tier);
        const double Tip = Match.Ribbons->Tip(int32(B.Kind), B.Tier);
        Blades.Add({Grip, Grip + Axis * Middle, Grip + Axis * Tip, B.Phase == hk::BladePhase::Orbit});
    }
}

void FPondStorm::Show(const FPondMatch& Match, double Previous, double Now, bool Restart)
{
    using Dye = hk::PondLightning::Dye;
    using Cue = hk::PondCue;
    if (Restart)
    {
        Paths.Clear();
        Random.Reset();
    }
    auto Sample = [&]() { return double(Random.FRand()); };
    const int32 Laden = Match.Round.Laden;
    if (Laden) ReadBlades(Match);
    for (const auto& Signal : Match.Cues)
    {
        const auto& E = Signal.Event;
        if (E.Type == Cue::Skyfall)
            Paths.Fall(Previous, {E.X, .05, E.Z}, .5, Sample);
        else if (E.Type == Cue::Thunder)
            Paths.Arc(Previous, {E.FromX, E.FromY, E.FromZ}, {E.X, E.Y, E.Z}, .3, .24, Dye::Thunder);
        else if (E.Type == Cue::BoltCaught)
        {
            const int32 Tip = Match.Hero->IndexOf(TEXT("socket_blade_tip"));
            const int32 Body = Match.Hero->IndexOf(TEXT("socket_chest"));
            if (Tip == INDEX_NONE || Body == INDEX_NONE) continue;
            const hk::Point3 At{E.X, FMath::Max(2.3, Match.Hero->RenderMatrix(Tip).GetOrigin().Z * .01), E.Z};
            const auto Chest = StormPoint(Match.Hero->RenderMatrix(Body).GetOrigin() * .01);
            Paths.Fall(Previous, At, E.Full ? .62 : .42, Sample);
            Paths.Arc(Previous, At, Chest, .34 * (E.Full ? 1.5 : 1), .34, Dye::Storm);
            if (!Laden) ReadBlades(Match);
            int32 Count = 0;
            for (const auto& Blade : Blades)
                if (Blade.Orbit && Count++ < 9)
                    Paths.Arc(Previous, Chest, StormPoint(Blade.Middle), .24, .26 + .16 * Sample(), Dye::Thunder);
        }
    }
    if (Laden && !Blades.IsEmpty() &&
        Sample() <= 16 * (.3 + .7 * FMath::Min(1., Laden / 8.)) * Match.Frame.SimDt())
    {
        const auto& One = Blades[Random.RandHelper(Blades.Num())];
        const auto& Other = Blades[Random.RandHelper(Blades.Num())];
        const bool Together = &One != &Other && FVector::Distance(One.Middle, Other.Middle) < 2.4;
        Paths.Arc(Now, StormPoint(Together ? One.Tip : One.Grip), StormPoint(Together ? Other.Middle : One.Tip),
            .15, .13, Dye::Thunder);
    }
    Draw(Match, Now);
}

void FPondStorm::Draw(const FPondMatch& Match, double Now)
{
    FVector Eye, Look, Right, Up, Ahead;
    double Roll;
    float Fov;
    Match.Lens.Frame(Match.DisplayAspect, Eye, Look, Roll, Fov);
    Match.Lens.Axes(Match.DisplayAspect, Right, Up, Ahead);
    Eye *= .01;
    static const FLinearColor FromSky = FLinearColor::FromSRGBColor(FColor(217, 204, 255));
    static const FLinearColor FromSword = FLinearColor::FromSRGBColor(FColor(127, 168, 255));
    Bolts.Reset();
    auto Sample = [&]() { return double(Random.FRand()); };
    Paths.Draw(Now, Sample, [&](const hk::PondLightning::Link& L) {
        const auto A = StormVector(L.A), B = StormVector(L.B);
        const FVector2D Delta((B - A) | Right, (B - A) | Up);
        const double Length = FMath::Max(Delta.Size(), .0001);
        const FVector Along = (Right * Delta.X + Up * Delta.Y) / Length;
        const FVector Across = (Up * Delta.X - Right * Delta.Y) / Length;
        const auto& Color = L.Color == hk::PondLightning::Dye::Storm ? FromSky : FromSword;
        Bolts.Quad(Bolts.Points.Num());
        for (const double Y : {-1., 1.})
            for (const double X : {-1., 1.})
            {
                const FVector Ray = (X < 0 ? A : B) - Eye + (Along * X + Across * Y) * L.Width;
                const FVector P = Eye + Ray * (1 - .9 / FMath::Max(Ray.Size(), 1.));
                Bolts.Vertex(P, {(X + 1) * .5 * Length / L.Width + X, Y}, {Length / L.Width, L.Power},
                             {Color.R, Color.G}, {Color.B, 0}, FColor::White);
            }
    });
    Bolts.Flush();
#if !UE_BUILD_SHIPPING
    if (Bolts.Count && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureStorm")))
        UE_LOG(LogTemp, Display, TEXT("Pond lightning %d links %d vertices %d laden %d"),
            Match.Round.Tick, Bolts.Count / 4, Bolts.Count, Match.Round.Laden);
#endif
}
