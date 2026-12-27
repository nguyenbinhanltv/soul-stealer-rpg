#pragma once

#include "CoreMinimal.h"
#include "UObject/Object.h"
#include "PondAudio.generated.h"

class APondScene;
class FPondMatch;
class UAudioComponent;
class USoundWave;

struct FPondClip
{
    FName Sound;
    double Gain, Rate, Rest, Vary;
    bool bVital, bLocal;
};

struct FPondNote
{
    double Due;
    FName Sound;
    float Volume, Pitch;
    int32 Tick;
};

// Consume each published batch once. No writes to gameplay, animation or run RNG.
UCLASS()
class UPondAudio : public UObject
{
    GENERATED_BODY()
public:
    bool Load(APondScene* Scene);
    void Update(APondScene* Scene, const FPondMatch& Match);
    void Stop();
    void SetLevel(float Value);
    bool CheckMix(APondScene* Scene);
private:
    float Level = 1;
    UPROPERTY()
    TMap<FName, TObjectPtr<USoundWave>> Waves;
    UPROPERTY()
    TArray<TObjectPtr<UAudioComponent>> Voices;

    TMap<FName, FPondClip> Bank;
    TMap<FName, double> Last;
    TArray<double> Scale;
    TArray<FPondNote> Queue;
    FRandomStream Variation{9173};
    double LastSoul = -1;
    int32 Step = 0, LastTick = 0, Played = 0;
    bool bMeasure = false;
    UAudioComponent* Voice(APondScene* Scene, USoundWave* Wave);
};
