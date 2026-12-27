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

    void Advance(double Dt, double Facing, double Camera)
    {
        if (!Awake)
        {
            Heading = Facing;
            Awake = true;
        }
        const int Steps = std::min(8, static_cast<int>(std::ceil(Dt / (1.0 / 60))));
        for (int I = 0; I < Steps; ++I)
        {
            Speed += (170 * Turn(Heading, Facing) - 19 * Speed) * (Dt / Steps);
            Heading += Speed * (Dt / Steps);
        }
        constexpr double Pi = std::numbers::pi;
        constexpr double Side = Pi * 40 / 180, Margin = Pi * 9 / 180;
        const double Off = Turn(Camera, Heading);
        if (std::abs(Off) > Pi / 2 + Margin) Faced = false;
        else if (std::abs(Off) < Pi / 2 - Margin) Faced = true;
        const double Straight = Faced ? 0 : Pi;
        const double Wanted = Straight + std::clamp(Turn(Straight, Off), -Side, Side);
        Turned += (Turn(Off, Wanted) - Turned) * (1 - std::exp(-9 * Dt));
        Yaw = Heading + Turned;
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
        const double Radius = std::hypot(A, U), Angle = std::atan2(A, U);
        const double More = (75.0 / 62 - 1) * Angle *
            (1 - Smooth(std::clamp((std::abs(Angle) - 1.3) / 1.3, 0.0, 1.0)));
        const double Far = Radius + 0.24 * std::min(1.0, Radius / 0.2);
        const double Top = std::cos(Angle + More) * Far;
        const double Rise = Axis.Y * std::cos(More) - DA * std::sin(More);
        const double SinB = std::sin(Lean - 0.2), CosB = std::cos(Lean - 0.2);
        const double Left = std::sin(Angle + More) * Far;
        const double Forward = -0.42 + (B + 0.42) * CosB - Top * SinB;
        const double DL = DA * std::cos(More) + Axis.Y * std::sin(More);
        const double DF = DB * CosB - Rise * SinB;
        const double SinY = std::sin(Yaw), CosY = std::cos(Yaw);
        const auto Mix = [T](double P, double Q) { return P * (1 - T) + Q * T; };
        return {{Mix(At.X, X + Left * CosY + Forward * SinY), Mix(At.Y, 1.28 + Top * CosB + (B + 0.42) * SinB),
                 Mix(At.Z, Z - Left * SinY + Forward * CosY)},
                Unit({Mix(Axis.X, DL * CosY + DF * SinY), Mix(Axis.Y, Rise * CosB + DB * SinB),
                      Mix(Axis.Z, DF * CosY - DL * SinY)}), Mix(1, 1.2)};
    }
};
}
