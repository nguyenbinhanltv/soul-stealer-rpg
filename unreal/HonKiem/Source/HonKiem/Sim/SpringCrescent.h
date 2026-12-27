#pragma once

#include "PondHusk.h"

namespace hk
{
// Independent of katana range. The centre travels ahead of the two tips.
struct SpringCrescent
{
    int Id;
    double X, Z, DX, DZ, Range, Damage;
    double Flown = 0, PreviousX = 0, PreviousZ = 0;
    std::vector<int> Struck;

    SpringCrescent(int Number, const Body& Origin, double Facing, double Power)
        : Id(Number), DX(exact::Sin(Facing)), DZ(exact::Cos(Facing)), Damage(110 * Power)
    {
        X = Origin.X + DX * 0.5;
        Z = Origin.Z + DZ * 0.5;
        const double Limit = PondRadius + 1.5;
        const double Along = X * DX + Z * DZ;
        Range = std::min(13.0, std::sqrt(Along * Along + Limit * Limit - X * X - Z * Z) - Along);
    }

    template<class Resolve>
    void Advance(std::span<PondHusk> Foes, Resolve Hit)
    {
        const double Step = std::min(21 * TickSeconds, Range - Flown);
        PreviousX = X;
        PreviousZ = Z;
        X += DX * Step;
        Z += DZ * Step;
        Flown += Step;
        for (auto& Foe : Foes)
        {
            if (!Foe.Target().Hittable) continue;
            const double GapX = Foe.Pose.X - X, GapZ = Foe.Pose.Z - Z;
            const double Aside = std::max(0.0, std::abs(GapX * DZ - GapZ * DX) - Foe.Radius);
            if (Aside > 1.9 || std::find(Struck.begin(), Struck.end(), Foe.Id) != Struck.end()) continue;
            const double Ahead = GapX * DX + GapZ * DZ + (Aside * Aside * 0.6) / 1.9;
            if (Ahead > Foe.Radius || Ahead < -Foe.Radius - Step - 0.5) continue;
            const double Size = Length(DX, DZ);
            Hit(Foe, Strike{Foe.Id, DX / Size, DZ / Size, Damage, 7, 0.5, false, false});
            Struck.push_back(Foe.Id);
        }
    }
};
}
