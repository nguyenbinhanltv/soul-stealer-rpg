#pragma once

#include "CoreMinimal.h"

class UGameViewportClient;

// UI is a view of the native match. Only serialized commands cross to the game thread.
class FPondSurface
{
public:
    virtual ~FPondSurface() = default;
    virtual void Script(const FString& JS) = 0;
    virtual bool Receive(FString& Data) = 0;
    virtual void Focus() = 0;
#if !UE_BUILD_SHIPPING
    virtual void Capture(const FString& Name) = 0;
    virtual void Key(int32 Code, TCHAR Character, bool bPressed) = 0;
    virtual void Click(double X, double Y) = 0;
#endif
#if PLATFORM_MAC
    static TSharedPtr<FPondSurface> Open(UGameViewportClient* Viewport, bool bProbe);
#endif
};
