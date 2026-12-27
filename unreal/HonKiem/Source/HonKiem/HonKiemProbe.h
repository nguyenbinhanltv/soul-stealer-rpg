#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "HonKiemProbe.generated.h"

UCLASS()
class AHonKiemProbeMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    AHonKiemProbeMode();
    virtual void StartPlay() override;
};

UCLASS()
class AHonKiemProbeHUD : public AHUD
{
    GENERATED_BODY()

public:
    virtual void DrawHUD() override;

private:
    FString Label;
    int32 CaptureFrame = 0;
    bool bCaptureProbe = false;
    bool bRequested = false;
};
