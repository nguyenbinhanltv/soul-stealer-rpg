#include "HonKiemProbe.h"

#include "Engine/Canvas.h"
#include "HAL/PlatformProperties.h"
#include "Misc/EngineVersion.h"
#include "Modules/ModuleManager.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, HonKiem, "HonKiem");

AHonKiemProbeMode::AHonKiemProbeMode()
{
    DefaultPawnClass = nullptr;
    HUDClass = AHonKiemProbeHUD::StaticClass();
}

void AHonKiemProbeHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas) return;

    if (Label.IsEmpty())
    {
        Label = FString::Printf(TEXT("Hon Kiem  /  U02  /  %s  /  UE %s"),
            FPlatformProperties::PlatformName(), *FEngineVersion::Current().ToString(EVersionComponent::Patch));
        UE_LOG(LogTemp, Display, TEXT("%s | first HUD draw"), *Label);
    }

    const float Width = Canvas->SizeX;
    const float Height = Canvas->SizeY;
    const float Scale = FMath::Clamp(Width / 900.0f, 0.75f, 3.0f);
    DrawRect(FLinearColor(0.015f, 0.025f, 0.035f), 0, 0, Width, Height);
    DrawRect(FLinearColor(0.95f, 0.23f, 0.06f), Width * 0.08f, Height * 0.45f, Width * 0.12f, 3 * Scale);
    DrawText(Label, FLinearColor::White, Width * 0.08f, Height * 0.5f, nullptr, Scale);
}
