#pragma once

#include "CoreMinimal.h"
#include "Sim/PondDisplay.h"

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
    FPondTints Player, Steel[hk::PondDisplay::Capacity];
    bool BindHusk(UMeshComponent* Mesh);
    void Update(const FPondMatch& Scene, double Time);

private:
    int32 Tick = 0;
    double Hit = 0, Blink = 0, Pulse = 0, Fervor = 0, Alpha = 0;
    struct FBladeLight
    {
        int32 Id = 0;
        double Age = 0, Glow = 1, Aura = 0, Answer = 0, Flare = 0;
        bool Called = false;
    } Lights[hk::PondDisplay::Capacity];
    void PaintSteel(const FPondMatch& Scene, double Dt);
    struct FShadow
    {
        int32 Id = 0, Contact = -100;
        double Since = 0.3, Shine = 0, Previous = 0, Alarm = 0;
    };
    TArray<FShadow> Shadows;
    TArray<FPondTints> Enemies;
};
