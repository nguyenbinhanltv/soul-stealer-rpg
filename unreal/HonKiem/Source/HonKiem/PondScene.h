#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "PondScene.generated.h"

class UAnimSequence;
class UPondAudio;
class UMaterialInstanceDynamic;
class UPointLightComponent;
class FPondPose;
class FPondMatch;
class FPondInk;
class FPondMetrics;
class FJsonObject;

UCLASS()
class APondScene : public AActor
{
    GENERATED_BODY()

public:
    APondScene();
    static bool Requested();
    bool AcceptsInput() const { return Match.IsValid() && !bPreparing && !bRoundCapture && !Metrics; }
    bool IsPreparing() const { return bPreparing; }
    const FPondInk* GetInk() const { return Ink.Get(); }
    FPondMatch* GetMatch() const { return Match.Get(); }
    FVector WorldPoint(const FVector& Local) const;
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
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

    UPROPERTY()
    TObjectPtr<UPondAudio> Audio;

    TSharedPtr<FPondInk> Ink;
    TSharedPtr<FPondMetrics> Metrics;
    TSharedPtr<FPondMatch> Match;
    TSharedPtr<FPondPose> SecondHusk;
    bool SetupMatch(const TSharedPtr<FJsonObject>& Objects);
    void RunMatch(double Dt);
    bool WaitForDrawables();
    bool bPreparing = false;
    int32 StableFrames = 0;
    double WarmStart = 0;
    bool bRoundCapture = false;
    int32 TestRound = 0;
    int32 SavedTick = 0;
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
