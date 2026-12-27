#pragma once

#include "CoreMinimal.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"

struct FKey;
class APondController;
class FPondMatch;
class FPondSurface;
class FPondPicture;
class FJsonObject;
class UPondAudio;

// Game-thread side of the offline desktop UI. It never advances a simulation tick.
class FPondDesktop
{
public:
    explicit FPondDesktop(TSharedPtr<FPondSurface> In, bool bMeasure)
        : Surface(MoveTemp(In)), bProbe(bMeasure) {}
    bool Poll(APondController& Controls, FPondMatch& Match, UPondAudio& Audio);
    void Present(const FPondMatch& Match, double Delta);
    void Pad(const FKey& Key);
    void InputDevice(FInputDeviceId Device);
    bool Ready() const { return bReady; }

private:
    TSharedPtr<FPondSurface> Surface;
    TSharedPtr<FPondPicture> Capture;
    FInputDeviceId ActivePad = INPUTDEVICEID_NONE;
    bool bProbe, bReady = false, bAutomatic = true;
    TSharedPtr<FJsonObject> Practice;
    TArray<TSharedPtr<class FJsonValue>> PracticeFrames;
    void RecordPractice(const FPondMatch& Match);
    void ExportPractice(const FJsonObject& Request, const FPondMatch& Match);
    FString Screen;
    double NextHud = 0, LabelTime = 0;
    bool bOffer = false;
    bool bBellShown = false;
    bool bAutoPending = false;
    void Announce(const FPondMatch& Match);
    bool bDebug = false;
    double SampleTime = 0;
    int32 Frames = 0;
    void Settings(const FJsonObject& Data, APondController& Controls, FPondMatch& Match, UPondAudio& Audio);
    void Hud(const FPondMatch& Match, const TSharedRef<FJsonObject>& Patch);
#if !UE_BUILD_SHIPPING
    double TestStart = 0;
    int32 Stage = 0;
    void Exercise(const FPondMatch& Match, APondController& Controls);
#endif
};
