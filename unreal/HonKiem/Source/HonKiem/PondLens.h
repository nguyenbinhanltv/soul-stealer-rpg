#pragma once

#include "CoreMinimal.h"
#include "Sim/PondRoam.h"
#include <optional>

class FPondMatch;

struct FPondLens
{
    hk::PondShot Shot;
    std::optional<hk::PondRoam> Picture;
    enum class EPaint { Plain, Ink, Print };
    EPaint Style = EPaint::Ink;
    bool Painted() const { return Picture && Style != EPaint::Plain; }
    FVector Kick = FVector::ZeroVector;
    double Time = 0, Shake = 0, ShakeScale = 1, DisplayTime = 0;
    int32 Tick = 0;

    void Update(const FPondMatch& Game, double Seconds);
    void Axes(double Aspect, FVector& Right, FVector& Up, FVector& Ahead) const;
    void Frame(double Aspect, FVector& At, FVector& Target, double& Roll, float& Fov) const;
};
