#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "Sim/PondMenuPad.h"
#include "PondController.generated.h"

class FPondMatch;
class FPondDesktop;
class FJsonObject;

UCLASS()
class APondController : public APlayerController
{
    GENERATED_BODY()

public:
    bool TestControls();
    void ResetControls();
    void PollMenuPad(FPondDesktop& View, FPondMatch& Match, double Seconds);
    void BindDesktop(const FJsonObject& Map);
    void SetPointer(FPondMatch& Game, int32 Buttons);
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    virtual void FlushPressedKeys() override;
    virtual bool InputTouch(FTouchId TouchId, ETouchType::Type Type, const FVector2D& Where,
                            float Force, uint64 Timestamp) override;
    virtual bool InputKey(const FInputKeyEventArgs& Params) override;

private:
    FPondMatch* Playing() const;
    bool MenuPress(FPondMatch& Game, FVector2D At);
    bool TestTouch(FPondMatch& Game);
    void ChangeMode(FPondMatch& Game);
    void ContinueGame(FPondMatch& Game);
    void Suspend();
    void ReadControls(FPondMatch& Match);
    void DeviceChanged(EInputDeviceConnectionState State, FPlatformUserId User, FInputDeviceId Device);

    FKey Logical(FKey Key) const;
    TMap<FKey, FKey> Bindings;
    TSet<FKey> Down;
    // Analogue triggers keep reporting while held across a menu transition.
    TSet<FKey> CarriedTriggers;
    hk::PondMenuPad MenuPad;
    void MenuKey(FPondDesktop& View, const FInputKeyEventArgs& Params, bool Pressed);
    FVector2D Stick = FVector2D::ZeroVector;
    FInputDeviceId Pad = INPUTDEVICEID_NONE;
};
