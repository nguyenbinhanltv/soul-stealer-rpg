#pragma once

#include "SpringShots.h"

namespace hk
{
// Instance data for render/vfx/bolts.ts. Positions in web metres. An
// enemy projectile and its reflection travel on different clocks.
struct PondFire
{
    double X, Z, Radius, Seed, Age, Growth, Side;
    static constexpr double Height = 1.15;

    PondFire(const WispShot& B, bool Returned, double Alpha, double FoeAlpha)
    {
        const double Prior = B.Age > 0 ? (1 - (Returned ? Alpha : FoeAlpha)) * TickSeconds : 0.;
        X = B.X - B.VX * Prior;
        Z = B.Z - B.VZ * Prior;
        const double V = std::sin(B.Id * 127.1 + 11.7) * 43758.5453;
        Seed = V - std::floor(V);
        Side = Returned ? 1. : 0.;
        Age = B.Age;
        const double T = std::clamp(Age / .14, 0., 1.);
        Growth = T * T * (3 - 2 * T);
        Radius = B.Radius * (Returned ? 1.25 : .4 + .6 * Growth);
    }

    struct Projection { double U, V, Tail; };
    Projection Project(double Right, double Up, double Ahead) const
    {
        const double A = Right + .0001;
        const double Speed = std::sqrt(A*A + Up*Up + Ahead*Ahead);
        const double Seen = std::hypot(A, Up) / Speed;
        const double Denom = Speed * std::max(Seen, .001);
        return {A / Denom, Up / Denom, std::max(5.2 * Seen, 2.2) * Growth * (1 + 1.1 * Side)};
    }
};
}
