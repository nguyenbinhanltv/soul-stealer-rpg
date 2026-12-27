#pragma once

#include "SwordFlight.h"

namespace hk
{
// Blade wheel from wheel.ts. Its centre keeps moving after the release,
// while the riders leave one at a time. All measurements use metres.
struct BladeWheel
{
    double X = 0, Z = 0, Angle = 0, Presence = 0, Age = 0, Buffer = 0;
    int Heard = 0;

    static double Ease(double T)
    {
        const double U = std::clamp(T, 0.0, 1.0);
        return U * U * (3 - 2 * U);
    }

    int HalfTurns() const { return static_cast<int>(std::floor(Angle / exact::Pi)); }

    void Form(const Body& Hero, double FanYaw)
    {
        Buffer = Age = 0;
        X = Hero.X;
        Z = Hero.Z;
        Angle = FanYaw + exact::Pi / 2;
        Heard = HalfTurns();
    }

    void Spin(const Body& Hero, bool Turning)
    {
        constexpr double Rise = TickSeconds / 0.3;
        Presence = Turning ? std::min(1.0, Presence + Rise) : std::max(0.0, Presence - Rise);
        if (Presence == 0) return;
        Age += TickSeconds;
        const double DX = Hero.X - X, DZ = Hero.Z - Z;
        const double Share = std::max(1 - exact::Exp(-15 * TickSeconds), 1 - 2.4 / std::max(2.4, Length(DX, DZ)));
        X += DX * Share;
        Z += DZ * Share;
        Angle += (3 + 5.5 * Ease(Age / 0.6)) * TickSeconds;
    }

    static double Place(int Slot, int Count) { return Slot * (2 * exact::Pi) / Count; }

    void Ride(SwordFlight& B, double& Bearing, int Count) const
    {
        const double Slide = TurnBetween(Bearing, Place(B.Slot, Count)) * (1 - exact::Exp(-6 * TickSeconds));
        Bearing += std::clamp(Slide, -0.07, 0.07);
        const double OutX = exact::Sin(Angle + Bearing), OutZ = exact::Cos(Angle + Bearing);
        const double T = Ease(B.PhaseTime / 0.38);
        const double RX = B.From.X + (OutX * 2 - B.From.X) * T;
        const double RZ = B.From.Z + (OutZ * 2 - B.From.Z) * T;
        B.MoveTo({X + RX, B.From.Y + (1.05 - RZ * 0.1 - B.From.Y) * T, Z + RZ});
        const double Out = exact::Cos(0.85), Back = exact::Sin(0.85);
        const double DX = OutX * Out - OutZ * Back, DZ = OutZ * Out + OutX * Back;
        B.PointAt({DX, -DZ * 0.1, DZ}, 0.25 + 0.75 * T);
        B.Settle();
    }
};
}
