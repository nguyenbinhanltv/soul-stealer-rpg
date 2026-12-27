#pragma once

#include "PondBlade.h"
#include <array>

namespace hk
{
// showTitle() uses its own five blades. These never enter combat, the ledger or the run RNG.
struct TitleFan
{
    static constexpr int Count = 5;
    std::array<PondBlade, Count> Blades{};
    SwordFan Fan;
    double Time = 0;

    explicit TitleFan(const Ronin& Hero)
    {
        constexpr BladeKind Set[] = {BladeKind::Slash, BladeKind::Pierce, BladeKind::Crush, BladeKind::Pierce, BladeKind::Slash};
        constexpr int Tiers[] = {3, 2, 3, 4, 2};
        Fan.Yaw = Hero.Facing;
        for (int I = 0; I < Count; ++I)
        {
            auto& B = Blades[I];
            B.Kind = Set[I];
            B.Tier = Tiers[I];
            B.Id = I + 1;
            B.Slot = I;
            B.Previous = B.Pose = Fan.Home(Hero.Pose, I, 0, Count);
        }
    }

    void Step(const Ronin& Hero)
    {
        Time += TickSeconds;
        Fan.Advance(Hero);
        for (auto& B : Blades)
        {
            B.Previous = B.Pose;
            B.Follow(Fan, Hero.Pose, Time, Count);
        }
    }
};
}
