#include "PondScene.h"

#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/MaterialBillboardComponent.h"
#include "Components/PointLightComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"

namespace
{
const FLinearColor Flame = FLinearColor::FromSRGBColor(FColor(255, 194, 122));
}

bool APondScene::Spring(const TSharedPtr<FJsonObject>& Scene)
{
    const auto Data = Scene->GetObjectField(TEXT("spring"));
    const auto Objects = Scene->GetObjectField(TEXT("objects"));
    if (!Data || !Objects) return false;
    const auto Style = Objects->GetObjectField(TEXT("Spring"));
    const auto Props = Objects->GetObjectField(TEXT("props"));
    if (!Style || !Props) return false;
    auto LoadSurface = [&](const TCHAR* Id) -> UMaterialInterface* {
        const FString Path = Style->GetStringField(Id);
        if (!Path.StartsWith(TEXT("/Game/Generated/Spring/")) || Path.Contains(TEXT(".."))) return nullptr;
        return LoadObject<UMaterialInterface>(nullptr, *Path);
    };
    auto* Water = Cast<UStaticMeshComponent>(Parts.FindRef(TEXT("water")).Get());
    auto* Sheet = LoadSurface(TEXT("PondWater"));
    auto* Glow = LoadSurface(TEXT("PondHalo"));
    if (!Water || !Sheet || !Glow) return false;
    Water->SetMaterial(0, Sheet);
    Water->SetCastShadow(false);

    // Draw each plant kind as a batch. Only every third flower opens in spring.
    auto Plant = [&](const TCHAR* Id, const TCHAR* Places, int32 Stride, double Lift) {
        const FString Path = Props->GetStringField(Id);
        if (!Path.StartsWith(TEXT("/Game/Generated/props/")) || Path.Contains(TEXT(".."))) return false;
        auto* Mesh = LoadObject<UStaticMesh>(nullptr, *Path);
        if (!Mesh) return false;
        auto* Batch = NewObject<UInstancedStaticMeshComponent>(this);
        Batch->SetupAttachment(Arena);
        Batch->SetStaticMesh(Mesh);
        Batch->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Batch->SetGenerateOverlapEvents(false);
        const auto& Rows = Data->GetArrayField(Places);
        for (int32 I = 0; I < Rows.Num(); I += Stride)
        {
            const auto& Row = Rows[I]->AsArray();
            if (Row.Num() != 5) return false;
            const FVector At(Row[0]->AsNumber(), Row[2]->AsNumber(), Lift > 0 ? -0.06 + Lift : Row[1]->AsNumber());
            const FQuat Rotation(FVector::UpVector, -Row[3]->AsNumber());
            Batch->AddInstance(FTransform(Rotation, At * 100, FVector(Row[4]->AsNumber())));
        }
        Batch->RegisterComponent();
        return Batch->IsRegistered() && Batch->GetInstanceCount() == (Rows.Num() + Stride - 1) / Stride;
    };
    if (!Plant(TEXT("lotus_pad"), TEXT("lotus"), 1, 0.012) ||
        !Plant(TEXT("lotus_flower"), TEXT("lotus"), 3, 0.03) ||
        !Plant(TEXT("reeds"), TEXT("reeds"), 1, 0)) return false;

    for (int32 I = 0; I < 12; ++I)
    {
        const FString Id = FString::Printf(TEXT("anchor_lantern_%02d.light"), I + 1);
        auto* Mesh = Cast<UStaticMeshComponent>(Parts.FindRef(Id).Get());
        if (!Mesh) return false;
        Mesh->SetCastShadow(false);
        auto* Lamp = Mesh->CreateDynamicMaterialInstance(0);
        if (!Lamp) return false;
        Lamp->SetVectorParameterValue(TEXT("PondTint"), Flame);
        Lamps.Add(Lamp);
        const FVector Origin = Mesh->GetComponentTransform().TransformPosition(Mesh->GetStaticMesh()->GetBounds().Origin);
        auto* Halo = NewObject<UMaterialBillboardComponent>(this);
        Halo->SetupAttachment(RootComponent);
        Halo->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Halo->SetCastShadow(false);
        auto* Tint = UMaterialInstanceDynamic::Create(Glow, this);
        Halos.Add(Tint);
        Halo->AddElement(Tint, nullptr, false, 170, 170, nullptr);
        Halo->RegisterComponent();
        Halo->SetWorldLocation(Origin + FVector(FMath::Cos(0.82), 0, FMath::Sin(0.82)) * 70);
        if (I >= 8) continue;
        auto* Light = NewObject<UPointLightComponent>(this);
        Light->SetupAttachment(RootComponent);
        Light->SetMobility(EComponentMobility::Movable);
        Light->SetCastShadows(false);
        Light->SetUseInverseSquaredFalloff(false);
        Light->SetAttenuationRadius(650);
        Light->SetLightFalloffExponent(2);
        Light->SetLightColor(Flame);
        Light->RegisterComponent();
        Light->SetWorldLocation(Origin);
        Lights.Add(Light);
    }
    // Match the spring FogExp2 transmittance at the reference camera distance.
    auto* Fog = NewObject<UExponentialHeightFogComponent>(this);
    Fog->SetupAttachment(RootComponent);
    Fog->SetMobility(EComponentMobility::Movable);
    Fog->SetFogHeightFalloff(0.001f);
    Fog->SetFogInscatteringColor(FLinearColor::FromSRGBColor(FColor(51, 70, 90)));
    Fog->SetStartDistance(0);
    Fog->SetFogDensity(0.017f * 0.017f * 18.5f * 10.0f / 0.69314718f);
    Fog->RegisterComponent();
    Flicker(0);
    return true;
}

void APondScene::Flicker(double Time)
{
    for (int32 I = 0; I < Lamps.Num(); ++I)
    {
        const double T = Time * 1.7 + I * 13.7;
        const float Power = static_cast<float>(0.9 + 0.07 * FMath::Sin(T * 2.3) +
            0.05 * FMath::Sin(T * 5.9 + 1.3) -
            0.22 * FMath::Max(0.0, FMath::Sin(T * 0.31) * FMath::Sin(T * 1.13) - 0.72));
        Lamps[I]->SetScalarParameterValue(TEXT("PondGlow"), 3.1f * Power);
        Halos[I]->SetScalarParameterValue(TEXT("Strength"), Power);
        if (Lights.IsValidIndex(I)) Lights[I]->SetIntensity(1.25f * Power);
    }
}
