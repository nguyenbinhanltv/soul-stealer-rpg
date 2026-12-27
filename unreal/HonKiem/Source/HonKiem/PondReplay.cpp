#include "PondReplay.h"

#if !UE_BUILD_SHIPPING
#include "Sim/SpringReplay.h"
#include "HAL/FileManager.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

namespace
{
bool SaveSchedule(const FString& Root, const TArray<uint8>& Tape, const TArray<uint8>& Wall,
                  const TCHAR* Name, int32 Hz)
{
    const bool Variable = Hz == 0;
    const bool Hitch = Hz < 0;
    hk::SpringReplay Playback({Tape.GetData(), static_cast<size_t>(Tape.Num())});
    FString Trace;
    Trace.Reserve(800000);
    int32 Count = 0;
    const auto& Sim = Playback.Run.Combat;
    while (Playback.Valid && !Playback.Done() && Count < 20000)
    {
        double Dt;
        if (Variable)
        {
            if (Count >= Wall.Num() / 8) return false;
            static_assert(PLATFORM_LITTLE_ENDIAN && sizeof(double) == 8);
            FMemory::Memcpy(&Dt, Wall.GetData() + Count * 8, 8);
        }
        else Dt = Hitch ? (Count == 100 ? 0.15 : hk::TickSeconds) : 1.0 / Hz;
        const int32 From = Sim.Tick;
        const auto Step = Playback.Advance(Dt);
        Trace += FString::Printf(TEXT("%.17g %d %d %.17g %.17g %.17g\n"), Step.Dt, From, Sim.Tick,
            Playback.Clock.Hitstop, Step.Alpha, Step.FoeAlpha);
        ++Count;
    }
    if (!Playback.Done() || (Variable && Count != Wall.Num() / 8) ||
        Sim.Random.Draws != 1405 || Sim.Random.State != 664569306 || Sim.Kills != 77 ||
        Sim.Health != 130 || Sim.Points != 885 || Sim.Collected != 97 ||
        Sim.DamageTaken != 23 || Sim.DamageDealt != 5603 || Playback.Run.Wave != 3) return false;
    if (!FFileHelper::SaveStringToFile(Trace, *(Root / (FString(Name) + TEXT(".frames"))),
        FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)) return false;
    UE_LOG(LogTemp, Display, TEXT("Spring schedule %s frames %d tick %d rng %u draws %llu kills %d points %d"),
           Name, Count, Sim.Tick, Sim.Random.State, static_cast<uint64>(Sim.Random.Draws), Sim.Kills, Sim.Points);
    return true;
}
}

bool MeasureSpringReplay()
{
    const auto Base = FPaths::ProjectSavedDir() / TEXT("Diagnostics");
    const auto Input = Base / TEXT("U01");
    const auto Source = Input / TEXT("ordinary-12345.tape");
    const auto Elapsed = Input / TEXT("wall.f64");
    auto& Files = IFileManager::Get();
    TArray<uint8> Tape, Wall;
    if (Files.FileSize(*Source) != 7269 || !FFileHelper::LoadFileToArray(Tape, *Source)) return false;
    if (Files.FileExists(*Elapsed))
    {
        const auto Size = Files.FileSize(*Elapsed);
        if (Size <= 0 || Size > 160000 || Size % 8 || !FFileHelper::LoadFileToArray(Wall, *Elapsed)) return false;
    }
    const auto Id = FString::Printf(TEXT("Spring-%s"), *FGuid::NewGuid().ToString(EGuidFormats::Digits));
    const auto Root = Base / Id;
    if (!Files.MakeDirectory(*Root, true) ||
        !FFileHelper::SaveArrayToFile(Tape, *(Root / TEXT("input.tape"))) ||
        !SaveSchedule(Root, Tape, Wall, TEXT("30"), 30) ||
        !SaveSchedule(Root, Tape, Wall, TEXT("60"), 60) ||
        !SaveSchedule(Root, Tape, Wall, TEXT("120"), 120) ||
        !SaveSchedule(Root, Tape, Wall, TEXT("hitch"), -1)) return false;
    if (!Wall.IsEmpty() && (!FFileHelper::SaveArrayToFile(Wall, *(Root / TEXT("wall.f64"))) ||
                            !SaveSchedule(Root, Tape, Wall, TEXT("wall"), 0))) return false;
    UE_LOG(LogTemp, Display, TEXT("Spring replay capture complete %s"), *Id);
    return true;
}
#endif
