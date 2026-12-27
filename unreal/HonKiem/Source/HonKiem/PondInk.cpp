#include "PondInk.h"
#include "PondMatch.h"
#include "PondLotusView.h"
#include "PondBambooView.h"
#include "PondMyriadView.h"
#include "PondStorm.h"

#include "GameFramework/Actor.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"

namespace
{
FColor InkRGB(uint8 R, uint8 G, uint8 B)
{
    return FLinearColor::FromSRGBColor(FColor(R, G, B)).ToFColor(false);
}
const FColor SoulInk = InkRGB(95, 240, 255);
const FColor Vermilion = InkRGB(255, 58, 31);
double Fraction(int32 N)
{
    const double V = FMath::Sin(N * 127.1 + 11.7) * 43758.5453;
    return V - FMath::FloorToDouble(V);
}
}

bool FPondInkLayer::Setup(AActor* Owner, USceneComponent* Root, const TCHAR* Asset, int32 Order, bool bMasked)
{
    auto* Material = LoadObject<UMaterialInterface>(nullptr, Asset);
    if (!Material || Material->GetBlendMode() != (bMasked ? BLEND_Masked : BLEND_AlphaComposite)) return false;
    Mesh = NewObject<UProceduralMeshComponent>(Owner);
    Owner->AddInstanceComponent(Mesh);
    Mesh->SetupAttachment(Root);
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Mesh->SetGenerateOverlapEvents(false);
    Mesh->SetCanEverAffectNavigation(false);
    Mesh->SetCastShadow(false);
    Mesh->SetTranslucentSortPriority(Order);
    Mesh->SetMaterial(0, Material);
    Mesh->RegisterComponent();
    return Mesh->IsRegistered();
}

void FPondInkLayer::Reset()
{
    Points.Reset();
    A.Reset();
    B.Reset();
    C.Reset();
    D.Reset();
    Colors.Reset();
    Indices.Reset();
}

void FPondInkLayer::Vertex(FVector P, FVector2D U0, FVector2D U1, FVector2D U2, FVector2D U3, FColor Tint)
{
    Points.Add(P * 100);
    A.Add(U0);
    B.Add(U1);
    C.Add(U2);
    D.Add(U3);
    Colors.Add(Tint);
}

void FPondInkLayer::Quad(int32 K, int32 Row)
{
    Indices.Append({K, K + Row, K + 1, K + 1, K + Row, K + Row + 1});
}

void FPondInkLayer::Flush()
{
    // Topology is constant for each instance within one layer.
    if (Points.IsEmpty())
    {
        if (Count) Mesh->ClearMeshSection(0);
    }
    else if (Points.Num() == Count)
        Mesh->UpdateMeshSection(0, Points, {}, A, B, C, D, Colors, {});
    else
        Mesh->CreateMeshSection(0, Points, Indices, {}, A, B, C, D, Colors, {}, false);
    Count = Points.Num();
}

bool FPondInk::Setup(AActor* Owner, USceneComponent* Arena)
{
    Bamboo = MakeShared<FPondBambooView>();
    if (!Bamboo->Setup(Owner, Arena)) return false;
    Myriad = MakeShared<FPondMyriadView>();
    if (!Myriad->Setup(Owner, Arena)) return false;
    Lotuses = MakeShared<FPondLotusView>();
    if (!Lotuses->Setup(Owner, Arena)) return false;
    Storm = MakeShared<FPondStorm>();
    if (!Storm->Setup(Owner, Arena) || !SetupDigits(Owner, Arena)) return false;
    Showers.Reserve(24);
    Marks.reserve(28);
    Strokes.Reserve(18);
    const bool Success = Pointing.Setup(Owner, Arena, TEXT("/Game/PondSigns/Pointing.Pointing"), 11) &&
        Shield.Setup(Owner, Arena, TEXT("/Game/PondSigns/Bell.Bell"), 4) &&
        Fire.Setup(Owner, Arena, TEXT("/Game/PondFlame/Fire.Fire"), 8) &&
        Pools.Setup(Owner, Arena, TEXT("/Game/PondFlame/Fire.Fire"), 2) &&
        Arcs.Setup(Owner, Arena, TEXT("/Game/PondInk/PondArc.PondArc"), 9) &&
        Sectors.Setup(Owner, Arena, TEXT("/Game/PondStorm/Warnings.Warnings"), 1) &&
        Aim.Setup(Owner, Arena, TEXT("/Game/PondInk/PondSpark.PondSpark"), 3) &&
        Glints.Setup(Owner, Arena, TEXT("/Game/PondInk/Glints.Glints"), 12) &&
        Sparks.Setup(Owner, Arena, TEXT("/Game/PondInk/PondSpark.PondSpark"), 10);
    if (Success) Sectors.Mesh->SetHiddenInSceneCapture(true);
    return Success;
}

void FPondInk::Telegraphs(const FPondMatch& Match)
{
    const auto& R = Match.Round;
    Marks.clear();
    for (const auto& Foe : R.Foes)
    {
        const auto& W = Foe.Warning;
        if (W.Id) Marks.push_back({W.Id, Foe.Id, W.X, W.Z, W.Facing, W.Radius, W.Duration, W.Age, false});
    }
    for (const auto& M : R.Storm.Circles)
        Marks.push_back({M.Id, R.Storm.Owner, M.X, M.Z, 0, M.Radius, M.Notice, M.Time, true});
    const int Focus = R.State != hk::RoundState::Playing ? 0 : R.Watched.Id;
    Warnings.Show(Marks, Now, Match.Frame.FoeAlpha, Match.Frame.SimDt(), Match.Patterned, Focus,
                  R.Hero.Pose.X, R.Hero.Pose.Z, [&](const hk::PondWarnings::Drawn& V) {
        const auto& W = V.Shape;
        const double S = FMath::Sin(W.Facing), C = FMath::Cos(W.Facing), Size = W.Radius + .35;
        const FColor Channels(W.Circle ? 0 : 255, V.Pattern, Match.YellowWarnings ? 255 : 0);
        Sectors.Quad(Sectors.Points.Num());
        for (const double Z : {-Size, Size})
            for (const double X : {-Size, Size})
                Sectors.Vertex({W.X + X * C + Z * S, W.Z - X * S + Z * C, .03}, {X, Z},
                    {W.Radius, V.Seed}, {V.Fill, V.Snap}, {V.Presence, V.Time}, Channels);
#if !UE_BUILD_SHIPPING
        if (W.Circle && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureStorm")))
            UE_LOG(LogTemp, Display, TEXT("Pond circle %d id %d radius %.1f fill %.6f snap %.6f presence %.6f pattern %d yellow %d"),
                R.Tick, W.Id, W.Radius, V.Fill, V.Snap, V.Presence, V.Pattern, int(Match.YellowWarnings));
#endif
    });
}

void FPondInk::Emit(const FPondSignal& Cue, double At)
{
    const bool Hostile = Cue.Event.Type == hk::PondCue::Claw;
    if (!Hostile && Cue.Event.Type != hk::PondCue::Cut) return;
    const int32 Cut = Cue.Event.CutIndex;
    if (!Hostile && Cut == 3) return; // A thrust has no arc.
    struct FSwing { double Start, Travel, Roll; };
    constexpr FSwing Times[] = {{0.29, 0.27, -0.15}, {0.28, 0.28, -0.4}, {0.25, 0.21, 1.22},
        {0.25, 0.1, 0}, {0.21, 0.3, -0.03}, {0.25, 0.34, 1.36}, {0.155, 0.1, -0.1}};
    const auto& T = Times[Cut];
    const auto Shape = Cut == 6 ? hk::DrawCut.Shape : hk::Forms[FMath::Max(0, Cut - 2)].Shape;
    const int32 Count = Hostile || Cut == 4 || Cut == 6 ? 3 : Cut == 5 ? 2 : 1;
    for (int32 I = 0; I < Count; ++I)
    {
        if (Strokes.Num() == 18) Strokes.RemoveAt(0, 1, EAllowShrinking::No);
        auto& A = Strokes.AddDefaulted_GetRef();
        A.Hostile = Hostile;
        A.Facing = Cue.Facing;
        A.Seed = Fraction(Cue.Tick * 11 + I + Cue.Event.Foe);
        if (Hostile)
        {
            A.At = Cue.At * 0.01 + FVector(0, 0, 1.6 * (0.42 + I * 0.11));
            A.Born = At + I * 0.012;
            A.Sweep = 0.09; A.Fade = 0.15;
            A.From = 0.85; A.To = -0.75; A.Roll = -0.5;
            A.Reach = 0.45 + 0.85 + I * 0.08; // spring Husk claw
            A.Width = 0.17; A.Thick = 0.03; A.Power = 0.85;
            continue;
        }
        A.Born = At + T.Start * Cue.Duration;
        A.Sweep = T.Travel * Cue.Duration;
        A.Attached = A.Sweep + 0.04;
        A.Roll = T.Roll;
        A.Reach = Shape.Range;
        A.At.Z = 1.08;
        A.Thick = 0.22;
        A.Power = 1;
        if (Cut <= 2)
        {
            A.Fade = Cut == 2 ? 0.26 : 0.21;
            A.From = Cut == 2 ? 2.35 : (Cut ? 1 : -1) * Shape.HalfAngle;
            A.To = Cut == 2 ? -0.36 : -A.From;
            A.Gather = Cut == 2 ? 0.3 : 0;
            A.Width = A.Reach * 0.42 * (Cut == 2 ? 1.15 : 1);
        }
        else if (Cut == 5)
        {
            A.Born += I * 0.03;
            A.Fade = I ? 0.24 : 0.34;
            A.At.Z = 1.12;
            A.From = -1.95; A.To = 1.8; A.Roll -= I * 0.16;
            A.Reach *= I ? 0.84 : 1;
            A.Width = Shape.Range * (I ? 0.2 : 0.46);
            A.Gather = 0.24;
            A.Power = 1.1 * (I ? 0.6 : 1);
        }
        else
        {
            const bool Draw = Cut == 6;
            A.Born += I * (Draw ? 0.018 : 0.014);
            A.Fade = Draw ? (I ? 0.24 : 0.42) : (I ? 0.2 : 0.3);
            A.Attached = A.Sweep + (Draw ? 0.03 : 0.05);
            A.At.Z = Draw ? 1.06 : (I == 0 ? 1.16 : I == 1 ? 1.02 : 1.3);
            A.From = Draw ? Shape.HalfAngle : -1.62;
            A.To = Draw ? -Shape.HalfAngle : 3.95;
            A.Roll += I == 0 ? 0 : I == 1 ? (Draw ? 0.09 : 0.1) : (Draw ? -0.07 : -0.08);
            A.Reach *= I == 0 ? 1 : I == 1 ? (Draw ? 0.8 : 0.82) : (Draw ? 1.07 : 1.05);
            A.Width = Shape.Range * (I == 0 ? (Draw ? 0.34 : 0.36) : I == 1 ? (Draw ? 0.12 : 0.13) : 0.05);
            A.Gather = Draw ? 0.22 : 0.12;
            A.Thick = I ? 0.08 : 0.2;
            A.Power = Draw ? (I == 0 ? 1.7 : I == 1 ? 1 : 1.3) : (I == 0 ? 1.15 : I == 1 ? 0.7 : 0.9);
        }
    }
}

void FPondInk::DrawStroke(const FStroke& A, double Age)
{
    const double Sine = FMath::Sin(A.Facing), Cosine = FMath::Cos(A.Facing);
    const FVector Front(Sine, Cosine, 0);
    const FVector Rise = FVector(Cosine, -Sine, 0) * FMath::Cos(A.Roll) + FVector::UpVector * FMath::Sin(A.Roll);
    const FVector Flat = FVector::CrossProduct(Rise, Front); // Y/Z swap reverses handedness
    const int32 Base = Arcs.Points.Num();
    for (int32 I = 0; I <= 60; ++I)
    {
        const double S = I / 60.0;
        const double Tip = Age - A.Sweep * (1 - FMath::Sqrt(1 - S));
        const double Swell = FMath::Pow(FMath::Max(0.0, FMath::Sin(3.14159 * FMath::Pow(S, 0.8))), 0.75) *
            (1 - 2 * A.Gather * (1 - FMath::SmoothStep(0.0, 0.4, S)));
        const double Point = FMath::SmoothStep(0.0, 0.028, Tip);
        const double Fade = FMath::SmoothStep(0.0, A.Fade, Tip);
        const double Width = A.Width * Swell * Point * (1 - 0.5 * Fade);
        const double Angle = FMath::Lerp(A.From, A.To, S);
        const double Reach = A.Reach * (1 - A.Gather * (1 - FMath::SmoothStep(0.0, 0.8, S)));
        const FVector Along = Front * FMath::Cos(Angle) + Rise * FMath::Sin(Angle);
        for (const double Off : {-1.0, -0.62, -0.28, 0.0, 0.28, 0.62, 1.0})
        {
            const double Across = FMath::Abs(Off), Side = FMath::Sign(Off);
            auto P = A.At + Along * (Reach * (1 + 0.05 * Fade) - Across * Width) +
                Flat * (Side * FMath::Sin(Across * 1.5708) * A.Thick * Swell * Point);
            P.Z = FMath::Max(0.03, P.Z);
            Arcs.Vertex(P, {S * FMath::Abs(A.To - A.From) * A.Reach, Across}, {Tip, Side},
                {A.Seed, A.Power}, {A.Fade, S}, A.Hostile ? WarningColor : SoulInk);
        }
        if (I < 60) for (int32 J = 0; J < 6; ++J) Arcs.Quad(Base + I * 7 + J, 7);
    }
}

void FPondInk::Glint(FVector At, double Size, double Light, double Cover, double Ring)
{
    Sparks.Quad(Sparks.Points.Num());
    for (const double Y : {-1.0, 1.0})
        for (const double X : {-1.0, 1.0})
            Sparks.Vertex(At + FVector(X, -FMath::Sin(0.82) * Y, FMath::Cos(0.82) * Y) * Size,
                {X, Y}, {Light, Cover}, {Ring, 0.049}, {0, 0}, SoulInk);
}

void FPondInk::Update(const FPondMatch& Match)
{
    const int32 Tick = Match.Round.Tick;
    const bool Restart = Tick < LastTick;
    if (Restart)
    {
        Figures.Clear();
        Showers.Reset();
        Warnings.Clear();
        Strokes.Reset();
        LastTick = 0;
        Ticked = Now = 0;
        Reticle = {};
        Watch = {};
        Clashes.Reset();
    }
    // GameApp delivers every event in the batch before vfx/clock.ts advances.
    for (const auto& Signal : Match.Cues)
    {
        Emit(Signal, Now);
        Impact(Signal, Match);
    }
    const double Previous = Now;
    Ticked += (Tick - LastTick) * hk::TickSeconds;
    LastTick = Tick;
    Now = FMath::Max(Now, Ticked + Match.Frame.Alpha * hk::TickSeconds);
    WarningColor = Match.YellowWarnings ? InkRGB(255, 225, 31) : Vermilion;
    Arcs.Reset();
    Sectors.Reset();
    Sparks.Reset();
    Strokes.RemoveAll([&](const FStroke& A) { return Now - A.Born >= A.Sweep + A.Fade; });
    for (auto& A : Strokes)
    {
        const double Age = Now - A.Born;
        if (!A.Hostile && Age <= A.Attached)
        {
            A.At.X = Match.ActorLocation.X * 0.01;
            A.At.Y = Match.ActorLocation.Y * 0.01;
        }
        if (Age >= 0) DrawStroke(A, Age);
    }
    Lotuses->Show(Match, Previous, Now, Restart);
    Bamboo->Show(Match, Now, Restart);
    Telegraphs(Match);
    DrawLock(Match, Now - Previous);
    DrawHits();
    DrawParry(Match, Previous);
    DrawDigits(Match);
    DrawFire(Match);
    DrawSigns(Match, Previous, Restart);
    // GameApp.NOT_PAINTED leaves the scene and attack effects on the sheet.
    // Bars are owned by APondHUD. Keep updating the other layers while hidden.
    const bool ShowLabels = !Match.Lens.Picture;
    for (auto* Layer : {Aim.Mesh, Digits.Mesh, Pointing.Mesh})
        if (Layer->IsVisible() != ShowLabels) Layer->SetVisibility(ShowLabels);
    Storm->Show(Match, Previous, Now, Restart);
    Myriad->Show(Match, Previous, Now, Restart);
    for (const auto& Soul : Match.Round.Souls)
    {
        const FVector At(Soul.X, Soul.Z, Soul.Y);
        Glint(At, 0.34, 0.86, 0.21);
        Glint(At, 0.14, 3.2, 1);
    }
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureInk")) && Tick && Tick < 256)
        UE_LOG(LogTemp, Display, TEXT("Pond ink %d %.9f %d %d %d"), Tick, Now, Arcs.Points.Num(),
            Sectors.Points.Num(), Sparks.Points.Num());
#endif
    Arcs.Flush();
    Sectors.Flush();
    Sparks.Flush();
}
