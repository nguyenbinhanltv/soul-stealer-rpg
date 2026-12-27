#pragma once

#include "SpringShots.h"

namespace hk
{
struct SpringBell
{
    double Charge = 1;
    double Age = -1;
    std::vector<int> Heard;

    bool Ring(bool Cut)
    {
        if (Charge < 1) return Cut;
        Charge = Age = 0;
        Heard.clear();
        return true;
    }

    bool Blade(const Body& At, const Katana& K)
    {
        const double X = Bell.X - At.X, Z = Bell.Z - At.Z;
        return Within(K.Spec().Shape, Length(X, Z), TurnBetween(K.Facing, exact::Atan2(X, Z)), Bell.Radius)
            && Ring(true);
    }

    bool DashInto(const Ronin& Hero)
    {
        if (Hero.Act != Action::Dash) return false;
        const double X = Bell.X - Hero.Pose.X, Z = Bell.Z - Hero.Pose.Z;
        const double Gap = Length(X, Z);
        return Gap <= Bell.Radius + (0.4 + 0.12) &&
            X * Hero.DashWay.X + Z * Hero.DashWay.Z >= 0.45 * Gap && Ring(false);
    }

    template<class Notify>
    bool Advance(std::span<PondHusk> Foes, SpringShots& Shots, bool Fighting, Notify End)
    {
        for (auto& Foe : Foes) Foe.Tolled = CountDown(Foe.Tolled);
        if (Age < 0)
        {
            if (Charge >= 1 || !Fighting) return false;
            Charge = std::min(1.0, Charge + TickSeconds / 32);
            return Charge == 1;
        }
        Age += TickSeconds;
        const double Reach = Age * 15;
        std::erase_if(Shots.Out, [&](const WispShot& B) {
            if (Length(B.X - Bell.X, B.Z - Bell.Z) - B.Radius > Reach) return false;
            End();
            return true;
        });
        for (auto& Foe : Foes)
        {
            if (!Foe.Alive() || std::find(Heard.begin(), Heard.end(), Foe.Id) != Heard.end() ||
                Length(Foe.Pose.X - Bell.X, Foe.Pose.Z - Bell.Z) > Reach) continue;
            Heard.push_back(Foe.Id);
            Foe.Tolled = 4;
            if (Foe.Anim != Gait::Spawn && Foe.Thrown == 0) Foe.Interrupt(Gait::Stagger, 1.5);
        }
        if (Reach >= 25) Age = -1;
        return false;
    }
};
}
