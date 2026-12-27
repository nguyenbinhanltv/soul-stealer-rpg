#pragma once

#include "CoreMinimal.h"

class FPondSurface;
class FViewport;

// A single, explicitly requested capture while the game is paused.
class FPondPicture : public TSharedFromThis<FPondPicture>
{
public:
    ~FPondPicture();
    void Save(FViewport* View, const TSharedPtr<FPondSurface>& Host, int32 Request, int32 Wave, const FString& Seal);
    void Poll();
    bool Busy() const { return Handle.IsValid(); }

private:
    TWeakPtr<FPondSurface> Surface;
    FDelegateHandle Handle;
    int32 Ticket = 0, WaveNumber = 0;
    double Started = 0;
    FIntPoint Wanted = FIntPoint::ZeroValue;
    TArray<FColor> Overlay;

    bool Prepare(const FString& Seal);
    void Captured(int32 Width, int32 Height, const TArray<FColor>& Pixels);
    void Finish(bool Saved);
};
