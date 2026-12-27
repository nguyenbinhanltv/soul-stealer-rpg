#include "HonKiemProbe.h"
#include "PondReplay.h"
#include "PondScene.h"
#include "PondController.h"
#include "PondHUD.h"
#include "Engine/World.h"

#include "DynamicRHI.h"
#include "Engine/Canvas.h"
#include "HAL/PlatformMisc.h"
#include "HAL/PlatformProperties.h"
#include "Misc/CommandLine.h"
#include "Misc/EngineVersion.h"
#include "Misc/Parse.h"
#include "Modules/ModuleManager.h"
#include "UnrealClient.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, HonKiem, "HonKiem");

AHonKiemProbeMode::AHonKiemProbeMode()
{
    DefaultPawnClass = nullptr;
    if (APondScene::Requested()) PlayerControllerClass = APondController::StaticClass();
    HUDClass = APondScene::Requested() ? APondHUD::StaticClass() : AHonKiemProbeHUD::StaticClass();
}

void AHonKiemProbeMode::StartPlay()
{
    Super::StartPlay();
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemReplayCapture")))
    {
        if (MeasureSpringReplay()) FPlatformMisc::RequestExit(false);
        else
        {
            UE_LOG(LogTemp, Error, TEXT("Spring replay failed. Check Saved/Diagnostics/U01 inputs."));
            FPlatformMisc::RequestExitWithStatus(false, 1);
        }
        return;
    }
#endif
    if (APondScene::Requested()) GetWorld()->SpawnActor<APondScene>();
}

void AHonKiemProbeHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas) return;

    if (Label.IsEmpty())
    {
#if !UE_BUILD_SHIPPING
        bCaptureProbe = FParse::Param(FCommandLine::Get(), TEXT("HonKiemProbeCapture"));
#endif
        Label = FString::Printf(TEXT("Hon Kiem  /  U02  /  %s  /  UE %s  /  %s"),
            ANSI_TO_TCHAR(FPlatformProperties::PlatformName()), *FEngineVersion::Current().ToString(EVersionComponent::Patch),
            GDynamicRHI ? GDynamicRHI->GetName() : TEXT("unknown"));
        UE_LOG(LogTemp, Display, TEXT("%s | first HUD draw"), *Label);
    }

    const float Width = Canvas->SizeX;
    const float Height = Canvas->SizeY;
    const float Scale = FMath::Clamp(Width / 900.0f, 0.75f, 3.0f);
    DrawRect(FLinearColor(0.015f, 0.025f, 0.035f), 0, 0, Width, Height);
    DrawRect(FLinearColor(0.95f, 0.23f, 0.06f), Width * 0.08f, Height * 0.45f, Width * 0.12f, 3 * Scale);
    DrawText(Label, FLinearColor::White, Width * 0.08f, Height * 0.5f, nullptr, Scale);

#if !UE_BUILD_SHIPPING
    if (bCaptureProbe && ++CaptureFrame >= 30 && !FScreenshotRequest::IsScreenshotRequested())
    {
        if (!bRequested)
        {
            FScreenshotRequest::RequestScreenshot(TEXT("HonKiemProbe.png"), false, true);
            UE_LOG(LogTemp, Display, TEXT("U02 screenshot requested %s"), *FScreenshotRequest::GetFilename());
            bRequested = true;
        }
        else
        {
            bCaptureProbe = false;
            FPlatformMisc::RequestExit(false);
        }
    }
#endif
}
