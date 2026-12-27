#pragma once

#include "ArenaGeometry.h"
#include "CombatClock.h"
#include "RunRandom.h"
#include <array>

namespace hk
{
// The first three lotuses. No prior blessings, bonds or oath in this offer.
struct SpringOffer
{
    enum Gift { Gale, Thunder, Moons, Swords, Mirror, Ember, Lotus, Bones, Count };
    struct Bloom
    {
        Gift Kind{};
        double X = 0, Z = 0, Held = 0;
    };

    std::array<Bloom, 3> Flowers{};
    std::array<int, Count> Levels{};
    bool Open = false;
    double Time = 0;

    void First(const Body& Hero, RunRandom& Random)
    {
        Time = 0;
        Open = true;
        const double Distance = Length(Hero.X, Hero.Z);
        const double Share = Distance > 3 ? 3 / Distance : 1;
        const double X = Hero.X * Share, Z = Hero.Z * Share;
        const int Way = Share < 1 && Z < 0 ? 1 : -1;
        std::array<Gift, Count> Pool{Gale, Thunder, Moons, Swords, Mirror, Ember, Lotus, Bones};
        for (int I = 0; I < 3; ++I)
        {
            const int Index = Random.Index(Count - I);
            const double Angle = (I - 1) * 1.05, Reach = I == 1 ? 2.9 : 3.5;
            Flowers[I] = {Pool[Index], X + exact::Sin(Angle) * Reach, Z + Way * exact::Cos(Angle) * Reach, 0};
            for (int J = Index + 1; J < Count - I; ++J) Pool[J - 1] = Pool[J];
        }
    }

    Gift Advance(const Body& Hero, double& Timer)
    {
        Time += TickSeconds;
        if (Time < 0.9) return Count;
        for (auto& B : Flowers)
        {
            const bool Inside = Length(Hero.X - B.X, Hero.Z - B.Z) < 1.1;
            B.Held = std::clamp(B.Held + (Inside ? TickSeconds : -TickSeconds) / 0.45, 0.0, 1.0);
            if (B.Held < 1) continue;
            Open = false;
            Timer = 2;
            ++Levels[B.Kind];
            return B.Kind;
        }
        if (Time >= 15)
        {
            Open = false;
            Timer = 3;
        }
        return Count;
    }
};
}
