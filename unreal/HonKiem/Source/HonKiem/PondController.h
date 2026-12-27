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
    virtual bool InputTouch(FInputDeviceId Device, uint32 Handle, ETouchType::Type Type, const FVector2D& Where,
                            float Force, uint32 PadIndex, uint64 Timestamp) override;
    virtual bool InputKey(const FInputKeyEventArgs& Params) override;

private:
    FPondMatch* Playing() const;
    bool MenuPress(FPondMatch& Game, FVector2D At);
    bool TestTouch(FPondMatch& Game);
    void ChangeMode(FPondMatch& Game);
    void ContinueGame(FPondMatch& Game);
    void ResetControls();
    void Suspend();
    void ReadControls(FPondMatch& Match);
    void DeviceChanged(EInputDeviceConnectionState State, FPlatformUserId User, FInputDeviceId Device);

    TSet<FKey> Down;
    FVector2D Stick = FVector2D::ZeroVector;
    FInputDeviceId Pad = INPUTDEVICEID_NONE;
};
