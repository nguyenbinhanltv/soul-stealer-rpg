#pragma once

#include "PondInk.h"
#include "Sim/PondLotus.h"

// First Spring offer. The simulation owns selection and hold time.
class FPondLotusView
{
public:
    bool Setup(AActor* Owner, USceneComponent* Arena);
    void Show(const FPondMatch& Match, double Previous, double Now, bool Restart);

private:
    std::array<hk::PondLotus, 3> Flowers{};
    TArray<hk::PondLotus::Shape> Model;
    TArray<int32> Triangles;
    TArray<FColor> Palette;
    FPondInkLayer Petals, Seals, Signs;
    bool Live = false;
    void Draw(const hk::PondLotus& Bloom, FVector Right, FVector Up, double Now);
};
