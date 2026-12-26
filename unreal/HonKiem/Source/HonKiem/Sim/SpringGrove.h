#pragma once

#include "ArenaGeometry.h"
#include "RunRandom.h"
#include <array>
#include <vector>

namespace hk
{
// First spring planting. It shares world IDs but never consumes combat RNG.
struct SpringGrove
{
    struct Stem
    {
        int Id;
        double X, Z, Height, Notch, Age;
    };
    std::vector<Stem> Stalks;

    void Plant(std::uint32_t Seed, int Wave, int& LastId)
    {
        if (Wave != 2 || !Stalks.empty()) return;
        RunRandom Growth(Seed * 7919u + static_cast<std::uint32_t>(Wave) * 104729u + 1u);
        std::array<Direction, 4> Near{{{-6, -1.6}, {5.3, -3.1}, {-3.3, -5.2}, {3.1, -5.4}}};
        constexpr std::array<Direction, 5> Far{{{-11, -1.2}, {-10.6, -5.4}, {11.2, -3.9}, {-4.4, -11.2}, {4.4, -11.2}}};
        const int First = Growth.Index(4);
        const int Second = Growth.Index(3);
        const auto Outer = Far[Growth.Index(5)];
        Stalks.reserve(15);
        for (const auto Centre : {Near[First], Near[Second + int(Second >= First)], Outer})
        {
            constexpr double Tau = 2 * exact::Pi;
            const double Start = Growth.Range(0, Tau);
            for (int I = 0; I < 5; ++I)
            {
                const double Angle = Start + (I / 4.0) * Tau + Growth.Range(-0.3, 0.3);
                const double Gap = I == 0 ? 0 : Growth.Range(0.5, 0.95);
                Stalks.push_back({++LastId, Centre.X + exact::Sin(Angle) * Gap, Centre.Z + exact::Cos(Angle) * Gap,
                                  Growth.Range(5, 6.6), Growth.Range(0.55, 1.15), 0});
            }
        }
        for (auto& Planting : Stalks) Planting.Age = -0.7 - Growth.Range(0, 1.1);
    }
};
}
