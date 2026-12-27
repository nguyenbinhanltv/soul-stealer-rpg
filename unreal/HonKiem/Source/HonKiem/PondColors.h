#pragma once

#include "CoreMinimal.h"

class FPondMatch;
class UMeshComponent;
class UMaterialInstanceDynamic;

// Material instances are owned by the corresponding mesh components.
struct FPondTints
{
    TArray<UMaterialInstanceDynamic*> Slots;
    bool Attach(UMeshComponent* Mesh);
    void Paint(FLinearColor Ember, FLinearColor Aura, double Flash, double Gone = -1);
};

class FPondColors
{
public:
    FPondTints Player, Enemies[2];
    void Update(const FPondMatch& Scene, double Time);

private:
    int32 Tick = 0;
    double Hit = 0, Blink = 0, Pulse = 0, Fervor = 0, Alpha = 0;
    struct FShadow
    {
        int32 Contact = -100;
        double Since = 0.3, Shine = 0, Previous = 0, Alarm = 0;
    } Shadows[2];
};
