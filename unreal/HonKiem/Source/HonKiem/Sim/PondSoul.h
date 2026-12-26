#pragma once

#include "Ronin.h"

namespace hk
{
enum class SoulPhase { Burst, Hover, Homing };

// Ordinary untethered souls from src/game/orbs.ts.
struct PondSoul
{
    int Id;
    double X, Y, Z;
    Burst Flight;
    SoulPhase Phase = SoulPhase::Burst;
    double Age = 0, PhaseAge = 0, HomeFor = 0;

    void Move()
    {
        X += Flight.VX * TickSeconds;
        Y = std::max(0.35, Y + Flight.VY * TickSeconds);
        Z += Flight.VZ * TickSeconds;
        const double Distance = Length(X, Z);
        if (Distance > PondRadius)
        {
            X *= PondRadius / Distance;
            Z *= PondRadius / Distance;
        }
    }

    void Drag(double Rate)
    {
        const double Part = 1 - exact::Exp(-Rate * TickSeconds);
        Flight.VX -= Flight.VX * Part;
        Flight.VY -= Flight.VY * Part;
        Flight.VZ -= Flight.VZ * Part;
    }

    void SetOff(const Body& Hero)
    {
        const double DX = Hero.X - X, DZ = Hero.Z - Z;
        const double Distance = std::max(0.1, Length(DX, DZ));
        const double NX = DX / Distance, NZ = DZ / Distance;
        Flight.VX = NZ * Flight.Bend - NX * 1.2;
        Flight.VZ = -NX * Flight.Bend - NZ * 1.2;
        Flight.VY = 1.4;
        HomeFor = std::clamp(0.42 + Distance * 0.045, 0.45, 1.05);
        Phase = SoulPhase::Homing;
        PhaseAge = 0;
    }

    // A completed soul is consumed once and removed in this same tick.
    bool Advance(const Ronin& Hero)
    {
        Age += TickSeconds;
        PhaseAge += TickSeconds;
        if (Phase == SoulPhase::Burst)
        {
            Flight.VY -= 12 * TickSeconds;
            Drag(1.6);
            Move();
            if (PhaseAge >= 0.42)
            {
                Phase = SoulPhase::Hover;
                PhaseAge = 0;
            }
        }
        else if (Phase == SoulPhase::Hover)
        {
            Drag(9);
            Move();
            if (PhaseAge >= Flight.Hover) SetOff(Hero.Pose);
        }
        else
        {
            const double DX = Hero.Pose.X + exact::Cos(Hero.Facing) * 0.18 - X;
            const double DY = 0.95 - Y;
            const double DZ = Hero.Pose.Z - exact::Sin(Hero.Facing) * 0.18 - Z;
            const double Distance = std::sqrt(DX * DX + DY * DY + DZ * DZ);
            const double Left = HomeFor - PhaseAge;
            if (Left <= TickSeconds || Distance < 0.2) return true;
            if (Distance > 24 * Left) HomeFor += TickSeconds / 2;
            const double Pull = 2 / (Left * Left);
            Flight.VX += (DX - Flight.VX * Left) * Pull * TickSeconds;
            Flight.VY += (DY - Flight.VY * Left) * Pull * TickSeconds;
            Flight.VZ += (DZ - Flight.VZ * Left) * Pull * TickSeconds;
            Move();
        }
        return false;
    }
};
}
