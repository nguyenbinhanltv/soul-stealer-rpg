#pragma once

#include "CoreMinimal.h"
#include "Sim/PondShot.h"

class FPondMatch;

struct FPondLens
{
    hk::PondShot Shot;
    FVector Kick = FVector::ZeroVector;
    double Time = 0, Shake = 0, ShakeScale = 1, DisplayTime = 0;
    int32 Tick = 0;

    void Update(const FPondMatch& Game, double Seconds);
    void Axes(double Aspect, FVector& Right, FVector& Up, FVector& Ahead) const;
    void Frame(double Aspect, FVector& At, FVector& Target, double& Roll, float& Fov) const;
};
