#pragma once

#include "Ronin.h"

namespace hk
{
struct Point3
{
    double X = 0, Y = 0, Z = 0;
    double Size() const { return std::sqrt(X * X + Y * Y + Z * Z); }
};

struct SwordPose
{
    Point3 Place;
    Point3 Axis{0, 1, 0};
    double Roll = 0;
};

// Peacock formation, including a fractional meeting slot for a merge. Keep the same yaw spring and slot axes as fan.ts.
struct SwordFan
{
    double Yaw = 0, Rate = 0, Fold = 0;

    void Advance(const Ronin& Hero)
    {
        Rate += (170 * TurnBetween(Yaw, Hero.Facing) - 19 * Rate) * TickSeconds;
        Yaw += Rate * TickSeconds;
        Fold += ((Hero.Act == Action::Dash || Hero.Act == Action::Ride ? 1 : 0) - Fold) * (1 - exact::Exp(-12 * TickSeconds));
    }

    SwordPose Home(const Body& Hero, double Slot, double Time, int Count = 2, double Raise = 0) const
    {
        const double FX = exact::Sin(Yaw), FZ = exact::Cos(Yaw);
        const double Breath = exact::Sin(Time * 1.55 + Slot * 0.7);
        const double Spread = (62 * exact::Pi) / 180;
        const double Angle = (Count < 2 ? 0 : Spread * (1 - 2 * Slot / (Count - 1))) * (1 + 0.02 * Breath) * (1 - 0.45 * Fold);
        const double Aside = exact::Sin(Angle), Up = exact::Cos(Angle);
        const double Radius = 0.38 + 0.02 * Breath + Raise;
        const double Lean = 0.2 + 0.35 * Fold;
        const double Flat = exact::Cos(Lean), Back = exact::Sin(Lean);
        return {{Hero.X - FX * 0.42 + FZ * Aside * Radius,
                 1.28 + 0.035 * exact::Sin(Time * 1.9) + Up * Radius,
                 Hero.Z - FZ * 0.42 - FX * Aside * Radius},
                {FZ * Aside * Flat - FX * Back, Up * Flat, -FX * Aside * Flat - FZ * Back}};
    }
};

struct FlyingSword
{
    int Slot = 0;
    SwordPose Pose, Previous;
    Point3 V;
    double Spin = 0;

    void MoveTo(Point3 To)
    {
        const auto& P = Pose.Place;
        V = {(To.X - P.X) / TickSeconds, (To.Y - P.Y) / TickSeconds, (To.Z - P.Z) / TickSeconds};
        Pose.Place = To;
    }

    void Spring(Point3 To, double Frequency, double Damping, double LeadX = 0, double LeadZ = 0)
    {
        auto& P = Pose.Place;
        const double Pull = Frequency * Frequency * TickSeconds;
        const double Drag = 2 * Damping * Frequency * TickSeconds;
        V.X += Pull * (To.X - P.X) - Drag * (V.X - LeadX);
        V.Y += Pull * (To.Y - P.Y) - Drag * V.Y;
        V.Z += Pull * (To.Z - P.Z) - Drag * (V.Z - LeadZ);
        P.X += V.X * TickSeconds;
        P.Y += V.Y * TickSeconds;
        P.Z += V.Z * TickSeconds;
    }

    void PointAt(Point3 Next, double Part, double Limit = 0.3)
    {
        const double Size = Next.Size();
        if (Size < 1e-6) return;
        auto& D = Pose.Axis;
        Point3 T{Next.X / Size, Next.Y / Size, Next.Z / Size};
        double Dot = std::clamp(T.X * D.X + T.Y * D.Y + T.Z * D.Z, -1.0, 1.0);
        const double Angle = exact::Acos(Dot);
        if (Angle < 1e-5) return;
        if (Dot < -0.9995)
        {
            T = std::abs(D.Y) < 0.9 ? Point3{D.Z, 0, -D.X} : Point3{1, 0, 0};
            Dot = T.X * D.X + T.Z * D.Z;
        }
        const Point3 Offset{T.X - Dot * D.X, T.Y - Dot * D.Y, T.Z - Dot * D.Z};
        const double Step = std::min(Angle * Part, Limit);
        const double Keep = exact::Cos(Step), Turn = exact::Sin(Step) / Offset.Size();
        const Point3 Result{D.X * Keep + Offset.X * Turn, D.Y * Keep + Offset.Y * Turn, D.Z * Keep + Offset.Z * Turn};
        const double Norm = Result.Size();
        D = {Result.X / Norm, Result.Y / Norm, Result.Z / Norm};
    }

    void SpinAt(double Speed)
    {
        Spin += (Speed - Spin) * (1 - exact::Exp(-9 * TickSeconds));
        Pose.Roll += Spin * TickSeconds;
    }

    void Settle(double Sway = 0)
    {
        constexpr double Tau = exact::Pi * 2;
        const double Rest = Tau * exact::Round((Pose.Roll + Spin * 0.1) / Tau) + Sway;
        Spin += (100 * (Rest - Pose.Roll) - 18 * Spin) * TickSeconds;
        Pose.Roll += Spin * TickSeconds;
    }

    void Follow(const SwordFan& Fan, const Body& Hero, double Time, int Count = 2, int Partner = -1)
    {
        const double At = Partner < 0 ? Slot : (Slot + Partner) * 0.5;
        const auto Goal = Fan.Home(Hero, At, Time, Count, Partner < 0 ? 0 : 0.3);
        Spring(Goal.Place, 15, 0.6, Hero.VX * 0.5, Hero.VZ * 0.5);
        PointAt({Goal.Axis.X + (Pose.Place.X - Goal.Place.X) * 0.6,
                 Goal.Axis.Y + (Pose.Place.Y - Goal.Place.Y) * 0.6,
                 Goal.Axis.Z + (Pose.Place.Z - Goal.Place.Z) * 0.6}, 1 - exact::Exp(-15 * TickSeconds));
        Settle(0.07 * exact::Sin(Time * 1.3 + Slot * 1.1));
    }

    double DistanceToPath(double X, double Z) const
    {
        const auto& A = Previous.Place;
        const double SX = Pose.Place.X - A.X, SZ = Pose.Place.Z - A.Z;
        const double Size = SX * SX + SZ * SZ;
        const double T = Size > 0 ? std::clamp(((X - A.X) * SX + (Z - A.Z) * SZ) / Size, 0.0, 1.0) : 0;
        return Length(X - A.X - SX * T, Z - A.Z - SZ * T);
    }
};
}
