#pragma once

#include "CoreMinimal.h"
#include "Sim/PondBamboo.h"

class AActor;
class USceneComponent;
class FPondMatch;
class UInstancedStaticMeshComponent;

class FPondBambooView
{
public:
    bool Setup(AActor* Owner, USceneComponent* Arena);
    void Show(const FPondMatch& Match, double Time, bool Restart);

private:
    hk::PondBamboo Art;
    UInstancedStaticMeshComponent* Canes = nullptr;
    UInstancedStaticMeshComponent* Tips = nullptr;
    TArray<FTransform> Instances;
    void Draw(UInstancedStaticMeshComponent* Mesh, const std::vector<hk::PondBamboo::Part>& Parts,
              double Time, const FVector& Sight, double Aspect);
};
