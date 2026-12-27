#include "PondScene.h"

#if !UE_BUILD_SHIPPING
#include "PondMatch.h"
#include "PondAudio.h"
#include "PondPose.h"
#include "Misc/CommandLine.h"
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
    const bool Second = FParse::Param(FCommandLine::Get(), TEXT("HonKiemSecondWave"));
    const bool Full = FParse::Param(FCommandLine::Get(), TEXT("HonKiemFullTape"));
    const bool Call = FParse::Param(FCommandLine::Get(), TEXT("HonKiemCallTape"));
    if (int(Second) + int(Full) + int(Call) > 1) return false;
    // The optional variant changes one input on a private copy. The source tape stays untouched.
    if (Call) Match->Tape[1956].Keys |= hk::Myriad;
    Match->FirstWave = true;
    Match->WaveLimit = Full || Call ? 3 : Second ? 2 : 1;
    return Reader.Exhausted() && Match->Start(true);
}

void APondScene::CheckWave()
{
    const auto& R = Match->Round;
    if (Desktop && R.Tick > 0 && R.Tick % 15 == 0 && R.State == hk::RoundState::Playing)
        UE_LOG(LogTemp, Display, TEXT("Pond UI replay %d offer %d"), R.Tick, int(R.Gifts.Open));
    if (Match->WaveLimit == 3)
    {
        for (const auto& Cue : Match->Cues)
        {
            using hk::PondCue;
            const auto Type = Cue.Event.Type;
            const TCHAR* Key = nullptr;
            switch (Type)
            {
            case PondCue::MyriadStart: Key = TEXT("myriad"); break;
            case PondCue::MyriadRise: Key = TEXT("myriadRise"); break;
            case PondCue::MyriadGather: Key = TEXT("myriadGather"); break;
            case PondCue::MyriadFall: Key = TEXT("myriadFall"); break;
            case PondCue::WaveStart: Key = TEXT("waveStart"); break;
            case PondCue::WaveClear: Key = TEXT("waveClear"); break;
            case PondCue::Ordeal: Key = TEXT("ordeal"); break;
            case PondCue::Skyfall: Key = TEXT("skyfall"); break;
            case PondCue::OrdealPassed: Key = TEXT("ordealPassed"); break;
            case PondCue::IntentReady: Key = TEXT("intentReady"); break;
            default: break;
            }
            if (Key) UE_LOG(LogTemp, Display, TEXT("Pond milestone %d %s"), Cue.Tick, Key);
        }
        if (R.State == hk::RoundState::Playing && R.Tick < 3600 && Frames < 8000) return;
        const bool Call = FParse::Param(FCommandLine::Get(), TEXT("HonKiemCallTape"));
        const bool Passed = R.State == hk::RoundState::Playing && Match->Session.Wave == 3 && R.Tick == 3600 &&
            R.Kills == (Call ? 75 : 77) && R.Points == (Call ? 860 : 885) && R.Health == (Call ? 125.25 : 130.) &&
            R.Collected == (Call ? 100 : 97) && R.Pair->Blades.size() == (Call ? 3u : 4u) &&
            R.Random.State == (Call ? 1743993355u : 664569306u) && R.Random.Draws == (Call ? 1354u : 1405u) &&
            R.DamageDealt == (Call ? 5478 : 5603) && R.DamageTaken == (Call ? 45 : 23) && Audio->CheckMix(this);
        UE_LOG(LogTemp, Display, TEXT("Pond full %s tick %d wave %d kills %d points %d hp %.2f souls %d fan %d rng %u draws %llu dealt %.0f taken %.0f passed %d"),
            Call ? TEXT("call") : TEXT("ordinary"), R.Tick, Match->Session.Wave, R.Kills, R.Points, R.Health, R.Collected,
            int32(R.Pair->Blades.size()), R.Random.State, uint64(R.Random.Draws), R.DamageDealt, R.DamageTaken, int32(Passed));
        SetActorTickEnabled(false);
        FPlatformMisc::RequestExitWithStatus(false, Passed ? 0 : 1);
        return;
    }
    if (Match->WaveLimit == 2)
    {
        for (const auto& Cue : Match->Cues)
        {
            const auto Type = Cue.Event.Type;
            if (Type == hk::PondCue::BoltWindup || Type == hk::PondCue::BoltAttack)
            {
                const int32 I = Match->Views.IndexOfByPredicate([&](const auto& V) { return V.Id == Cue.Event.Foe; });
                const bool Wisp = I != INDEX_NONE && Match->Foes[I]->IsWisp();
                UE_LOG(LogTemp, Display, TEXT("Pond ranged %s tick %d foe %d rig %d"),
                    Type == hk::PondCue::BoltAttack ? TEXT("bolt") : TEXT("windup"), Cue.Tick, Cue.Event.Foe, int(Wisp));
            }
            if (Type == hk::PondCue::Turned || Type == hk::PondCue::PlayerHit)
                UE_LOG(LogTemp, Display, TEXT("Pond ranged %s tick %d"),
                    Type == hk::PondCue::Turned ? TEXT("deflect") : TEXT("hit"), Cue.Tick);
        }
        if (R.State == hk::RoundState::Playing && R.Tick < 2700 && Frames < 5200)
        {
            if (R.Tick != SavedTick && (R.Tick == 1135 || R.Tick == 1585 || R.Tick == 1722 ||
                R.Tick == 1749 || R.Tick == 1762 || R.Tick == 2220 || R.Tick == 2417))
            {
                SavedTick = R.Tick;
                if (FApp::CanEverRender())
                    FScreenshotRequest::RequestScreenshot(FString::Printf(TEXT("SpringAt%d-.png"), R.Tick), true, true);
            }
            return;
        }
        if (Match->EndSeconds < .7 && R.State == hk::RoundState::Victory) return;
        const bool Passed = Audio->CheckMix(this) && R.State == hk::RoundState::Victory && R.Tick == 2615 && R.Kills == 71 &&
            R.Points == 815 && R.Health == 129.5 && R.Collected == 90 && R.Pair->Blades.size() == 4 &&
            R.Random.State == 1375498773u && R.Random.Draws == 1260 && R.DamageDealt == 5079 &&
            R.DamageTaken == 11 && Wisps.Num() >= 2;
        UE_LOG(LogTemp, Display, TEXT("Pond wave tick %d kills %d points %d hp %.1f souls %d fan %d rng %u draws %llu wisps %d passed %d"),
            R.Tick, R.Kills, R.Points, R.Health, R.Collected, static_cast<int32>(R.Pair->Blades.size()), R.Random.State,
            static_cast<uint64>(R.Random.Draws), Wisps.Num(), int32(Passed));
        SetActorTickEnabled(false);
        FPlatformMisc::RequestExitWithStatus(false, Passed ? 0 : 1);
        return;
    }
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
    const bool Passed = Audio->CheckMix(this) && R.State == hk::RoundState::Victory && R.Tick == 1059 && R.Kills == 32 &&
        R.Points == 345 && R.Health == 123 && R.Collected == 35 && R.Pair->Blades.size() == 4 &&
        R.Random.State == 3730415965u && R.Random.Draws == 532 && R.DamageDealt == 2112 && R.DamageTaken == 0;
    UE_LOG(LogTemp, Display, TEXT("Pond wave tick %d kills %d points %d hp %.0f souls %d fan %d rng %u draws %llu poses %d passed %d"),
        R.Tick, R.Kills, R.Points, R.Health, R.Collected, static_cast<int32>(R.Pair->Blades.size()), R.Random.State,
        static_cast<uint64>(R.Random.Draws), Match->Views.Num(), int32(Passed));
    SetActorTickEnabled(false);
    FPlatformMisc::RequestExitWithStatus(false, Passed ? 0 : 1);
}
#endif
