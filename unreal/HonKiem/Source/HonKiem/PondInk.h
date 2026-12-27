#pragma once

#include "CoreMinimal.h"
#include "Sim/PondHusk.h"
#include "Sim/PondReticle.h"
#include "Sim/PondSigns.h"

class AActor;
class USceneComponent;
class UProceduralMeshComponent;
class FPondMatch;
class FPondLotusView;
class FPondBambooView;
class FPondMyriadView;
struct FPondSignal;

// Arena coordinates are web X,Z,Y in metres until vertices reach the component.
struct FPondInkLayer
{
    UProceduralMeshComponent* Mesh = nullptr;
    TArray<FVector> Points;
    TArray<FVector2D> A, B, C, D;
    TArray<FColor> Colors;
    TArray<int32> Indices;
    int32 Count = 0;

    bool Setup(AActor* Owner, USceneComponent* Root, const TCHAR* Asset, int32 Order, bool bMasked = false);
    void Reset();
    void Vertex(FVector P, FVector2D U0, FVector2D U1, FVector2D U2, FVector2D U3, FColor Tint);
    void Quad(int32 K, int32 Row = 2);
    void Flush();
};

class FPondInk
{
public:
    bool Setup(AActor* Owner, USceneComponent* Arena);
    void Update(const FPondMatch& Match);
    struct FScore
    {
        FVector At;
        double Born, Struck, Life, Value, Drift;
        int32 Target;
        bool Critical, Strong, Blade;
    };
    TConstArrayView<FScore> Numbers() const { return Figures; }
    double Time() const { return Now; }
#if !UE_BUILD_SHIPPING
    TConstArrayView<FVector> StrokeVertices() const { return Arcs.Points; }
#endif

private:
    struct FMark
    {
        hk::ClawWarning Warning;
        double Ended = -1, Time = 0;
        bool Seen = false, Landed = false;
    };
    struct FStroke
    {
        double Born = 0, Sweep = 0, Fade = 0, Attached = 0;
        double Facing = 0, From = 0, To = 0, Roll = 0, Seed = 0;
        double Reach = 0, Width = 0, Gather = 0, Thick = 0, Power = 0;
        FVector At = FVector::ZeroVector;
        bool Hostile = false;
    };
    struct FShower
    {
        FVector At, Direction;
        FColor Tint;
        double Born, Seed, Half, Width, Power;
        int32 Count;
        bool Critical;
    };
    TArray<FScore> Figures;
    TArray<FShower> Showers;
    void Impact(const FPondSignal& Cue);
    void DrawHits();
    void Streak(FVector At, FVector Along, double Width, double Light, double Cover, FColor Tint);
    TSharedPtr<FPondLotusView> Lotuses;
    TSharedPtr<FPondBambooView> Bamboo;
    TSharedPtr<FPondMyriadView> Myriad;
    FPondInkLayer Arcs, Sectors, Sparks, Aim, Fire, Pools;
    void DrawFire(const FPondMatch& Match);
    FPondInkLayer Pointing, Shield;
    struct FSelection { int32 Target; double Born; };
    TMap<int32, FSelection> Selections;
    hk::BellShell Shell;
    FLinearColor ShellTint = FLinearColor::FromSRGBColor(FColor(95,240,255));
    void DrawSigns(const FPondMatch& Match, double Previous, bool Restart);
    void DrawBell(const FPondMatch& Match, FVector Camera, double Delta);
    void DrawThread(const hk::SwordSign& Sign, FVector Tip, FVector At, FVector Right, FVector Up);
    hk::PondReticle Reticle;
    void DrawLock(const FPondMatch& Match, double Dt);
    TArray<FMark> Marks;
    TArray<FStroke> Strokes;
    double Now = 0, Ticked = 0;
    int32 LastTick = 0;

    void Telegraphs(const FPondMatch& Match);
    void Emit(const FPondSignal& Cue, double At);
    void DrawStroke(const FStroke& Arc, double Age);
    void Glint(FVector At, double Size, double Light, double Cover, double Ring = 0);
};
