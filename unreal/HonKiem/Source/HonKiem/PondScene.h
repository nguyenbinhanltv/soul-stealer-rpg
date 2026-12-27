#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "PondScene.generated.h"

class UAnimSequence;
class UStaticMesh;
class UPondAudio;
class UMaterialInstanceDynamic;
class UMaterialInterface;
class UInstancedStaticMeshComponent;
class USceneCaptureComponent2D;
class USkeletalMesh;
class FPondPose;
class FPondMatch;
class FPondDesktop;
class FPondInk;
class FPondColors;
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
    bool MeasureNeutralLens() const { return bRoundCapture && !bWaveCapture && Frames == 89; }
    bool IsPreparing() const { return bPreparing; }
    const FPondInk* GetInk() const { return Ink.Get(); }
    bool HasSurface() const { return Desktop.IsValid(); }
    FPondDesktop* InterfaceView() const { return Desktop.Get(); }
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
    TObjectPtr<UPondAudio> Audio;

    UPROPERTY()
    TArray<TObjectPtr<UStaticMesh>> BladeForms;

    TSharedPtr<FPondInk> Ink;
    TSharedPtr<FPondColors> Colors;
    TSharedPtr<FPondMetrics> Metrics;
    TSharedPtr<FPondMatch> Match;
    TArray<TSharedPtr<FPondPose>> ExtraHusks;
    FPondPose* AddHusk();
    bool LoadWisp();
    FPondPose* AddWisp();
    UPROPERTY()
    TObjectPtr<USkeletalMesh> WispModel;
    UPROPERTY()
    TMap<FString, TObjectPtr<UAnimSequence>> WispClips;
    TArray<TSharedPtr<FPondPose>> Wisps;
    bool SetupMatch(const TSharedPtr<FJsonObject>& Objects);
    void RunMatch(double Dt);
    bool WaitForDrawables();
    TSharedPtr<FPondDesktop> Desktop;
    bool bPreparing = false;
    int32 StableFrames = 0;
    double WarmStart = 0;
    bool bWaveCapture = false;
    bool bRoundCapture = false;
    bool LoadWaveTape();
    void CheckWave();
    int32 TestRound = 0;
    int32 SavedTick = 0;
    TSharedPtr<FPondPose> HeroPose;
    TSharedPtr<FPondPose> HuskPose;
    double IdleSeconds = 0;
    bool LoadPond();
    bool MeasurePoses();
    UPROPERTY()
    TObjectPtr<UMaterialInstanceDynamic> Horizon;
    FVector DiscDirection = FVector(-.38, .165, -.92).GetSafeNormal();
    FVector2D DiscShape = FVector2D(.99905, 1);
    bool MakeSky();
    UPROPERTY()
    TObjectPtr<UMaterialInstanceDynamic> Film;
    UPROPERTY()
    TObjectPtr<UMaterialInstanceDynamic> Paper;
    float Hurt = 0.f, Drain = 0.f;
    bool PrepareFilm();
    void Grade(double Elapsed);
    UPROPERTY()
    TObjectPtr<USceneCaptureComponent2D> Reflection;
    UPROPERTY()
    TObjectPtr<UMaterialInstanceDynamic> ReflectingSheet;
    UPROPERTY()
    TObjectPtr<UMaterialInterface> PlainSheet;
    bool PrepareMirror(UStaticMeshComponent* Sheet);
    void Reflect(const FMinimalViewInfo& View, int32 Width, int32 Height);
    void MoveMoon(double Delta);
    UPROPERTY()
    TArray<TObjectPtr<UInstancedStaticMeshComponent>> Petals;
    bool AddPetals();
    void DriftPetals();
    bool PlantTrees();
    bool Spring(const TSharedPtr<FJsonObject>& Scene);
    void Flicker(double Time);
    bool Place(const TSharedPtr<FJsonObject>& Row, const TSharedPtr<FJsonObject>& Objects);
    void Illuminate(FVector Towards, FColor Color, float Intensity, bool Shadows);

    bool bCapture = false;
    bool bRequestedShot = false;
    int32 Frames = 0;
};
