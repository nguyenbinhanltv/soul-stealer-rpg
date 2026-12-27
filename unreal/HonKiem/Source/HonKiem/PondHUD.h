#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "Sim/PondBar.h"
#include "PondHUD.generated.h"

class APondScene;
class FPondMatch;
class UFont;

UCLASS()
class APondHUD : public AHUD
{
    GENERATED_BODY()

public:
    virtual void DrawHUD() override;

private:
    UPROPERTY()
    TObjectPtr<UFont> DisplayFace;
    UPROPERTY()
    TObjectPtr<UFont> BodyFace;
    TMap<int32, hk::PondBar> Bars;
    double BarClock = 0;
    bool Tried = false;
    float Unit = 1, Left = 0, Right = 0, Top = 0, Bottom = 0, Middle = 0;
    bool Fonts();
    void Label(const FString& Text, float X, float Y, float Size, const FLinearColor& Color,
               bool Display = false, bool Center = false);
    void Gauge(float X, float Y, float Width, float Height, double Part, const FLinearColor& Tint);
    void Menu(const FPondMatch& Match);
    void Thumbs(const FPondMatch& Match);
    void Vitals(const FPondMatch& Match);
    void Targets(const APondScene& Scene, const FPondMatch& Match);
};
