#pragma once

#include "CombatClock.h"
#include "Katana.h"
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
        double Cut = -1, Heading = 0, Rest = 0;
        bool Hostile = false, Broken = false;
        int Strip = 0;

        bool Standing() const { return Age >= 1.5 && Cut < 0; }
        double Lands() const { return Hostile ? 1.1 : 0.62; }
    };
    std::vector<Stem> Stalks;


    std::optional<Mark> NearCut(const Body& Origin, double Heading) const
    {
        double Nearest = 2.2;
        std::optional<Mark> Aim;
        for (const auto& S : Stalks)
        {
            const double X = S.X - Origin.X, Z = S.Z - Origin.Z, Gap = Length(X, Z);
            if (!S.Standing() || Gap > Nearest || std::abs(TurnBetween(Heading, exact::Atan2(X, Z))) > 1.9) continue;
            Nearest = Gap;
            Aim = Mark{0, S.X, S.Z, 0.12, false, false};
        }
        return Aim;
    }

    template<class Fell>
    void Slash(const Body& Origin, double Facing, Arc Shape, Fell Cut)
    {
        struct Catch { Stem* Stalk; double Aside; };
        std::vector<Catch> Caught;
        for (auto& S : Stalks)
        {
            if (!S.Standing()) continue;
            const double X = S.X - Origin.X, Z = S.Z - Origin.Z;
            const double Aside = TurnBetween(Facing, exact::Atan2(X, Z));
            if (Within(Shape, Length(X, Z), Aside, 0.12)) Caught.push_back({&S, Aside});
        }
        std::stable_sort(Caught.begin(), Caught.end(), [](Catch A, Catch B) { return A.Aside < B.Aside; });
        const double Centre = (double(Caught.size()) - 1) / 2;
        for (std::size_t I = 0; I < Caught.size(); ++I)
            Cut(*Caught[I].Stalk, Facing + (Shape.HalfAngle > 2 ? Caught[I].Aside : (double(I) - Centre) * 0.5), false);
    }

    template<class Rise, class Land>
    void Grow(bool FoesMove, Rise Shoot, Land Drop)
    {
        for (auto& S : Stalks)
        {
            const double Before = S.Age;
            S.Age += TickSeconds;
            if (Before < 0 && S.Age >= 0) Shoot(S);
            S.Rest = CountDown(S.Rest);
            if (S.Cut < 0 || (S.Hostile && !FoesMove)) continue;
            const bool Falling = S.Cut < S.Lands() - Epsilon;
            S.Cut += TickSeconds;
            if (Falling && S.Cut >= S.Lands() - Epsilon) Drop(S);
        }
    }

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
