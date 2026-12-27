#include "PondMetrics.h"

#if !UE_BUILD_SHIPPING
#include "PondMatch.h"
#include "DynamicRHI.h"
#include "Engine/World.h"
#include "HAL/FileManager.h"
#include "HAL/IConsoleManager.h"
#include "HAL/PlatformMemory.h"
#include "HAL/PlatformTime.h"
#include "Misc/App.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "RHIStats.h"
#include "RenderTimer.h"

#if PLATFORM_MAC
int64 PondMetalAllocations();
#endif

bool FPondMetrics::Begin()
{
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemSmoke")))
    {
        Warmup = 2;
        Duration = 36;
    }
    if (!FApp::CanEverRender() || !GDynamicRHI) return false;
    bTravel = FParse::Param(FCommandLine::Get(), TEXT("HonKiemTravel"));
    if (bTravel) return Duration == 600;
    Rows.Reserve(static_cast<int32>((Warmup + Duration) * 150));
    return true;
}

// Start on Entry, then require 20 distinct replacements. The weak handle must
// not keep the old map alive. This diagnostic runs in a fresh Development process.
FPondMetrics::Result FPondMetrics::Travel(const FPondMatch& Game, UWorld* World, int32 Width, int32 Height)
{
    static TWeakObjectPtr<UWorld> Previous;
    static int32 Index = 0;
    static double RequestedAt = 0;
    static FIntPoint View;
    if (!World || Width <= 0 || Height <= 0 || Game.Paused || Game.Intro ||
        World->GetMapName() != TEXT("Entry")) return Result::Failed;
    const double Now = FPlatformTime::Seconds();
    if (Start == 0)
    {
        if (Index == 0) View = FIntPoint(Width, Height);
        if (Previous.IsValid() || Game.Round.Tick > 5) return Result::Failed;
        Previous = World;
        Start = Now;
        UE_LOG(LogTemp, Display, TEXT("Pond travel ready %d wait %.5f size %dx%d"),
               Index, Index ? Now - RequestedAt : Now - GStartTime, Width, Height);
    }
    if (Previous.Get() != World || View != FIntPoint(Width, Height) || Now - Start > 90) return Result::Failed;
    if (Game.Round.State == hk::RoundState::Playing) return Result::Continue;
    if (Game.Round.State != hk::RoundState::Victory || Game.Round.Tick != 268 ||
        Game.Round.Kills != 2 || Game.Round.Collected != 3) return Result::Failed;
    if (Game.EndSeconds < 2.0) return Result::Continue;
    const auto Bytes = FPlatformMemory::GetStats().UsedPhysical;
    UE_LOG(LogTemp, Display, TEXT("Pond travel settled %d tick %d process %llu"),
           Index, Game.Round.Tick, static_cast<unsigned long long>(Bytes));
    if (Index == 20)
    {
        UE_LOG(LogTemp, Display, TEXT("Pond travel complete"));
        return Result::Complete;
    }
    ++Index;
    RequestedAt = FPlatformTime::Seconds();
    return Result::Reload;
}

FPondMetrics::Result FPondMetrics::Record(FPondMatch& Game, int32 Width, int32 Height, UWorld* World)
{
    if (bTravel) return Travel(Game, World, Width, Height);
    const double Now = FPlatformTime::Seconds();
    if (Rows.IsEmpty())
    {
        const auto Get = [](const TCHAR* Name) {
            const auto* Value = IConsoleManager::Get().FindConsoleVariable(Name);
            return Value ? Value->GetFloat() : -1.f;
        };
        UE_LOG(LogTemp, Display, TEXT("Pond workload warm %.0f run %.0f RHI %s screen %.2f secondary %.2f dynamic %.0f cap %.2f vsync %.0f"),
               Warmup, Duration, GDynamicRHI->GetName(), Get(TEXT("r.ScreenPercentage")),
               Get(TEXT("r.SecondaryScreenPercentage.GameViewport")), Get(TEXT("r.DynamicRes.OperationMode")),
               Get(TEXT("t.MaxFPS")), Get(TEXT("r.VSync")));
        Start = Now;
        UE_LOG(LogTemp, Display, TEXT("Pond workload first sample %.4f s %dx%d"), Start - GStartTime, Width, Height);
    }
    else
    {
        // A frame ends on the next game tick. Render and GPU counters are
        // asynchronous and are used for distributions only, never input latency.
        auto& Previous = Rows.Last();
        Previous.FrameMs = static_cast<float>((Now - Last) * 1000);
        Previous.GameMs = FPlatformTime::ToMilliseconds(GGameThreadTime);
        Previous.RenderMs = FPlatformTime::ToMilliseconds(GRenderThreadTime);
        Previous.GPUMs = FPlatformTime::ToMilliseconds(RHIGetGPUFrameCycles());
        Previous.Draws = GNumDrawCallsRHI[0];
        Previous.Primitives = GNumPrimitivesDrawnRHI[0];
    }
    if (Game.Paused || Game.Intro || Width <= 0 || Height <= 0 || Rows.Num() >= 500000) return Result::Failed;
    if (Now - Start >= Warmup + Duration) return Write() ? Result::Complete : Result::Failed;

    Last = Now;
    FSample& S = Rows.AddDefaulted_GetRef();
    S.Time = Now - Start;
    S.Width = Width;
    S.Height = Height;
    S.Match = Round;
    S.Tick = Game.Round.Tick;
    for (const auto& Cue : Game.Cues) if (Cue.Event.Type == hk::PondCue::VolleyLaunch) ++S.Casts;
    if (S.Time >= NextMemory)
    {
        S.Process = static_cast<int64>(FPlatformMemory::GetStats().UsedPhysical);
        FTextureMemoryStats Memory;
        RHIGetTextureMemoryStats(Memory);
        S.Textures = static_cast<int64>(Memory.StreamingMemorySize + Memory.NonStreamingMemorySize);
#if PLATFORM_MAC
        S.Metal = PondMetalAllocations();
#endif
        NextMemory = S.Time + 1;
    }
    if (Game.Round.State == hk::RoundState::Playing) return Result::Continue;
    const bool Win = Automatic();
    if (Game.Round.State != (Win ? hk::RoundState::Victory : hk::RoundState::Defeat) ||
        S.Tick != (Win ? 268 : 1178) || Game.Round.Kills != (Win ? 2 : 0) ||
        Game.Round.Collected != (Win ? 3 : 0)) return Result::Failed;
    if (Game.EndSeconds < (Win ? 0.6 : 1.8)) return Result::Continue;
    ++Round;
    if (!Game.Start(Automatic())) return Result::Failed;
    return Result::Continue;
}

bool FPondMetrics::Write() const
{
    if (Round == 0) return false;
    const auto Folder = FPaths::ProjectSavedDir() / TEXT("Diagnostics");
    IFileManager::Get().MakeDirectory(*Folder, true);
    const auto Name = FString::Printf(TEXT("Workload-%s.csv"), *FGuid::NewGuid().ToString(EGuidFormats::Digits));
    FString CSV(TEXT("elapsed_s,frame_ms,game_ms,render_ms,gpu_ms,draws,primitives,round,tick,cast,width,height,process_B,textures_B,metal_B\n"));
    CSV.Reserve(Rows.Num() * 100);
    for (const FSample& S : Rows)
    {
        CSV += FString::Printf(TEXT("%.6f,%.5f,%.5f,%.5f,%.5f,%d,%d,%d,%d,%d,%d,%d,%lld,%lld,%lld\n"),
            S.Time, S.FrameMs, S.GameMs, S.RenderMs, S.GPUMs, S.Draws, S.Primitives,
            S.Match, S.Tick, S.Casts, S.Width, S.Height, S.Process, S.Textures, S.Metal);
    }
    if (!FFileHelper::SaveStringToFile(CSV, *(Folder / Name), FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM))
        return false;
    UE_LOG(LogTemp, Display, TEXT("Pond workload complete frames %d rounds %d %s"), Rows.Num(), Round, *Name);
    return true;
}
#endif
