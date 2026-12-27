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

// Shared yaw spring, formation change and fractional meeting slots from fan.ts and places.ts.
struct SwordFan
{
    double Yaw = 0, Rate = 0, Fold = 0;

    void Advance(const Ronin& Hero)
    {
        Rate += (170 * TurnBetween(Yaw, Hero.Facing) - 19 * Rate) * TickSeconds;
        Yaw += Rate * TickSeconds;
        Fold += ((Hero.Act == Action::Dash || Hero.Act == Action::Ride ? 1 : 0) - Fold) * (1 - exact::Exp(-12 * TickSeconds));
    }

    enum class Layout { Peacock, BellRing, Geese };
    Layout Current = Layout::Peacock, Before = Layout::Peacock;
    double Elapsed = 1, Turn = 0, Rest = 1.5;
    bool Spent = false;

    void Change()
    {
        Before = Current;
        Current = Layout((int(Current) + 1) % 3);
        Elapsed = 0;
    }

    bool Close(bool Ringed)
    {
        Elapsed += TickSeconds;
        Turn += 0.8 * TickSeconds;
        Rest = std::max(CountDown(Rest), Ringed ? 0. : 1.5);
        if (Rest > 0 || !Spent) return false;
        Spent = false;
        return true;
    }

    double RingAngle(double Slot, int Count) const { return Turn + Slot * (2 * exact::Pi) / Count; }

    double Midpoint(int Slot, int Partner, int Count) const
    {
        const double Mid = (Slot + Partner) * 0.5;
        return Current == Layout::BellRing && std::abs(Slot - Partner) > Count / 2. ? Mid + Count / 2. : Mid;
    }

    SwordPose Place(Layout Kind, const Body& Hero, double Slot, double Time, int Count, double Raise) const
    {
        if (Kind == Layout::Peacock) return Peacock(Hero, Slot, Time, Count, Raise);
        if (Kind == Layout::BellRing)
        {
            const double Angle = RingAngle(Slot, Count);
            const double X = exact::Sin(Angle), Z = exact::Cos(Angle);
            const double Radius = 0.98 * (1 - 0.3 * Fold);
            const double Lean = 0.62 + 0.05 * exact::Sin(Time * 1.7 + Slot * 2.1);
            return {{Hero.X + X * Radius, 1.95 + Raise * 0.8, Hero.Z + Z * Radius},
                    {X * exact::Sin(Lean), -exact::Cos(Lean), Z * exact::Sin(Lean)}};
        }
        const double FX = exact::Sin(Yaw), FZ = exact::Cos(Yaw);
        const double Wing = (Count - 1) / 2. - Slot, Step = std::abs(Wing);
        const double Spread = std::min(1., Step * 2), Back = 1.22 + 0.4 * ((Count - 1) / 2. - Step);
        const double Swept = Back + (exact::Pi * 0.94 - Back) * std::max(1 - Spread, 0.55 * Fold);
        const double Angle = Wing < 0 ? -Swept : Swept;
        const double Ahead = exact::Cos(Angle), Aside = exact::Sin(Angle);
        const double X = FX * Ahead + FZ * Aside, Z = FZ * Ahead - FX * Aside;
        const double Slope = 0.2 * (1 - 0.6 * Fold) + 0.09 * exact::Sin(Time * 2.3 - Step * 0.8) + Raise * 0.7;
        const double Height = std::min(Slope, 0.95), Level = std::sqrt(1 - Height * Height);
        return {{Hero.X - FX * 0.22 + X * 0.36, 1.4 + 0.3 * Slope, Hero.Z - FZ * 0.22 + Z * 0.36},
                {X * Level, Height, Z * Level}};
    }

    SwordPose Home(const Body& Hero, double Slot, double Time, int Count = 2, double Raise = 0, int Original = -1) const
    {
        auto Goal = Place(Current, Hero, Slot, Time, Count, Raise);
        const double T = (Elapsed - 0.035 * (Original < 0 ? Slot : Original)) / 0.42;
        if (T >= 1 || Before == Current) return Goal;
        const auto Old = Place(Before, Hero, Slot, Time, Count, Raise);
        const double U = std::clamp(T, 0., 1.), There = U * U * (3 - 2 * U);
        const auto Blend = [There](const Point3& From, const Point3& To) {
            return Point3{From.X + (To.X - From.X) * There, From.Y + (To.Y - From.Y) * There,
                          From.Z + (To.Z - From.Z) * There};
        };
        Goal.Place = Blend(Old.Place, Goal.Place);
        Goal.Place.Y += 0.4 * 4 * There * (1 - There);
        Goal.Axis = Blend(Old.Axis, Goal.Axis);
        return Goal;
    }

    SwordPose Peacock(const Body& Hero, double Slot, double Time, int Count = 2, double Raise = 0) const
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
        const double At = Partner < 0 ? Slot : Fan.Midpoint(Slot, Partner, Count);
        const auto Goal = Fan.Home(Hero, At, Time, Count, Partner < 0 ? 0 : 0.3, Slot);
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
