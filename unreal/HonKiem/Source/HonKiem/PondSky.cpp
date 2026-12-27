#include "PondScene.h"

#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "PondMatch.h"

bool APondScene::MakeSky()
{
    auto* Sphere = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    auto* Material = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/PondSky/PondHorizon.PondHorizon"));
    if (!Sphere || !Material) return false;
    auto* Dome = NewObject<UStaticMeshComponent>(this);
    Dome->SetupAttachment(RootComponent);
    Dome->SetStaticMesh(Sphere);
    Dome->SetRelativeScale3D(FVector(200)); // 50 cm sphere -> the web's 100 m dome.
    Dome->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Dome->SetGenerateOverlapEvents(false);
    Dome->SetCanEverAffectNavigation(false);
    Dome->SetCastShadow(false);
    Horizon = Dome->CreateDynamicMaterialInstance(0, Material);
    if (!Horizon) return false;
    MoveMoon(0);
    Dome->RegisterComponent();
    return Dome->IsRegistered();
}

void APondScene::MoveMoon(double Delta)
{
    if (!Horizon) return;
    const bool Title = Match && Match->Intro;
    const FVector Target = (Title ? FVector(-.38, .165, -.92) : FVector(-.2, .66, -.75)).GetSafeNormal();
    const FVector2D Shape = Title ? FVector2D(.99905, 1) : FVector2D(.99955, .42);
    if (Delta > 0)
    {
        if (DiscDirection.Equals(Target, 1e-7) && DiscShape.Equals(Shape, 1e-7)) return;
        const double Ease = 1 - FMath::Exp(-1.6 * Delta);
        DiscDirection = FMath::Lerp(DiscDirection, Target, Ease).GetSafeNormal();
        DiscShape = FMath::Lerp(DiscShape, Shape, Ease);
    }
    Horizon->SetVectorParameterValue(TEXT("uDiscDir"), FLinearColor(DiscDirection.X, DiscDirection.Y, DiscDirection.Z));
    Horizon->SetVectorParameterValue(TEXT("uDiscShape"), FLinearColor(DiscShape.X, DiscShape.Y, 0));
}
