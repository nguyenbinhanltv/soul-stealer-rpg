#pragma once

#include "PondHusk.h"

namespace hk
{
// Lock-on is for the flying swords. Ordinary katana targeting remains independent.
struct PondLock
{
    static constexpr double Range = 13;
    int Id = 0;
    bool Manual = false;

    const PondHusk* Find(std::span<const PondHusk> Foes) const
    {
        for (const auto& Foe : Foes) if (Foe.Id == Id) return &Foe;
        return nullptr;
    }

    static const PondHusk* Nearest(std::span<const PondHusk> Foes, double X, double Z, double Limit = Range)
    {
        const PondHusk* Best = nullptr;
        for (const auto& Foe : Foes)
        {
            const double Gap = Length(Foe.Pose.X - X, Foe.Pose.Z - Z);
            if (Gap >= Limit || !Foe.Target().Hittable) continue;
            Best = &Foe;
            Limit = Gap;
        }
        return Best;
    }

    bool Update(const Ronin& Hero, std::span<const PondHusk> Foes, bool Cycle)
    {
        const auto& P = Hero.Pose;
        const auto Gap = [&](const PondHusk& Foe) { return Length(Foe.Pose.X - P.X, Foe.Pose.Z - P.Z); };
        const auto Bearing = [&](const PondHusk& Foe) { return exact::Atan2(Foe.Pose.X - P.X, Foe.Pose.Z - P.Z); };
        const auto* Current = Find(Foes);
        if (Current && (!Current->Alive() || Gap(*Current) > Range + 1.5)) Current = nullptr;
        if (!Current) Manual = false;
        const auto* Next = Current;
        if (Cycle)
        {
            const double From = Current ? Bearing(*Current) : Hero.Facing;
            constexpr double Tau = 2 * exact::Pi;
            double Best = Tau;
            for (const auto& Foe : Foes)
            {
                if (&Foe == Current || !Foe.Target().Hittable || Gap(Foe) > Range) continue;
                const double Turn = std::fmod(std::fmod(Bearing(Foe) - From, Tau) + Tau, Tau);
                if (Turn >= Best) continue;
                Best = Turn;
                Next = &Foe;
            }
            Manual = Next != nullptr;
        }
        else if (!Manual)
        {
            const auto* Best = Nearest(Foes, P.X, P.Z);
            if (!Current || (Best && Gap(*Best) < Gap(*Current) - 1.2)) Next = Best;
        }
        const int Previous = Id;
        Id = Next ? Next->Id : 0;
        return Id != Previous && Id != 0;
    }
};
}
