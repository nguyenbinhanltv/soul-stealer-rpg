#pragma once

#include "ArenaGeometry.h"
#include "CombatClock.h"
#include "RunRandom.h"
#include <vector>

namespace hk
{
// Planning only. The world assigns an ID, resolves the arena and advances
// enemy RNG on the actual rise tick, never at the time the group is queued.
struct SpringDirector
{
    enum class Kind { Husk, Wisp, Kasa, Brute };
    enum class Trait { Plain, Volatile };
    struct Recruit
    {
        Kind Type = Kind::Husk;
        Trait Mark = Trait::Plain;
    };

    struct Pending
    {
        Recruit Who;
        double X, Z, Delay;
    };
    using Group = std::vector<Recruit>;
    std::vector<Group> Groups;
    std::vector<Pending> Queue;
    double Timer = 0;
    int Remaining = 0;

    // First three waves in the spring reference. Fail closed before gate/boss rules.
    bool Begin(int Wave, RunRandom& Rng)
    {
        if (Wave < 1 || Wave > 3) return false;
        Groups.clear();
        Queue.clear();
        Timer = 0;
        const int Wisps = Wave == 1 ? 0 : 6;
        const int Kasas = Wave == 3 ? 3 : 0;
        const int Brutes = Wave == 3 ? 2 : 0;
        Remaining = (Wave == 2 ? 33 : 32) + Wisps + Kasas + Brutes;
        const int Count = std::max(2, static_cast<int>(std::round(Remaining / 5.0)));
        int Sent = 0;
        for (int I = 1; I <= Count; ++I)
        {
            const double T = double(I) / Count;
            const int Due = static_cast<int>(std::round(Remaining * (T - 0.45 * T * (1 - T))));
            Groups.emplace_back(Due - Sent);
            Sent = Due;
        }
        for (int I = 0; I < Brutes + Kasas + Wisps; ++I)
        {
            for (auto& Who : Groups[Count - 1 - I % Count])
            {
                if (Who.Type != Kind::Husk) continue;
                Who.Type = I < Brutes ? Kind::Brute : I < Brutes + Kasas ? Kind::Kasa : Kind::Wisp;
                break;
            }
        }
        if (Wave == 3)
        {
            std::vector<Recruit*> Plain;
            for (auto& Who : Groups.back())
                if (Who.Type != Kind::Wisp) Plain.push_back(&Who);
            if (!Plain.empty()) Plain[Rng.Index(static_cast<int>(Plain.size()))]->Mark = Trait::Volatile;
        }
        return true;
    }

    void Place(const Group& Pack, const Body& Hero, RunRandom& Rng)
    {
        constexpr double Tau = 2 * exact::Pi;
        const int N = static_cast<int>(Pack.size());
        const int Count = std::max(1, static_cast<int>(std::round(N / 3.0)));
        const double Start = Rng.Range(0, Tau);
        const double Turn = Rng.Sign() * 1.9;
        struct Shore { double Angle, Radius; };
        std::vector<Shore> Sites;
        for (int I = 0; I < Count; ++I)
        {
            double Angle = Start + I * Turn;
            const double Radius = Rng.Range(9 + 1.2, 14 - 1);
            for (int Try = 0; Try < 8; ++Try)
            {
                if (Length(exact::Sin(Angle) * Radius - Hero.X, exact::Cos(Angle) * Radius - Hero.Z) >= 6.5)
                    break;
                Angle += Tau / 8;
            }
            Sites.push_back({Angle, Radius});
        }
        for (int I = 0; I < N; ++I)
        {
            const auto [Angle, Radius] = Sites[I % Count];
            const int Row = I / Count;
            const double Beside = (Row % 2 == 0 ? Row / 2 : -(Row + 1) / 2) * (1.5 / Radius);
            const double Depth = Radius + Rng.Range(-0.8, 0.8);
            Queue.push_back({Pack[I], exact::Sin(Angle + Beside) * Depth,
                             exact::Cos(Angle + Beside) * Depth, I * 0.14});
        }
    }

    template<class Spawn>
    void Advance(int Alive, const Body& Hero, RunRandom& Rng, Spawn Raise)
    {
        for (auto& Entry : Queue)
        {
            Entry.Delay -= TickSeconds;
            if (Entry.Delay > 0) continue;
            const double Side = Length(Entry.X - Hero.X, Entry.Z - Hero.Z) < 5 ? -1 : 1;
            Raise(Entry.Who, Entry.X * Side, Entry.Z * Side);
            ++Alive;
        }
        std::erase_if(Queue, [](const auto& Entry) { return Entry.Delay <= 0; });
        Timer = CountDown(Timer);
        const int Present = Alive + static_cast<int>(Queue.size());
        if (!Groups.empty() && (Present <= 3 || Timer <= 0) &&
            (Present == 0 || Present + static_cast<int>(Groups.front().size()) <= 20))
        {
            Place(Groups.front(), Hero, Rng);
            Groups.erase(Groups.begin());
            Timer = 8;
        }
        Remaining = Alive + static_cast<int>(Queue.size());
        for (const auto& Pack : Groups) Remaining += static_cast<int>(Pack.size());
    }
};
}
