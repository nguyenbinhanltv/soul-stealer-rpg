#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "PondController.generated.h"

class FPondMatch;

UCLASS()
class APondController : public APlayerController
{
    GENERATED_BODY()

public:
    bool TestControls();
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    virtual void FlushPressedKeys() override;
    virtual bool InputKey(const FInputKeyEventArgs& Params) override;

private:
    FPondMatch* Playing() const;
    void ResetControls();
    void Suspend();
    void ReadControls(FPondMatch& Match);
    void DeviceChanged(EInputDeviceConnectionState State, FPlatformUserId User, FInputDeviceId Device);

    TSet<FKey> Down;
    FVector2D Stick = FVector2D::ZeroVector;
    FInputDeviceId Pad = INPUTDEVICEID_NONE;
};
