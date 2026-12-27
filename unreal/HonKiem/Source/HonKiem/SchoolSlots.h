#pragma once

#include "CoreMinimal.h"
#include "Sim/SchoolProfile.h"

namespace hk::school
{
// Local sequence and XP live in the same snapshot. No leaderboard payload.
struct Snapshot
{
    Ledger State;
    uint64 Revision = 0;
    bool operator==(const Snapshot&) const = default;
};

class SchoolSlots
{
public:
    // Game-thread only. An empty pair yields a default snapshot. If both saves
    // are damaged or the installed format is newer, refuse to initialize.
    std::optional<Snapshot> Read() const;
    std::optional<Snapshot> Import(const Snapshot& Current, const Profile& Preview) const;
    std::optional<Snapshot> Award(const Snapshot& Current, uint64 Run, Result Stats, int BossKills) const;
#if WITH_DEV_AUTOMATION_TESTS
    void UseTestSlots(const FGuid& Unique) { Prefix = TEXT("HK_Test_") + Unique.ToString(); }
#endif
private:
    FString Prefix = TEXT("HonKiem_School");
    FString Slot(int32 Index) const { return Prefix + (Index == 0 ? TEXT("_A") : TEXT("_B")); }
    std::optional<Snapshot> Commit(const Snapshot& Current, const Ledger& Next) const;
};
}
