#pragma once

#include "SwordFlight.h"

namespace hk
{
// The 14 intervals and their animation in render/vfx/coils.ts.
// All calculations, including the cross products, stay in source metres.
struct BladeCoils
{
    static constexpr int Steps = 14;
    struct Rung
    {
        Point3 Left, Right;
        double Age, Along, Ink, Seed, Strength;
    };

    static Point3 Add(Point3 P, Point3 Q, double T)
    {
        return {P.X + Q.X * T, P.Y + Q.Y * T, P.Z + Q.Z * T};
    }
    static Point3 Cross(Point3 P, Point3 Q)
    {
        return {P.Y * Q.Z - P.Z * Q.Y, P.Z * Q.X - P.X * Q.Z, P.X * Q.Y - P.Y * Q.X};
    }
    static double Smooth(double Low, double High, double X)
    {
        const double T = std::clamp((X - Low) / (High - Low), 0., 1.);
        return T * T * (3 - 2 * T);
    }
    static double Frac(double Value) { return Value - std::floor(Value); }
    static double Hash(double N) { return Frac(exact::Sin(N * 127.1 + 11.7) * 43758.5453); }

    template <typename Draw>
    static void Show(int Id, BladeKind Kind, int Tier, bool Aim, double Age, double Now, double Calm,
                     double Thin, bool Still, Point3 Grip, Point3 Axis, Point3 Eye, double Length, Draw Emit)
    {
        constexpr double Centers[5][5] = {
            {.62}, {.46, .76}, {.41, .64, .85}, {.30, .5, .68, .86}, {.26, .42, .58, .73, .88}};
        constexpr double Gather = .22;
        if (Tier < 1 || Tier > 5 || (Aim ? Age > Gather : Age <= .5) || Length <= 0) return;
        const double Up = Aim ? Smooth(0, Gather, Age) : 0;
        const double Climb = .3 * (1 - .6 * Up);
        const double Ink = std::max(0., 1 - Thin / .67) * Calm *
            (Aim ? 1 - Smooth(Gather * .75, Gather, Age) : Smooth(.5, 1.2, Age));
        const double Strength = Aim ? std::min(1 + 2 * Calm, .9 * (1 + 1.2 * Age / Gather)) : .9;
        const double Low = Kind == BladeKind::Pierce ? .185 : Kind == BladeKind::Crush ? .16 : .17;
        const double High = Kind == BladeKind::Pierce ? .10 : Kind == BladeKind::Crush ? .19 : .17;
        const Point3 Side = Cross(Axis, Add(Eye, Grip, -1));
        const double Size = Side.Size();
        const Point3 Right = Add({}, Side, Size == 0 ? 1. : 1. / Size);
        const Point3 Front = Cross(Right, Axis);
        for (int I = 0; I < Tier; ++I)
        {
            const double Hand = (I + Tier) % 2 ? -1 : 1;
            const double Mid = Centers[Tier - 1][I];
            const double Out = Hand * (Low + (High - Low) * Smooth(.45, .95, Mid)) * (1 - .85 * Up);
            const double At = Mid + (.99 - Mid) * Up * Up;
            const double Seed = Hash(Id * 3.1 + I);
            const double Cycle = Still ? .8 : Frac(Now / 6 + double(I) / Tier + Hash(Id)) * 6;
            const double Painted = Aim ? 1. : Cycle / .8;
            const double Wiped = Aim ? 0. : Cycle - .8 - 3.8;
            for (int K = 0; K <= Steps; ++K)
            {
                const double Q = double(K) / Steps;
                const double Turn = (.02 + .86 * Q) * exact::Pi;
                const double X = std::cos(Turn);
                auto Spot = Add(Grip, Axis, (At + (Q - .5) * Climb) * Length);
                Spot = Add(Spot, Right, Out * std::sin(Turn) * Length);
                Spot = Add(Spot, Front, -.08 * X * Length);
                const double Aside = Out * X * .86 * exact::Pi;
                const double Half = (.028 * Length) / std::hypot(Aside, Climb);
                const Point3 Across = Add(Add({}, Right, Climb * Half), Axis, -Aside * Half);
                const double Visible = Ink * Smooth(Q, Q + .12, Painted * 1.12) * Smooth(Wiped * 1.12 - .12, Wiped * 1.12, Q);
                Emit(K, Rung{Add(Spot, Across, -1), Add(Spot, Across, 1), std::min(1., std::abs(Q - .5) * 2.2),
                             Q, Visible, Seed, Strength});
            }
        }
    }
};
}
