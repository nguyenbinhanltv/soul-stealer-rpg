#include "PondScene.h"

#include "Components/InstancedStaticMeshComponent.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "PondMatch.h"

namespace
{
// weather.ts seeds() is a separate display sequence and never consumes run RNG.
float PetalSample(int32 Offset, int32 Salt)
{
    const double V = FMath::Sin((Offset + 1) * 12.9898 + Salt * 78.233) * 43758.5453;
    return static_cast<float>(V - FMath::FloorToDouble(V));
}
}

bool APondScene::AddPetals()
{
    auto* Shape = LoadObject<UStaticMesh>(nullptr,
        TEXT("/Game/PondGarden/Trees/trees/StaticMeshes/petal_spring.petal_spring"));
    if (!Shape) return false;
    for (const FString& Layer : {FString(TEXT("Falling")), FString(TEXT("Floating"))})
    {
        const FString Path = TEXT("/Game/PondPetals/") + Layer + TEXT(".") + Layer;
        auto* Style = LoadObject<UMaterialInterface>(nullptr, *Path);
        if (!Style) return false;
        auto* Batch = NewObject<UInstancedStaticMeshComponent>(this);
        Batch->SetupAttachment(Arena);
        Batch->SetStaticMesh(Shape);
        Batch->SetCastShadow(false);
        Batch->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Batch->SetGenerateOverlapEvents(false);
        Batch->SetCanEverAffectNavigation(false);
        Batch->SetNumCustomDataFloats(8);
        // Vertices leave the tiny source mesh by up to 38 m in the shader.
        Batch->SetBoundsScale(4400.f / FMath::Max(.01f, float(Shape->GetBounds().SphereRadius)));
        if (!Batch->CreateDynamicMaterialInstance(0, Style)) return false;
        Batch->RegisterComponent();
        if (!Batch->IsRegistered()) return false;
        if (Reflection) Reflection->HideComponent(Batch);
        Petals.Add(Batch);
    }
    DriftPetals();
    return true;
}

void APondScene::DriftPetals()
{
    if (Petals.IsEmpty()) return;
    const double Rate = !Match || Match->Quality == 2 ? 1 : Match->Quality == 1 ? .6 : .35;
    for (int32 Layer = 0; Layer < Petals.Num(); ++Layer)
    {
        auto* Batch = Petals[Layer].Get();
        const int32 Count = FMath::RoundToInt((Layer == 0 ? 620 : 420) * Rate);
        if (Batch->GetInstanceCount() != Count)
        {
            Batch->ClearInstances();
            Batch->PreAllocateInstancesMemory(Count);
            for (int32 I = 0; I < Count; ++I)
            {
                const int32 Index = Batch->AddInstance(FTransform::Identity);
                float Data[8];
                for (int32 K = 0; K < 4; ++K)
                {
                    Data[K] = PetalSample(I * 4 + K, Layer + 1);
                    Data[K + 4] = PetalSample(I * 4 + K, Layer + 6);
                }
                Batch->SetCustomData(Index, MakeArrayView(Data), I + 1 == Count);
            }
            UE_LOG(LogTemp, Display, TEXT("Pond petals layer %d count %d"), Layer, Count);
        }
        if (!Layer)
        {
            const FVector At = Parts.FindChecked(TEXT("player"))->GetRelativeLocation() * .01;
            CastChecked<UMaterialInstanceDynamic>(Batch->GetMaterial(0))->SetVectorParameterValue(
                TEXT("Centre"), FLinearColor(At.X, 0, At.Y + 1));
        }
    }
}
