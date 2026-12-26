#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "PondScene.generated.h"

class UAnimSequence;
class UMaterialInstanceDynamic;
class UPointLightComponent;
class FPondPose;
class FJsonObject;

UCLASS()
class APondScene : public AActor
{
    GENERATED_BODY()

public:
    APondScene();
    static bool Requested();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void CalcCamera(float DeltaTime, FMinimalViewInfo& View) override;

private:
    UPROPERTY()
    TObjectPtr<USceneComponent> Arena;

    UPROPERTY()
    TMap<FString, TObjectPtr<USceneComponent>> Parts;

    UPROPERTY()
    TMap<FString, TObjectPtr<UAnimSequence>> Clips;

    UPROPERTY()
    TArray<TObjectPtr<UMaterialInstanceDynamic>> Lamps;

    UPROPERTY()
    TArray<TObjectPtr<UMaterialInstanceDynamic>> Halos;

    UPROPERTY()
    TArray<TObjectPtr<UPointLightComponent>> Lights;

    TSharedPtr<FPondPose> HeroPose;
    TSharedPtr<FPondPose> HuskPose;
    double IdleSeconds = 0;
    bool LoadPond();
    bool MeasurePoses();
    bool Spring(const TSharedPtr<FJsonObject>& Scene);
    void Flicker(double Time);
    bool Place(const TSharedPtr<FJsonObject>& Row, const TSharedPtr<FJsonObject>& Objects);
    void Illuminate(FVector Towards, FColor Color, float Intensity, bool Shadows);

    bool bCapture = false;
    bool bRequestedShot = false;
    int32 Frames = 0;
};
