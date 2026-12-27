#pragma once

#include "SwordFan.h"
#include <array>
#include <span>

namespace hk
{
// Pieces move in the space of the blade. Input order is habitsOf() in living.ts.
struct BladeHabit
{
    Point3 Pivot;
    double Spin;
    Point3 Axis;
    double Rush;
    Point3 Spread;
    double Swing;
    double Bob;
};

struct BladePieces
{
    static constexpr int Capacity = 9;
    struct Pose
    {
        Point3 Offset;
        Point3 Imaginary;
        double Real = 1;
    };
    std::array<Pose, Capacity> Parts{};
    std::array<float, Capacity> Angles{};
    double Open = 0, Speed = 0, Whirl = 0, Time = 0;
    Point3 Trail;

    void Wear()
    {
        Parts = {};
        Angles = {};
    }

    void Scatter()
    {
        Open = 3.2;
        Speed = 0;
        Trail = {};
    }

    void Update(std::span<const BladeHabit> Habits, double Dt, double Goal, double Turn, Point3 Velocity)
    {
        if (Dt <= 0 || Habits.size() > Capacity) return;
        Time += Dt;
        const int Steps = int(std::ceil(Dt / TickSeconds));
        const double Step = Dt / Steps;
        for (int I = 0; I < Steps; ++I)
        {
            Speed += ((Goal - Open) * 95 - Speed * 11) * Step;
            Open += Speed * Step;
        }
        Whirl += (Turn - Whirl) * (1 - std::exp(-7 * Dt));
        const double Ease = 1 - std::exp(-14 * Dt);
        const double Lag = -.022 * std::min(1.0, .075 / std::max(1.e-12, Velocity.Size() * .022));
        Trail.X += (Velocity.X * Lag - Trail.X) * Ease;
        Trail.Y += (Velocity.Y * Lag - Trail.Y) * Ease;
        Trail.Z += (Velocity.Z * Lag - Trail.Z) * Ease;
        for (size_t I = 0; I < Habits.size(); ++I)
        {
            const auto& H = Habits[I];
            auto& Angle = Angles[I]; // Float32Array rounds both writes in the web version.
            Angle = float(Angle + (H.Spin + (H.Rush - H.Spin) * Whirl) * Dt);
            if (!H.Spin)
                Angle = float(Angle - (Angle - std::floor(Angle / exact::Pi + .5) * exact::Pi) *
                    (1 - std::exp(-9 * Dt)) * (1 - Whirl));
            const double Half = (Angle + H.Swing * Open) * .5;
            const double S = std::sin(Half), W = std::cos(Half);
            const Point3 Q{H.Axis.X * S, H.Axis.Y * S, H.Axis.Z * S};
            // pivot - rotate(pivot) plus the part's own spread, lag and bob.
            const auto& P = H.Pivot;
            const Point3 T{2 * (Q.Y * P.Z - Q.Z * P.Y), 2 * (Q.Z * P.X - Q.X * P.Z), 2 * (Q.X * P.Y - Q.Y * P.X)};
            const double Phase = static_cast<double>(I) * 2.4;
            const double Pull = .6 + .4 * std::sin(Phase);
            const double Bob = H.Bob * std::sin(Time * 1.35 + Phase) * (1 - .8 * Whirl);
            Parts[I] = {{
                -W * T.X - (Q.Y * T.Z - Q.Z * T.Y) + H.Spread.X * Open + Trail.X * Pull,
                -W * T.Y - (Q.Z * T.X - Q.X * T.Z) + H.Spread.Y * Open + Trail.Y * Pull + Bob,
                -W * T.Z - (Q.X * T.Y - Q.Y * T.X) + H.Spread.Z * Open + Trail.Z * Pull
            }, Q, W};
        }
    }
};
}
