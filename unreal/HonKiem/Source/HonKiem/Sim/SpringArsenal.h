#pragma once

#include "PondVolley.h"

namespace hk
{
struct SpringArsenal
{
    int Gained = 0, Surplus = 0, Gauge = 0, Need = 6, Edge = 0, Merges = 0;
    double ManifestLeft = -1, MergeLeft = 0;

    bool Feed(int Count)
    {
        const int Room = Need - Gauge;
        Gauge += std::min(Room, Count);
        Surplus += std::max(0, Count - Room);
        if (Gauge < Need || ManifestLeft >= 0) return false;
        ManifestLeft = 0.3;
        return true;
    }

    double Resonance(const PondVolley& Fan) const
    {
        int Tiers = 0;
        for (const auto& B : Fan.Blades) Tiers += B.Tier;
        return 1 + 0.09 * std::max(0, Tiers - 2);
    }

    void Gain(PondVolley& Fan, const Ronin& Hero, RunRandom& Rng, int Id) const
    {
        std::vector<BladeKind> Missing;
        for (auto Kind : {BladeKind::Slash, BladeKind::Pierce, BladeKind::Crush})
            if (std::none_of(Fan.Blades.begin(), Fan.Blades.end(), [&](const auto& B) { return B.Kind == Kind; }))
                Missing.push_back(Kind);
        const int Limit = std::min(4, 1 + Gained / 5);
        std::vector<int> Single;
        for (const auto& B : Fan.Blades) if (B.Tier <= Limit) Single.push_back(B.Slot);
        const int N = static_cast<int>(Fan.Blades.size());
        const double Eager = Gained == 1 ? 1 : 0.35 + (0.8 - 0.35) * (N / 6.0);
        PondBlade B;
        if (Gained == 0 && !Missing.empty()) B.Kind = Missing[Rng.Index(static_cast<int>(Missing.size()))];
        else if (!Single.empty() && Rng.Chance(Eager))
        {
            const auto& Other = Fan.Blades[Single[Rng.Index(static_cast<int>(Single.size()))]];
            B.Kind = Other.Kind;
            B.Tier = Other.Tier;
        }
        else
        {
            B.Tier = std::max(1, Limit - Rng.Index(2));
            B.Kind = Missing.empty() ? static_cast<BladeKind>(Rng.Index(3)) :
                Missing[Rng.Index(static_cast<int>(Missing.size()))];
        }
        B.Id = Id;
        B.Slot = N;
        B.Pose.Place = {Hero.Pose.X + exact::Cos(Hero.Facing) * 0.2, 0.95,
                        Hero.Pose.Z - exact::Sin(Hero.Facing) * 0.2};
        B.V.Y = 3;
        B.SettleLeft = 0.6;
        B.Previous = B.Pose;
        Fan.Blades.push_back(B);
    }

    // Called before a cast as well as on expiry. The earlier slot survives.
    int Finish(PondVolley& Fan)
    {
        MergeLeft = 0;
        auto& List = Fan.Blades;
        for (auto& B : List)
        {
            if (!B.PartnerId) continue;
            const int Id = B.Id, Partner = B.PartnerId;
            B.PartnerId = 0;
            ++Merges;
            ++B.Tier;
            B.SettleLeft = 0.6;
            std::erase_if(List, [&](const auto& Blade) { return Blade.Id == Partner; });
            int Slot = 0;
            for (auto& Blade : List) Blade.Slot = Slot++;
            return Id;
        }
        return 0;
    }

    int Merge(PondVolley& Fan)
    {
        auto& List = Fan.Blades;
        for (auto& B : List)
            if (B.Phase == BladePhase::Orbit) B.SettleLeft = CountDown(B.SettleLeft);
        if (MergeLeft > 0)
        {
            MergeLeft = CountDown(MergeLeft);
            return MergeLeft == 0 ? Finish(Fan) : 0;
        }
        for (auto& B : List)
        {
            if (B.SettleLeft || B.Phase != BladePhase::Orbit || B.Tier >= 5) continue;
            for (auto& Other : List)
            {
                if (Other.Id == B.Id || Other.Kind != B.Kind || Other.Tier != B.Tier ||
                    Other.SettleLeft || Other.Phase != BladePhase::Orbit) continue;
                B.PartnerId = Other.Id;
                Other.PartnerId = B.Id;
                MergeLeft = 0.4;
                return 0;
            }
        }
        return 0;
    }
};
}
