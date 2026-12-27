#pragma once

#include "PondRound.h"
#include <cmath>

namespace hk
{
// Only affects the brightness of decorative strokes. The parry and damage
// checks use their own (narrower) reach and run on the simulation clock.
struct PondClear
{
    static bool Sector(double X, double Z, double Facing, double HalfAngle, double Radius)
    {
        constexpr double Room = .5;
        const double Distance = std::hypot(X, Z);
        if (Distance > Radius + Room) return false;
        const double S = std::sin(Facing), C = std::cos(Facing);
        const double Ahead = X * S + Z * C;
        const double Aside = std::abs(X * C - Z * S);
        const double Beyond = std::atan2(Aside, Ahead) - HalfAngle;
        return Beyond <= 0 || (Beyond < 1.5707963267948966 && Distance * std::sin(Beyond) < Room);
    }

    static bool Danger(const PondRound& Round)
    {
        if (Round.Watched.Id) return true;
        const auto& P = Round.Hero.Pose;
        for (const auto& Foe : Round.Foes)
        {
            const auto& W = Foe.Warning;
            if (W.Id && W.Duration - W.Age < .6 &&
                Sector(P.X - W.X, P.Z - W.Z, W.Facing, W.HalfAngle, W.Radius)) return true;
        }
        for (const auto& M : Round.Storm.Circles)
            if (M.Notice - M.Time < .6 && std::hypot(P.X - M.X, P.Z - M.Z) <= M.Radius + .5) return true;
        return false;
    }

    static double Calm(double Previous, bool Threatened, double Dt)
    {
        return Previous + ((Threatened ? 0. : 1.) - Previous) * (1 - std::exp(-(Threatened ? 30. : 4.) * Dt));
    }
};
}
