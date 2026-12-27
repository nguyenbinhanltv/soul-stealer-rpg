#pragma once

#include "PondInk.h"
#include "Sim/BladeSilk.h"

class FPondRibbons
{
public:
    bool Setup(AActor* Owner, USceneComponent* Root);
    void Clear();
    double Tip(int32 Family, int32 Tier) const { return Tips[Family * 3 + (Tier - 1) / 2]; }
    double Middle(int32 Family, int32 Tier) const { return Centers[Family * 3 + (Tier - 1) / 2]; }
    void Show(const FPondMatch& Match, hk::Point3 Camera, double Dt, double Yaw);

private:
    struct FKnot
    {
        FVector At;
        double Length, Width;
    };
    struct FStrands
    {
        hk::BladeSilk Silk[3];
        int32 Count = 0, View = 0;
        double Age = 0;
    };
    TArray<FKnot> Forms[9];
    TMap<int32, FStrands> Blades;
    FPondInkLayer Cloth, Coils;
    double Tips[9] = {}, Centers[9] = {};
    double Calm = 1;
    void DrawCoils(const FPondMatch& Match, hk::Point3 Camera, double Dt);
    double Time = 0;
    void Draw(const hk::BladeSilk& Silk, FVector Eye, double Seed, double HalfWidth, double Here, FLinearColor Dye);
};
