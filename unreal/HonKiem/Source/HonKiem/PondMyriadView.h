#pragma once

#include "PondColors.h"
#include "PondInk.h"
#include "Sim/BladePieces.h"
#include "Sim/MyriadRain.h"

class UStaticMeshComponent;

// The phantom batch stays local to the pond. The great sword and its guard use
// independent rigid transforms and share the same pieces with the light outline.
class FPondMyriadView
{
public:
    bool Setup(AActor* Owner, USceneComponent* Arena);
    void Show(const FPondMatch& Match, double Previous, double Now, bool Restart);

private:
    struct FOutline
    {
        struct FVertex { double Across, Along; FVector2D Edge; int32 Piece; };
        TArray<FVertex> Vertices;
        TArray<int32> Indices;
        bool Read(const TSharedPtr<class FJsonObject>& Data, const TCHAR* Key, int32 Count, int32 Corners, int32 LastPiece);
    };
    FOutline Ghost, Glow;
    FPondInkLayer Host, Flame;
    UStaticMeshComponent* Blade = nullptr;
    UStaticMeshComponent* Guard = nullptr;
    FPondTints Tints;
    hk::BladePieces Motion;
    hk::BladeHabit Habit;
    hk::MyriadRain Rain;
    std::vector<hk::MyriadRain::Target> Targets;
    double Start = -100, Clock = 0;
    int32 Landed = 0, Peak = 0;
    bool HadBlade = false;

    void Raise(const hk::MyriadRain::Great& Great, double Dt);
    void Write(const hk::MyriadRain::Light& Light, double Now);
};
