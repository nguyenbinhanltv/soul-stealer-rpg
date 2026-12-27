#pragma once

#include "PondInput.h"

namespace hk
{
// gamepad.ts walk() and GameApp.onLook. Both sticks use the same radial
// dead zone as combat, with screen Y pointing down in the browser.
struct PondMenuPad
{
    enum class Step { Still, Left, Right, Up, Down };
    Stick Move, Look;
    bool Left = false, Right = false, Up = false, Down = false;
    bool Nearer = false, Further = false;
    double Idle = 0, Repeat = 0;
    Step Previous = Step::Still;

    bool Ready() const { return Idle >= 0.35; }

    Step Walk(double Dt)
    {
        Idle = std::min(0.35, Idle + Dt);
        auto Axis = Stick::Pad(Move.X, Move.Z);
        if (!Axis.X) Axis.X = int(Right) - int(Left);
        if (!Axis.Z) Axis.Z = int(Down) - int(Up);
        const double X = std::abs(Axis.X), Z = std::abs(Axis.Z);
        const Step Way = std::max(X, Z) < 0.6 ? Step::Still :
            X > Z ? (Axis.X > 0 ? Step::Right : Step::Left) : (Axis.Z > 0 ? Step::Down : Step::Up);
        if (Way != Previous)
        {
            Previous = Way;
            Repeat = 0.42;
        }
        else
        {
            Repeat -= Dt;
            if (Way == Step::Still || Repeat > 0) return Step::Still;
            Repeat = 0.13;
        }
        return Ready() ? Way : Step::Still;
    }

    struct Motion
    {
        double Yaw, Pitch, Zoom;
    };

    Motion Camera(double Dt) const
    {
        const auto Aim = Stick::Pad(Look.X, Look.Z);
        const int Away = int(Further) - int(Nearer);
        return {-Aim.X * 2.4 * Dt, Aim.Z * 1.3 * Dt, std::exp(Away * Dt)};
    }
};
}
