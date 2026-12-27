#include "SchoolSlots.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/Crc.h"
#include "PlatformFeatures.h"
#include "SaveGameSystem.h"
#include "Serialization/MemoryReader.h"
#include "Serialization/MemoryWriter.h"

namespace hk::school
{
namespace
{
// Fixed-width primitives and bounded ASCII identifiers. Never deserialize
// object paths or allocate an array using an unchecked length from disk.
bool Pack(FArchive& Ar, Snapshot& S)
{
    auto Id = [&](std::string& Text)
    {
        uint8 N = static_cast<uint8>(Text.size());
        Ar << N;
        if (Ar.IsError() || N == 0 || N > 32) return false;
        if (Ar.IsLoading()) Text.resize(N);
        Ar.Serialize(Text.data(), N);
        return !Ar.IsError();
    };
    auto& P = S.State.Data;
    uint8 Effects = P.Effects, Last = P.Last.has_value();
    Ar << S.Revision << S.State.LastAward << P.Xp << P.Active << P.BestWave << Effects << Last;
    if (Ar.IsError() || Effects > 1 || Last > 1 || !S.Revision || S.State.LastAward > S.Revision) return false;
    P.Effects = Effects != 0;
    if (Last)
    {
        if (Ar.IsLoading()) P.Last.emplace();
        auto& R = *P.Last;
        Ar << R.Kills << R.Wave << R.Perfects << R.Flanks << R.Breaks << R.Cancels << R.Finishers << R.Gained;
    }
    for (auto& B : P.Presets)
    {
        uint8 Count = static_cast<uint8>(B.Skills.size());
        Ar << Count;
        if (Ar.IsError() || Count > SkillNames.size()) return false;
        if (Ar.IsLoading()) B.Skills.resize(Count);
        for (auto& Skill : B.Skills) if (!Id(Skill)) return false;
        if (!Id(B.Augment) || !Id(B.Weapon) || !Id(B.Charm)) return false;
    }
    return !Ar.IsError() && Valid(P);
}

constexpr uint8 Version = 1;
constexpr int32 MaxBytes = 2048;

std::optional<Snapshot> Decode(TArray<uint8>& Bytes, int32 Index)
{
    if (Bytes.Num() < 5 || Bytes.Num() > MaxBytes || Bytes[0] != Version) return std::nullopt;
    const int32 Size = Bytes.Num() - 4;
    const uint32 Calculated = FCrc::MemCrc32(Bytes.GetData(), Size);
    FMemoryReader Reader(Bytes, true);
    Reader.Seek(Size);
    uint32 Stored = 0;
    Reader << Stored;
    if (Calculated != Stored) return std::nullopt;
    Reader.Seek(1);
    Snapshot Value;
    if (!Pack(Reader, Value) || Reader.Tell() != Size ||
        static_cast<int32>(Value.Revision & 1) != Index) return std::nullopt;
    return Value;
}
}

std::optional<Snapshot> SchoolSlots::Read() const
{
    if (!IsInGameThread()) return std::nullopt;
    auto* Storage = IPlatformFeaturesModule::Get().GetSaveGameSystem();
    if (!Storage) return std::nullopt;
    using Status = ISaveGameSystem::ESaveExistsResult;
    std::optional<Snapshot> Best;
    bool Empty = true;
    for (int32 Index = 0; Index < 2; ++Index)
    {
        const FString Name = Slot(Index);
        const auto Found = Storage->DoesSaveGameExistWithResult(*Name, 0);
        if (Found == Status::DoesNotExist) continue;
        Empty = false;
        if (Found == Status::Corrupt) continue;
        TArray<uint8> Bytes;
        if (Found != Status::OK || !UGameplayStatics::LoadDataFromSlot(Bytes, Name, 0)) return std::nullopt;
        if (Bytes.Num() && Bytes[0] > Version) return std::nullopt;
        const auto Candidate = Decode(Bytes, Index);
        if (Candidate && (!Best || Candidate->Revision > Best->Revision)) Best = Candidate;
    }
    if (Empty) return Snapshot{};
    return Best;
}

std::optional<Snapshot> SchoolSlots::Commit(const Snapshot& Current, const Ledger& Next) const
{
    if (!Valid(Next.Data) || Current.Revision == MAX_uint64 || Read() != Current) return std::nullopt;
    Snapshot Value{Next, Current.Revision + 1};
    TArray<uint8> Bytes;
    FMemoryWriter Writer(Bytes, true);
    uint8 Format = Version;
    Writer << Format;
    if (!Pack(Writer, Value)) return std::nullopt;
    uint32 Check = FCrc::MemCrc32(Bytes.GetData(), Bytes.Num());
    Writer << Check;
    Writer.Close();
    const int32 Index = static_cast<int32>(Value.Revision & 1);
    if (Writer.IsError() || Decode(Bytes, Index) != Value ||
        !UGameplayStatics::SaveDataToSlot(Bytes, Slot(Index), 0)) return std::nullopt;
    const auto Verified = Read();
    return Verified == Value ? Verified : std::nullopt;
}

std::optional<Snapshot> SchoolSlots::Import(const Snapshot& Current, const Profile& Preview) const
{
    return Commit(Current, Ledger{Preview, Current.State.LastAward});
}

std::optional<Snapshot> SchoolSlots::Award(const Snapshot& Current, uint64 Run, Result Stats, int BossKills) const
{
    const auto Next = PrepareAward(Current.State, Run, Stats, BossKills);
    return Next ? Commit(Current, *Next) : std::nullopt;
}
}
