#pragma once

#include "CoreMinimal.h"

class FPondMatch;

struct FPondLens
{
    FVector Focus = FVector(0, 0, 0.9), Lean = FVector::ZeroVector, Kick = FVector::ZeroVector;
    double Pitch = 0.82, Yaw = 0, Distance = 18.5;
    double Time = 0, Shake = 0;
    int32 Tick = 0;

    void Update(const FPondMatch& Game, double Seconds);
    void Frame(double Aspect, FVector& At, FVector& Target, double& Roll, float& Fov) const;
};
