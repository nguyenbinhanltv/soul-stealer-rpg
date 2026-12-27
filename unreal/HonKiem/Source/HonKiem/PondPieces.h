#pragma once

#include "CoreMinimal.h"
#include "Sim/BladePieces.h"
#include "Sim/PondDisplay.h"
#include "UObject/StrongObjectPtr.h"

class FPondMatch;
class UStaticMesh;
class UStaticMeshComponent;
struct FPondTints;

// The steel and its satellites share a root transform. Motion belongs to a
// blade ID, while components can be reused when a merge changes fan slots.
class FPondPieces
{
public:
    bool Setup();
    bool IsBound(int32 Slot, int32 Form) const { return Mounts[Slot].Form == Form; }
    bool Bind(int32 Slot, int32 Form, UStaticMeshComponent* Root, FPondTints& Tint);
    void Clear() { States.Reset(); }
    void Show(const FPondMatch& Match, double Dt);

private:
    struct FShape
    {
        TArray<TStrongObjectPtr<UStaticMesh>> Meshes;
        std::vector<hk::BladeHabit> Habits;
    } Forms[9];
    struct FMount
    {
        int32 Form = -1;
        TArray<UStaticMeshComponent*> Children;
    } Mounts[hk::PondDisplay::Capacity];
    struct FState
    {
        int32 Tier = 0, ChangedAt = -60;
        hk::BladePieces Motion;
        FVector Last = FVector::ZeroVector;
        double Answer = 0, Flare = 0;
        bool Called = false;
    };
    TMap<int32, FState> States;
};
