#pragma once

#include "CoreMinimal.h"
#include "Sim/PondDisplay.h"
#include "Sim/PondFlinch.h"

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
    bool BindFoe(UMeshComponent* Mesh);
    void Update(const FPondMatch& Scene, double Time);

private:
    int32 Tick = 0;
    bool Framed = false;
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
        double Alarm = 0;
        hk::PondFlinch Flinch;
        FLinearColor Ember = FLinearColor::Black, Warning = FLinearColor::Black;
        void Paint(FPondTints& Tints, bool Picture, double Gone = -1) const;
    };
    TArray<FShadow> Shadows;
    TArray<FPondTints> Enemies;
};
