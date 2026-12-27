#pragma once

#include "PondInk.h"
#include "Sim/PondLightning.h"
#include "Math/RandomStream.h"

class FPondStorm
{
public:
    bool Setup(AActor* Owner, USceneComponent* Arena);
    void Show(const FPondMatch& Match, double Previous, double Now, bool Restart);

private:
    struct FBlade { FVector Grip, Middle, Tip; bool Orbit; };
    FPondInkLayer Bolts;
    TArray<FBlade> Blades;
    hk::PondLightning Paths;
    FRandomStream Random{7919};
    void ReadBlades(const FPondMatch& Match);
    void Draw(const FPondMatch& Match, double Now);
};
