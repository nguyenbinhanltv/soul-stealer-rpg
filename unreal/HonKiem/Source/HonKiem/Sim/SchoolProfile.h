#pragma once

#include "SchoolBuild.h"
#include <cstdint>

namespace hk::school
{
struct Result
{
    int Kills = 0, Wave = 0, Perfects = 0, Flanks = 0, Breaks = 0, Cancels = 0, Finishers = 0, Gained = 0;
    bool operator==(const Result&) const = default;
};

struct Profile
{
    int Xp = 0;
    int Active = 0;
    std::array<Build, 3> Presets{};
    bool Effects = true;
    int BestWave = 0;
    std::optional<Result> Last;
    bool operator==(const Profile&) const = default;
};

inline bool Natural(int Value)
{
    return Value >= 0 && Value <= MaxXp;
}

inline bool Valid(const Result& R)
{
    return Natural(R.Kills) && Natural(R.Wave) && Natural(R.Perfects) && Natural(R.Flanks) &&
           Natural(R.Breaks) && Natural(R.Cancels) && Natural(R.Finishers) && Natural(R.Gained);
}

inline bool Valid(const Profile& P)
{
    if (!Natural(P.Xp) || !Natural(P.BestWave) || P.Active < 0 || P.Active >= 3 ||
        (P.Last && !Valid(*P.Last))) return false;
    for (const auto& B : P.Presets) if (!Valid(B, P.Xp)) return false;
    return true;
}

inline std::optional<Profile> MigrateV1(int Xp)
{
    if (!Natural(Xp)) return std::nullopt;
    Profile P;
    P.Xp = Xp;
    return P;
}

// Store the local sequence with the profile. Never accept this value from a portable backup.
struct Ledger
{
    Profile Data;
    std::uint64_t LastAward = 0;
    bool operator==(const Ledger&) const = default;
};

// The caller binds the next sequence at run start. A preview or a failed write leaves
// the current save untouched. Commit the returned snapshot only if the old one still matches.
inline std::optional<Ledger> PrepareAward(const Ledger& Current, std::uint64_t Run,
                                          Result R, int BossKills)
{
    if (!Run || Run != Current.LastAward + 1 || !Valid(Current.Data) || !Natural(BossKills)) return std::nullopt;
    R.Gained = 0;
    if (!Valid(R)) return std::nullopt;
    const int Earned = std::min(100, R.Kills + R.Perfects * 2 + BossKills * 5);
    if (!Earned && !R.Finishers && !R.Flanks && !R.Cancels && !R.Breaks) return std::nullopt;
    Ledger Next = Current;
    R.Gained = std::min(Earned, MaxXp - Next.Data.Xp);
    Next.Data.Xp += R.Gained;
    Next.Data.BestWave = std::max(R.Wave, Next.Data.BestWave);
    Next.Data.Last = R;
    Next.LastAward = Run;
    return Next;
}
}
