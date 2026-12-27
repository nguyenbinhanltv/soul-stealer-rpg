#include "PondScene.h"

#if !UE_BUILD_SHIPPING
#include "PondMatch.h"
#include "Sim/RunTape.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "UnrealClient.h"

bool APondScene::LoadWaveTape()
{
    const auto Path = FPaths::ProjectSavedDir() / TEXT("Diagnostics/U01/ordinary-12345.tape");
    TArray<uint8> Bytes;
    if (!FFileHelper::LoadFileToArray(Bytes, *Path) || Bytes.Num() != 7269) return false;
    hk::TapeReader Reader({Bytes.GetData(), static_cast<size_t>(Bytes.Num())}, 3600);
    const auto* Options = Reader.Start();
    if (!Options || !Options->AutoSlash || Options->Biome || Options->Arms) return false;
    bool Valid = true;
    for (int32 I = 0; I < 3600; ++I)
    {
        hk::Input Command;
        if (Reader.Next(Command, [&](int) { Valid = false; }) != hk::TapeResult::Step || !Valid) return false;
        Match->Tape.Add(Command);
    }
    Match->FirstWave = true;
    return Reader.Exhausted() && Match->Start(true);
}

void APondScene::CheckWave()
{
    const auto& R = Match->Round;
    if (R.State == hk::RoundState::Playing && R.Tick < 1100 && Frames < 2000)
    {
        if (R.Tick != SavedTick && (R.Tick == 340 || R.Tick == 690 || R.Tick == 990))
        {
            SavedTick = R.Tick;
            if (FApp::CanEverRender())
                FScreenshotRequest::RequestScreenshot(FString::Printf(TEXT("SpringAt%d-.png"), R.Tick), true, true);
        }
        return;
    }
    if (Match->EndSeconds < 0.7 && R.State == hk::RoundState::Victory) return;
    const bool Passed = R.State == hk::RoundState::Victory && R.Tick == 1059 && R.Kills == 32 &&
        R.Points == 345 && R.Health == 123 && R.Collected == 35 && R.Pair->Blades.size() == 4 &&
        R.Random.State == 3730415965u && R.Random.Draws == 532 && R.DamageDealt == 2112 && R.DamageTaken == 0;
    UE_LOG(LogTemp, Display, TEXT("Pond wave tick %d kills %d points %d hp %.0f souls %d fan %d rng %u draws %llu poses %d passed %d"),
        R.Tick, R.Kills, R.Points, R.Health, R.Collected, static_cast<int32>(R.Pair->Blades.size()), R.Random.State,
        static_cast<uint64>(R.Random.Draws), Match->Views.Num(), int32(Passed));
    SetActorTickEnabled(false);
    FPlatformMisc::RequestExitWithStatus(false, Passed ? 0 : 1);
}
#endif
