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
    const bool Catch = FParse::Param(FCommandLine::Get(), TEXT("HonKiemBearTape"));
    const bool Ordeal = FParse::Param(FCommandLine::Get(), TEXT("HonKiemOrdeal"));
    const bool Counter = FParse::Param(FCommandLine::Get(), TEXT("HonKiemCounterTape"));
    if (int(Second) + int(Full) + int(Call) + int(Catch) + int(Ordeal) + int(Counter) > 1) return false;
    // Variants edit a private copy. The source tape stays untouched.
    if (Counter)
    {
        for (auto& Command : Match->Tape) Command = {};
        Match->Tape[0].Keys = hk::ToggleAuto;
        for (const int32 Tick : {345, 390}) Match->Tape[Tick - 1].Keys = hk::Slash;
    }
    if (Catch)
    {
        for (int32 I = 2615; I < 3102; ++I) Match->Tape[I] = {};
        for (const int32 Tick : {2830, 2936, 3093}) Match->Tape[Tick - 1].Keys = hk::Slash;
    }
    if (Call) Match->Tape[1956].Keys |= hk::Myriad;
    if (!Reader.Exhausted()) return false;
    if (Ordeal) return Match->StartLocal(FPondMatch::ELocalMode::Spring, true);
    Match->FirstWave = true;
    Match->WaveLimit = Second ? 2 : (Full || Call || Catch ? 3 : 1);
    return Match->Start(true);
}

void APondScene::CheckWave()
{
    const auto& R = Match->Round;
    if (Desktop && R.Tick > 0 && R.Tick % 15 == 0 && R.State == hk::RoundState::Playing)
        UE_LOG(LogTemp, Display, TEXT("Pond UI replay %d offer %d"), R.Tick, int(R.Gifts.Open));
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemCounterTape")))
    {
        for (const auto& Cue : Match->Cues)
        {
            const auto& E = Cue.Event;
            if (E.Type == hk::PondCue::Parry)
                UE_LOG(LogTemp, Display, TEXT("Pond counter %d foe %d side %d x %.9f z %.9f facing %.9f"),
                       Cue.Tick, E.Foe, int32(E.Value), E.X, E.Z, E.Facing);
        }
        if (R.State == hk::RoundState::Playing && R.Tick < 420 && Frames < 1200) return;
        const bool Passed = R.Tick == 420 && R.Kills == 2 && R.Points == 20 && R.Health == 110.5 &&
            R.DamageDealt == 345 && R.DamageTaken == 10 && R.Collected == 1 && R.ParrySide == 0 &&
            R.Random.State == 3023732001u && R.Random.Draws == 72 && Audio->CheckMix(this);
        UE_LOG(LogTemp, Display, TEXT("Pond counter trial %d passed %d"), R.Tick, int32(Passed));
        SetActorTickEnabled(false);
        FPlatformMisc::RequestExitWithStatus(false, Passed ? 0 : 1);
        return;
    }
    const bool Ordeal = Match->bFinishOrdeal;
    if (Match->WaveLimit == 3 || Ordeal)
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
            case PondCue::BoltCaught: Key = TEXT("boltCaught"); break;
            case PondCue::OrdealPassed: Key = TEXT("ordealPassed"); break;
            case PondCue::IntentReady: Key = TEXT("intentReady"); break;
            default: break;
            }
            if (Key) UE_LOG(LogTemp, Display, TEXT("Pond milestone %d %s"), Cue.Tick, Key);
        }
        if (R.State == hk::RoundState::Playing && R.Tick < 3600 && Frames < 8000) return;
        // Let the desktop present the recap after the clouds have cleared.
        if (Ordeal && Desktop && R.State == hk::RoundState::Victory && Match->EndSeconds < 1.7)
        {
            if (Match->EndSeconds >= 1.0 && SavedTick != R.Tick)
            {
                SavedTick = R.Tick;
                UE_LOG(LogTemp, Display, TEXT("Pond UI replay %d recap"), R.Tick);
            }
            return;
        }
        const bool Call = FParse::Param(FCommandLine::Get(), TEXT("HonKiemCallTape"));
        const bool Catch = FParse::Param(FCommandLine::Get(), TEXT("HonKiemBearTape"));
        struct FResult
        {
            int32 Kills, Points;
            double Health;
            int32 Souls, Blades;
            uint32 State, Draws;
            int32 Dealt, Taken, Charged;
        };
        const auto Goal = Ordeal ? FResult{71, 815, 130, 97, 4, 743663103u, 1262, 5079, 23, 0} :
            Call ? FResult{75, 860, 125.25, 100, 3, 1743993355u, 1354, 5478, 45, 0} :
            Catch ? FResult{77, 885, 136, 97, 4, 160616030u, 1393, 5603, 11, 11} :
                    FResult{77, 885, 130, 97, 4, 664569306u, 1405, 5603, 23, 0};
        const bool bAtEnd = Ordeal ?
            R.State == hk::RoundState::Victory && R.Tick == 3307 && R.Storm.Phase == hk::SpringOrdeal::Stage::Clear :
            R.State == hk::RoundState::Playing && R.Tick == 3600;
        const bool Passed = bAtEnd && Match->Session.Wave == 3 &&
            R.Kills == Goal.Kills && R.Points == Goal.Points && R.Health == Goal.Health &&
            R.Collected == Goal.Souls && int32(R.Pair->Blades.size()) == Goal.Blades && R.Laden == Goal.Charged &&
            R.Random.State == Goal.State && R.Random.Draws == Goal.Draws &&
            R.DamageDealt == Goal.Dealt && R.DamageTaken == Goal.Taken && Audio->CheckMix(this);
        if (Catch) UE_LOG(LogTemp, Display, TEXT("Pond laden %d"), R.Laden);
        UE_LOG(LogTemp, Display, TEXT("Pond full %s tick %d wave %d kills %d points %d hp %.2f souls %d fan %d rng %u draws %llu dealt %.0f taken %.0f passed %d"),
            Ordeal ? TEXT("ordeal") : Call ? TEXT("call") : Catch ? TEXT("bear") : TEXT("ordinary"),
            R.Tick, Match->Session.Wave, R.Kills, R.Points, R.Health, R.Collected,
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
