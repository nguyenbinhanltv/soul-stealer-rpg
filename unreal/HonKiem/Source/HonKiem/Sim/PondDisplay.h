#pragma once

#include "SwordFan.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <numbers>

namespace hk
{
// Presentation only. The paired blades retain their original flight, hit and launch coordinates.
struct PondDisplay
{
    struct Shown
    {
        Point3 Place, Axis;
        double Scale;
    };

    using Layout = SwordFan::Layout;
    std::array<double, 3> Weights{1, 0, 0};
    double Heading = 0, Speed = 0, Turned = 0, Yaw = 0, Lean = 0.42;
    bool Awake = false, Faced = true;
    static constexpr int Capacity = 6;
    std::array<double, Capacity> Share{-1, -1, -1, -1, -1, -1};

    static double Turn(double From, double To)
    {
        return std::atan2(std::sin(To - From), std::cos(To - From));
    }
    static double Smooth(double T) { return T * T * (3 - 2 * T); }
    static Point3 Unit(Point3 V)
    {
        const auto D = V.Size();
        return D > 0 ? Point3{V.X / D, V.Y / D, V.Z / D} : Point3{};
    }

    struct CameraAxes
    {
        Point3 Right, Up, Ahead;

        // stage.ts compares six points along the projected blade with the
        // projected body. A foe nearer to the camera cannot be hidden by it.
        bool Covers(const Shown& Blade, Point3 Feet, double Height, double Radius) const
        {
            const auto Dot = [](Point3 A, Point3 B) { return A.X * B.X + A.Y * B.Y + A.Z * B.Z; };
            const Point3 Spot{Feet.X - Blade.Place.X, Feet.Y + Height * .5 - Blade.Place.Y, Feet.Z - Blade.Place.Z};
            if (Dot(Spot, Ahead) < 0) return false;
            const double X = Dot(Spot, Right), Y = Dot(Spot, Up);
            const double DX = Dot(Blade.Axis, Right) * (1.5 * Blade.Scale);
            const double DY = Dot(Blade.Axis, Up) * (1.5 * Blade.Scale);
            const double Half = Height * .5 * Up.Y;
            for (int I = 1; I <= 6; ++I)
            {
                const double T = I / 6.;
                const double Gap = std::hypot(X - DX * T, std::max(0., std::abs(Y - DY * T) - Half));
                if (Gap < .24 * Blade.Scale + Radius * .6) return true;
            }
            return false;
        }
    };

    static double Thin(double Last, bool Hides, bool MayHide, double Dt)
    {
        const double Value = Last + ((Hides ? .67 : 0.) - Last) * (1 - std::exp(-(Hides || !MayHide ? 14. : 3.5) * Dt));
        return Value < .004 ? 0 : Value;
    }

    // Signed visual roll in the source basis. The UE component frame reverses handedness.
    double Settle(const Shown& View, Point3 Edge, Point3 Eye, double Sway, double Dt) const
    {
        const auto Cross = [](Point3 A, Point3 B) {
            return Point3{A.Y * B.Z - A.Z * B.Y, A.Z * B.X - A.X * B.Z, A.X * B.Y - A.Y * B.X};
        };
        const auto Dot = [](Point3 A, Point3 B) { return A.X * B.X + A.Y * B.Y + A.Z * B.Z; };
        const Point3 Front{std::sin(Yaw), 0, std::cos(Yaw)};
        const auto V = Unit({Eye.X - View.Place.X, Eye.Y - View.Place.Y, Eye.Z - View.Place.Z});
        const double Along = Dot(Front, V);
        auto Want = Unit(Cross(View.Axis, {0.45 * V.X + Along * Front.X, 0.45 * V.Y, 0.45 * V.Z + Along * Front.Z}));
        const double Tilt = View.Axis.X * Front.Z - View.Axis.Z * Front.X;
        const double Outer = (Want.X * Front.Z - Want.Z * Front.X) * (Tilt < 0 ? -1 : 1);
        if ((std::abs(Tilt) > 0.1 && std::abs(Outer) > 0.1) ? Outer < 0 : Dot(Want, Edge) < 0)
            Want = {-Want.X, -Want.Y, -Want.Z};
        const double Off = std::atan2(Dot(Cross(Edge, Want), View.Axis), Dot(Edge, Want));
        return std::clamp(Turn(0, Off + Turn(0, Sway)) * (1 - std::exp(-7 * Dt)), -6 * Dt, 6 * Dt);
    }

    void Advance(double Dt, double Facing, double Camera, Layout Formation)
    {
        if (!Awake)
        {
            Weights.fill(0);
            Weights[static_cast<int>(Formation)] = 1;
            Heading = Facing;
            Awake = true;
        }
        const int Steps = std::min(8, static_cast<int>(std::ceil(Dt / (1.0 / 60))));
        for (int I = 0; I < Steps; ++I)
        {
            Speed += (170 * Turn(Heading, Facing) - 19 * Speed) * (Dt / Steps);
            Heading += Speed * (Dt / Steps);
        }
        // stage.ts moves the three displayed layouts independently. A second
        // selection can arrive before the previous transition has finished.
        for (int I = 0; I < 3; ++I)
            Weights[I] += ((I == static_cast<int>(Formation) ? 1. : 0.) - Weights[I]) * (1 - std::exp(-8 * Dt));
        constexpr double Pi = std::numbers::pi;
        constexpr double Side = Pi * 40 / 180, Margin = Pi * 9 / 180;
        const double Off = Turn(Camera, Heading);
        if (std::abs(Off) > Pi / 2 + Margin) Faced = false;
        else if (std::abs(Off) < Pi / 2 - Margin) Faced = true;
        const double Straight = Faced ? 0 : Pi;
        const double Wanted = Straight + std::clamp(Turn(Straight, Off), -Side, Side);
        Turned += (Turn(Off, Wanted) - Turned) * (1 - std::exp(-9 * Dt));
        Yaw = Heading + Turned * Weights[0];
        Lean = -0.32 + 0.74 * (0.5 + 0.5 * std::cos(Off + Turned));
    }

    Shown Show(int Slot, bool Home, double Dt, double X, double Z, Point3 At, Point3 Axis)
    {
        auto& Part = Share[Slot];
        if (Part < 0) Part = Home ? 1 : 0;
        Part = std::clamp(Part + (Home ? Dt / 0.45 : -Dt / 0.2), 0.0, 1.0);
        const double T = Smooth(Part);
        if (T == 0) return {At, Axis, 1};
        const double S = std::sin(Heading), C = std::cos(Heading);
        const double A = (At.X - X) * C - (At.Z - Z) * S, U = At.Y - 1.28;
        const double B = (At.X - X) * S + (At.Z - Z) * C;
        const double DA = Axis.X * C - Axis.Z * S, DB = Axis.X * S + Axis.Z * C;
        Shown Result{{At.X * (1 - T), At.Y * (1 - T), At.Z * (1 - T)},
                     {Axis.X * (1 - T), Axis.Y * (1 - T), Axis.Z * (1 - T)}, 1 - T};
        const auto Add = [&](int I, double Angle, Point3 Position, Point3 Direction, double Scale) {
            const double Fraction = T * Weights[I];
            const double SinY = std::sin(Angle), CosY = std::cos(Angle);
            Result.Place.X += (X + Position.X * CosY + Position.Z * SinY) * Fraction;
            Result.Place.Y += Position.Y * Fraction;
            Result.Place.Z += (Z - Position.X * SinY + Position.Z * CosY) * Fraction;
            Result.Axis.X += (Direction.X * CosY + Direction.Z * SinY) * Fraction;
            Result.Axis.Y += Direction.Y * Fraction;
            Result.Axis.Z += (Direction.Z * CosY - Direction.X * SinY) * Fraction;
            Result.Scale += Scale * Fraction;
        };
        if (Weights[0] >= .001)
        {
            const double Radius = std::hypot(A, U), Angle = std::atan2(A, U);
            const double More = (75.0 / 62 - 1) * Angle *
                (1 - Smooth(std::clamp((std::abs(Angle) - 1.3) / 1.3, 0.0, 1.0)));
            const double Far = Radius + 0.24 * std::min(1.0, Radius / 0.2);
            const double Top = std::cos(Angle + More) * Far;
            const double Rise = Axis.Y * std::cos(More) - DA * std::sin(More);
            const double SinB = std::sin(Lean - 0.2), CosB = std::cos(Lean - 0.2);
            Add(0, Heading + Turned,
                {std::sin(Angle + More) * Far, 1.28 + Top * CosB + (B + 0.42) * SinB,
                 -0.42 + (B + 0.42) * CosB - Top * SinB},
                {DA * std::cos(More) + Axis.Y * std::sin(More), Rise * CosB + DB * SinB,
                 DB * CosB - Rise * SinB}, 1.2);
        }
        if (Weights[1] >= .001)
        {
            const double Radius = std::hypot(A, B);
            const double Out = .12 / (Radius > 0 ? Radius : 1);
            Add(1, Heading, {A + A * Out, At.Y, B + B * Out}, {DA, Axis.Y, DB}, 1.1);
        }
        if (Weights[2] >= .001)
        {
            constexpr double Spread = std::numbers::pi - 1.62;
            const double Angle = std::atan2(DA, DB);
            const double Wing = (std::abs(Angle) - 1.62) / Spread;
            const double Sign = Angle > 0 ? 1 : Angle < 0 ? -1 : 0;
            const double More = Sign * .5 * (Wing < 0 ? std::max(-1., Wing) : Wing * (1 - Wing)) * Spread;
            const double SinM = std::sin(More), CosM = std::cos(More);
            const double Left = DA * CosM + DB * SinM, Back = DB * CosM - DA * SinM;
            const double Level = std::hypot(DA, DB);
            const double Out = .26 / (Level > 0 ? Level : 1);
            Add(2, Heading, {A * CosM + (B + .22) * SinM + Left * Out, At.Y,
                             (B + .22) * CosM - A * SinM + Back * Out - .22}, {Left, Axis.Y, Back}, 1.2);
        }
        Result.Axis = Unit(Result.Axis);
        return Result;
    }
};
}
