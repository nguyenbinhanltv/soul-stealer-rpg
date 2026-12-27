#pragma once

#include "SwordFan.h"

namespace hk
{
enum class BladeKind { Slash, Pierce, Crush };

// Keep family independent of slot. Merges can reorder the fan.
struct SwordFlight : FlyingSword
{
    BladeKind Kind = BladeKind::Slash;
    int Tier = 1;
    double Scale() const
    {
        constexpr double Factors[] = {0, 1, 1.06, 1.14, 1.22, 1.34};
        return Factors[Tier];
    }
    double Force() const
    {
        constexpr double Factors[] = {0, 1, 2.1, 4.3, 8.8, 18};
        return Factors[Tier];
    }
    Direction Aim, Head{0, 1};
    Point3 From;
    int Side = 1, Lane = 0;
    double PhaseTime = 0, Delay = 0, Span = 0, Duration = 0, Flown = 0, Beyond = -1;
    bool Landed = false;

    static double Bezier(double A, double B, double C, double D, double U)
    {
        const double W = 1 - U;
        return W * W * W * A + 3 * W * W * U * B + 3 * W * U * U * C + U * U * U * D;
    }

    static double Smooth(double T)
    {
        const double X = std::clamp(T, 0.0, 1.0);
        return X * X * (3 - 2 * X);
    }

    static double Mix(double A, double B, double T) { return A + (B - A) * T; }

    void SetOut(Direction To)
    {
        From = Pose.Place;
        const double X = To.X - From.X, Z = To.Z - From.Z;
        Span = Length(X, Z);
        if (Span > 0.05) Head = {X / Span, Z / Span};
        Flown = 0;
        Beyond = -1;
        Landed = false;
    }

    double Width() const
    {
        constexpr double Lanes[] = {1, 0.6, 0.35};
        return std::clamp(Span * 0.42, 1.3, 3.6) * Lanes[Lane];
    }

    void Launch()
    {
        SetOut(Aim);
        Duration = Kind == BladeKind::Slash ? std::clamp((Span + Width() * 1.3) / 24, 0.32, 0.72) :
            Kind == BladeKind::Crush ? std::clamp((Span + 6.5) / 18, 0.55, 0.95) : Span / 36;
    }

    // Nhạn Hành accelerates along a straight lane. Only the sabre brakes and stays aloft.
    void BeginGlide(Direction Way, double Aside)
    {
        const auto& P = Pose.Place;
        SetOut({P.X + Way.X, P.Z + Way.Z});
        const double Tip = Kind == BladeKind::Slash ? 0 : (Kind == BladeKind::Pierce ? 1.5 : 1.2) * Scale();
        const double Rim = DistanceToRim(P.X + Way.Z * Aside, P.Z - Way.X * Aside, Way, PondRadius - 0.4);
        Span = std::clamp(Rim - Tip, 0.5, 9.5);
    }

    bool FlyAbreast(double Aside)
    {
        const bool Floats = Kind == BladeKind::Slash;
        const double Step = 21 * std::min(1., PhaseTime / 0.1) * TickSeconds;
        const double Speed = Floats ? std::min(Step, (Span - Flown) * 0.22 + 0.004) : Step;
        Flown += std::min(Speed, Span - Flown);
        const double Left = Span - Flown, Out = Smooth(Flown / 3);
        const double X = From.X + Head.X * Flown + Head.Z * Aside * Out;
        const double Z = From.Z + Head.Z * Flown - Head.X * Aside * Out;
        const double Cruise = Mix(From.Y, Kind == BladeKind::Crush ? 1.7 : 1, Out);
        if (Floats)
        {
            MoveTo({X, Cruise, Z});
            const double Across = exact::Cos(0.5) * Side, Back = exact::Sin(0.5);
            PointAt({Head.Z * Across - Head.X * Back, 0.06, -Head.X * Across - Head.Z * Back}, 0.35);
            SpinAt(18 * std::min(1., Left));
            Landed = Left < 0.02;
            return false;
        }
        const bool Needle = Kind == BladeKind::Pierce;
        const double Pitch = Needle ? 0.75 : 1.4;
        const double Shown = (Needle ? 1.5 : 1.2) * Scale() - 0.3;
        const double Ground = exact::Sin(Pitch) * Shown, Dip = Smooth(Left / 2.4);
        const double Target = Mix(Ground, Cruise, Dip), Height = Pose.Place.Y;
        const double Y = Height < Target ? std::min(Target, Height + 0.4) : std::max(Target, Height - 0.4);
        MoveTo({X, Y, Z});
        if (Needle) PointDown(Pitch * (1 - Dip), 0.6);
        else PointDown((Pitch + (2 * exact::Pi) * std::floor(Span / 7)) * (Flown / Span), 1);
        SpinAt(Needle ? 16 : 0);
        Landed = Left <= 0 && Y <= Ground;
        if (Landed) Aim = {X + Head.X * exact::Cos(Pitch) * Shown, Z + Head.Z * exact::Cos(Pitch) * Shown};
        return Landed;
    }

    void ReturnTo(Direction Home)
    {
        SetOut(Home);
        Duration = std::clamp(0.32 + Span / 24, 0.42, 0.85);
    }

    void PointDown(double Pitch, double Part)
    {
        const double Flat = exact::Cos(Pitch);
        PointAt({Head.X * Flat, -exact::Sin(Pitch), Head.Z * Flat}, Part);
    }

    void Steer(double Step)
    {
        if (Beyond >= 0) return;
        const double X = Aim.X - Pose.Place.X, Z = Aim.Z - Pose.Place.Z;
        const double Ahead = X * Head.X + Z * Head.Z;
        if (Ahead <= Step)
        {
            Beyond = 0;
            return;
        }
        if (Ahead < 1.2) return;
        const double Turn = std::clamp((X * Head.Z - Z * Head.X) / Length(X, Z), -0.06, 0.06);
        const double NX = Head.X + Head.Z * Turn, NZ = Head.Z - Head.X * Turn;
        const double Size = Length(NX, NZ);
        Head = {NX / Size, NZ / Size};
    }

    bool Thrust()
    {
        const double Step = 36 * std::min(1.0, PhaseTime / 0.07) * TickSeconds;
        Steer(Step);
        const double Shown = 1.5 * Scale() - 0.3;
        const double Tip = exact::Cos(0.75) * Shown;
        const auto& P = Pose.Place;
        const double ToRim = DistanceToRim(P.X, P.Z, Head, PondRadius - 0.4) - Tip;
        const double Left = std::max(0.0, Beyond < 0 ? ToRim : std::min(ToRim, 3.5 - Tip - Beyond));
        const double Go = std::min(Step, Left);
        Flown += Go;
        if (Beyond >= 0) Beyond += Go;
        const double Dip = Smooth((Left - Go) / 2.3);
        const double Cruise = Mix(From.Y, 1.1, Smooth(Flown / 2.6));
        const double Ground = exact::Sin(0.75) * Shown;
        const double Target = Mix(Ground, Cruise, Dip);
        const double Y = P.Y < Target ? std::min(Target, P.Y + 0.4) : std::max(Target, P.Y - 0.4);
        MoveTo({P.X + Head.X * Go, Y, P.Z + Head.Z * Go});
        PointDown(0.75 * (1 - Dip), 0.6);
        SpinAt(16);
        Landed = Left - Go <= 0 && Y <= Ground;
        if (Landed) Aim = {P.X + Head.X * Tip, P.Z + Head.Z * Tip};
        return Landed;
    }

    bool Swing()
    {
        const double W = Width() * Side;
        const double AX = Head.Z * W, AZ = -Head.X * W;
        const double NX = AX * 0.95 - Head.X * Span * 0.12, NZ = AZ * 0.95 - Head.Z * Span * 0.12;
        const double T = PhaseTime / Duration;
        SpinAt(Beyond < 0 ? 18 : 0);
        if (T < 1)
        {
            const double U = exact::Pow(T, 1.35);
            MoveTo({Bezier(From.X, From.X + AX * 1.15 + Head.X * Span * 0.1, Aim.X + NX, Aim.X, U),
                    Bezier(From.Y, From.Y + 0.15, 1.1 + 0.3, 1.1, U),
                    Bezier(From.Z, From.Z + AZ * 1.15 + Head.Z * Span * 0.1, Aim.Z + NZ, Aim.Z, U)});
            const double Speed = std::max(1.0, Length(V.X, V.Z));
            PointAt({Head.X + (0.5 * V.X) / Speed, 0.05, Head.Z + (0.5 * V.Z) / Speed}, 0.4);
            return false;
        }
        const bool Crossing = Beyond < 0;
        Beyond = PhaseTime - Duration;
        const double Reach = Length(NX, NZ);
        const Direction Out{-NX / Reach, -NZ / Reach};
        const double Drift = std::clamp(DistanceToRim(Aim.X, Aim.Z, Out, PondRadius - 0.4), 0.0, 2.1);
        const double Speed = (3 * Reach * 1.35) / Duration;
        const double Glide = Drift * (1 - exact::Exp((-Beyond * Speed) / std::max(Drift, 0.01)));
        MoveTo({Aim.X + Out.X * Glide, 1.1 + 0.08 * Glide, Aim.Z + Out.Z * Glide});
        Landed = Beyond >= 0.34;
        return Crossing;
    }

    bool Lob()
    {
        const double T = std::min(1.0, PhaseTime / Duration);
        const double U = exact::Pow(T, 1.15);
        const double Shown = 1.2 * Scale() - 0.3;
        const double Grip = exact::Cos(1.4) * Shown, Ground = exact::Sin(1.4) * Shown;
        const bool Rising = U < 0.46;
        const double Fall = Rising ? 1 - U / 0.46 : (U - 0.46) / (1 - 0.46);
        const double Y = Mix(5, Rising ? From.Y : Ground, Fall * Fall);
        MoveTo({Mix(From.X, Aim.X - Head.X * Grip, U), Y, Mix(From.Z, Aim.Z - Head.Z * Grip, U)});
        PointDown(Mix(-1.1, 1.4, Smooth((U - 0.15) / 0.6)), 0.6);
        SpinAt(6 * (1 - T));
        Landed = T >= 1;
        return Landed;
    }

    bool Fly() { return Kind == BladeKind::Slash ? Swing() : Kind == BladeKind::Pierce ? Thrust() : Lob(); }

    void Rest()
    {
        const auto& P = Pose.Place;
        From = {P.X + V.X * TickSeconds, P.Y, P.Z + V.Z * TickSeconds};
    }

    void Linger()
    {
        if (Kind == BladeKind::Slash)
        {
            Spring({From.X, From.Y + 0.06 * exact::Sin(PhaseTime * 2.4), From.Z}, 7, 1);
            Settle();
            return;
        }
        const bool Heavy = Kind == BladeKind::Crush;
        const double Quiver = (Heavy ? 0.04 : 0.1) * exact::Exp(-6 * PhaseTime) * exact::Sin(40 * PhaseTime);
        MoveTo(Pose.Place);
        PointDown((Heavy ? 1.4 : 0.75) + Quiver, 0.7);
        Spin = 0;
    }

    bool FlyHome(const SwordPose& Home)
    {
        const double Since = PhaseTime - Delay;
        if (Since <= 0)
        {
            MoveTo(Pose.Place);
            return false;
        }
        const double T = std::min(1.0, Since / Duration);
        const double U = T * T * (1.9 - 0.9 * T);
        constexpr double Lanes[] = {0.45, 0.85, 1.25};
        const double W = std::clamp(Span * 0.35, 1.2, 2.8) * Lanes[Lane] * Side;
        const double AX = Head.Z * W, AZ = -Head.X * W;
        const auto& H = Home.Place;
        MoveTo({Bezier(From.X, From.X + AX - Head.X * 0.5, H.X + AX * 0.6 - Head.X * 1.3, H.X, U),
                Bezier(From.Y, From.Y + 1.1, H.Y + 0.4, H.Y, U),
                Bezier(From.Z, From.Z + AZ - Head.Z * 0.5, H.Z + AZ * 0.6 - Head.Z * 1.3, H.Z, U)});
        const double Speed = std::max(4.0, Length(V.X, V.Z));
        const double Blend = Smooth((T - 0.6) / 0.4);
        PointAt({Mix((-0.6 * V.X) / Speed + (0.8 * AX) / std::abs(W), Home.Axis.X, Blend),
                 Mix(0.1, Home.Axis.Y, Blend),
                 Mix((-0.6 * V.Z) / Speed + (0.8 * AZ) / std::abs(W), Home.Axis.Z, Blend)}, 0.28);
        if (T < 0.7) SpinAt(22);
        else Settle();
        return T >= 1;
    }
};
}
