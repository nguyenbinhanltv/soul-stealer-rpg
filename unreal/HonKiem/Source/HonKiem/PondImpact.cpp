#include "PondInk.h"
#include "PondMatch.h"
#include "Math/RandomStream.h"

namespace
{
const FVector Eye(0, FMath::Cos(0.82), FMath::Sin(0.82));
FColor TintFor(hk::HitSource Source)
{
    using hk::HitSource;
    const FColor Color = Source == HitSource::Katana ? FColor(232, 251, 255) :
        Source == HitSource::Slash ? FColor(220, 236, 255) : FColor(95, 240, 255);
    return FLinearColor::FromSRGBColor(Color).ToFColor(false);
}
}

void FPondInk::Impact(const FPondSignal& Cue)
{
    using hk::HitSource;
    const auto& E = Cue.Event;
    const bool Hurt = E.Type == hk::PondCue::PlayerHit;
    if (E.Type != hk::PondCue::Hit && !Hurt) return;
    // Cosmetic variation is independent of the combat RNG, even across restarts.
    const int32 Seed = Cue.Tick * 137 + E.Foe * 313;
    const FRandomStream Random(Seed);
    const FVector Point(E.X, E.Z, E.Y);
    if (!Hurt && E.Source != HitSource::Hurl && E.Source != HitSource::Parry)
    {
        if (Showers.Num() == 24) Showers.RemoveAt(0, 1, EAllowShrinking::No);
        const bool Main = E.Source == HitSource::Katana, Moon = E.Source == HitSource::Slash;
        const bool Forward = !Main && !Moon;
        const double Side = Random.FRand() < 0.5 ? -1 : 1;
        const FVector Axis = Forward ? FVector(E.DirX, E.DirZ, 0) : FVector(-E.DirZ, E.DirX, 0) * Side;
        const auto Direction = Axis + FVector(0, 0, Random.FRandRange(-0.5f, 0.5f));
        Showers.Add({Point, Direction, TintFor(E.Source), Now, double(Seed),
            Main ? 0.72 : Moon ? 0.8 : 0.95, Main ? 0.085 : Moon ? 0.055 : 0.07,
            Main ? 1.0 : Moon ? 0.7 : 0.9, Main ? 9 : Moon ? 5 : 6, E.Critical});
    }
    const int32 Target = Hurt ? -1 : E.Foe;
    for (auto& Item : Figures)
    {
        if (Item.Target != Target || Now - Item.Struck > 0.24 || Now - Item.Born >= Item.Life) continue;
        Item.Value += E.Value;
        Item.Critical |= E.Critical;
        Item.Strong |= E.Strong;
        Item.Struck = Now;
        Item.Born = FMath::Max(Item.Born, Now - 0.72 * 0.3);
        return;
    }
    const double Drift = (E.DirX < 0 ? -1 : 1) * Random.FRandRange(0.5f, 0.9f) + Random.FRandRange(-0.15f, 0.15f);
    if (Figures.Num() == 26) Figures.RemoveAt(0, 1, EAllowShrinking::No);
    Figures.Add({Point + FVector(0, 0, Hurt ? 1.18 : 0.45), Now, Now, E.Critical ? 0.864 : 0.72,
                 E.Value, Drift, Target, E.Critical, E.Strong, E.FromBlade()});
}

void FPondInk::Streak(FVector At, FVector Along, double Width, double Light, double Cover, FColor Tint)
{
    const FVector Normal = FVector::CrossProduct(Eye, Along).GetSafeNormal() * Width;
    Sparks.Quad(Sparks.Points.Num());
    for (double Y : {-1.0, 1.0})
        for (double X : {-1.0, 1.0})
            Sparks.Vertex(At + Along * X + Normal * Y, {X, Y}, {Light, Cover}, {0, 0}, {0, 0}, Tint);
}

void FPondInk::DrawHits()
{
    Figures.RemoveAll([&](const FScore& N) { return Now - N.Born >= N.Life; });
    Showers.RemoveAll([&](const FShower& H) { return Now - H.Born >= 0.3; });
    for (const auto& H : Showers)
    {
        const double Age = Now - H.Born;
        if (Age < 0.17)
        {
            const double Left = 1 - Age / 0.17;
            Streak(H.At + Eye * 0.45, H.Direction * H.Half, H.Width * Left,
                   H.Power * Left * 2, Left * 0.5, TintFor(hk::HitSource::Recall));
        }
        if (H.Critical && Age < 0.24)
        {
            const double Left = 1 - Age / 0.24;
            Glint(H.At + Eye * 0.45, 0.58 * Left, Left * 2.5, 0.62);
            Glint(H.At + Eye * 0.45, 0.25 + 0.6 * (1 - Left), Left * 1.1, 0.38, 0.8);
        }
        const FRandomStream Random(static_cast<int32>(H.Seed));
        const double Decay = FMath::Exp(-5 * Age), Travel = (1 - Decay) / 5;
        for (int32 I = 0; I < H.Count; ++I)
        {
            const double Life = Random.FRandRange(0.12f, 0.30f);
            const double Speed = Random.FRandRange(5, 13), Size = Random.FRandRange(0.05f, 0.10f);
            const FVector RandomDir(Random.VRand());
            const FVector Jitter = Random.VRand() * 0.08;
            const double Lift = Random.FRandRange(0, 2.5f);
            if (Age >= Life) continue;
            const FVector Axis(H.Direction.X, H.Direction.Y, 0.3);
            const FVector Velocity = (Axis * 0.58 + RandomDir * 0.42).GetSafeNormal() * Speed + FVector(0, 0, Lift);
            const auto At = H.At + Eye * 0.45 + Jitter + Velocity * Travel - FVector(0, 0, 2 * (Age - Travel));
            const auto V = FVector::VectorPlaneProject(Velocity * Decay - FVector(0, 0, 10 * Travel), Eye);
            const double T = Age / Life, Fade = 1 - T * T, Scale = 1 - 0.6 * T;
            Streak(At, V.GetSafeNormal() * ((Size * 0.8 + V.Size() * 0.018) * Scale), Size * 0.20 * Scale,
                   2.4 * Fade, 0.5 * Fade, H.Tint);
        }
    }
}
