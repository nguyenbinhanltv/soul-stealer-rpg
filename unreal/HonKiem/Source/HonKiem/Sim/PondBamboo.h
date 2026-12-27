#pragma once

#include "PondRound.h"

namespace hk
{
// Spring presentation only. Positions, basis vectors and cuts stay in the
// source mesh's metre space until the renderer hands them to Interchange.
struct PondBamboo
{
    using Stem = SpringGrove::Stem;
    struct Sway
    {
        int Id = 0;
        double X = 0, Z = 0, VX = 0, VZ = 0, Yaw = 0, Phase = 0;
    };
    struct Part
    {
        Point3 Right, Up, Back, Foot;
        Point3 Tint{1, 1, 1}, Plane, Bend;
        double Along = -1, Heat = 0, Gone = 0, Opens = 0;
        bool Broken = false;

        void Place(Point3 At, double Yaw, double Height, double Width)
        {
            const double S = std::sin(Yaw), C = std::cos(Yaw);
            Right = {C * Width, 0, -S * Width};
            Up = {0, Height, 0};
            Back = {S * Width, 0, C * Width};
            Foot = At;
        }

        void Split(double Heading, int Side, double High)
        {
            const double Slope = std::sin(0.9) * Side;
            Plane = {std::sin(Heading) * Slope, std::cos(0.9) * Side, std::cos(Heading) * Slope};
            Along = High * Plane.Y;
        }
    };

    std::vector<Sway> Swings;
    std::vector<Part> Stalks, Shoots;
    double Wind = 0;

    static double Hash(int Seed)
    {
        const double V = exact::Sin(Seed * 127.1 + 11.7) * 43758.5453;
        return V - std::floor(V);
    }

    static double Smooth(double T, double A, double B)
    {
        const double U = std::clamp((T - A) / (B - A), 0., 1.);
        return U * U * (3 - 2 * U);
    }

    void Feel(const PondEvent& E, std::span<const Stem> List)
    {
        const auto Kick = [&](double X, double Z, double Reach, double Strength, int Except = 0) {
            for (std::size_t I = 0; I < std::min(List.size(), Swings.size()); ++I)
            {
                const auto& S = List[I];
                auto& W = Swings[I];
                if (S.Id != W.Id || S.Id == Except) continue;
                const double DX = S.X - X, DZ = S.Z - Z, Away = std::hypot(DX, DZ);
                if (Away > Reach) continue;
                const double Push = Strength * (1 - Away / Reach) / std::max(Away, 0.3);
                W.VX += DX * Push;
                W.VZ += DZ * Push;
            }
        };
        switch (E.Type)
        {
        case PondCue::GroundImpact:
        case PondCue::RecallCleave: Kick(E.X, E.Z, E.Radius + 4.5, 9); break;
        case PondCue::Skyfall: Kick(E.X, E.Z, E.Radius + 5, 10); break;
        case PondCue::Toll: if (E.Full) Kick(Bell.X, Bell.Z, 16, 9); break;
        case PondCue::BambooCut: Kick(E.X, E.Z, 1.8, 3.5, E.Foe); break;
        case PondCue::BambooSpring:
            for (auto& W : Swings) if (W.Id == E.Foe)
            {
                W.VX += E.DirX * 13;
                W.VZ += E.DirZ * 13;
            }
            break;
        default: break;
        }
    }

    void Swing(Sway& W, const Stem& S, const PondRound& Game, double Dt, double Time) const
    {
        const double Gust = 0.34 * (0.75 + 0.45 * std::sin(Time * 0.83 + W.Phase) +
                                    0.2 * std::sin(Time * 2.1 + W.Phase * 3));
        double ToX = Wind * 0.86 * Gust, ToZ = Wind * 0.51 * Gust;
        const auto Brush = [&](const Body& P, double Radius) {
            const double DX = S.X - P.X, DZ = S.Z - P.Z, Away = std::hypot(DX, DZ);
            if (Away > Radius + 0.8) return;
            const double Push = 1.5 * (1 - Away / (Radius + 0.8)) / std::max(Away, 0.05);
            ToX += DX * Push;
            ToZ += DZ * Push;
        };
        Brush(Game.Hero.Pose, 0.35);
        for (const auto& Foe : Game.Foes) if (Foe.Alive()) Brush(Foe.Pose, Foe.Radius);
        W.VX += ((ToX - W.X) * 6.4 * 6.4 - W.VX * 2 * 0.1 * 6.4) * Dt;
        W.VZ += ((ToZ - W.Z) * 6.4 * 6.4 - W.VZ * 2 * 0.1 * 6.4) * Dt;
        W.X += W.VX * Dt;
        W.Z += W.VZ * Dt;
    }

    static Point3 Curve(const Sway& W, double X, double Z, double From, double Scale)
    {
        const double C = std::cos(W.Yaw), S = std::sin(W.Yaw);
        return {(X * C - Z * S) / Scale, From, (X * S + Z * C) / Scale};
    }

    void Topple(const Stem& S, const Sway& W, const Part& Base, double Scale, double Since)
    {
        const double Down = Since - S.Lands();
        const double Gone = Smooth(Down, 1.3, 2.3);
        if (Gone >= 1) return;
        const double X = std::sin(S.Heading), Z = std::cos(S.Heading), Wait = S.Hostile ? 0 : 0.07;
        const double P = std::clamp((Since - Wait) / (S.Lands() - Wait), 0., 1.);
        const double TestX = S.X + X * 2.5, TestZ = S.Z + Z * 2.5;
        const double Lies = TestX * TestX + TestZ * TestZ < 6.1 * 6.1 ? 0.07 : -0.06 + 0.03;
        const double Slid = 0.2 * Smooth(P, 0, 0.35), Drops = Smooth(P, 0.3, 1);
        const double Bounce = Down > 0 ? std::abs(std::sin(Down * 11)) * std::exp(-Down * 6) : 0;
        const double Angle = exact::Pi / 2 * std::pow(P, 2.3) - 0.075 * Bounce;
        const double Shift = Slid * 0.6 + 0.25 * Drops;
        const double High = (1 - Drops) * (S.Notch - Slid * 0.75) + Drops * Lies + 0.1 * Bounce - 0.3 * Gone;
        const double A = std::sin(Angle), B = std::cos(Angle);
        const auto Rotate = [&](Point3 V) {
            const double Dot = (Z * V.X - X * V.Z) * (1 - B);
            return Point3{V.X * B + X * V.Y * A + Z * Dot, V.Y * B - (X * V.X + Z * V.Z) * A,
                          V.Z * B + Z * V.Y * A - X * Dot};
        };
        Part Top = Base;
        Top.Right = Rotate(Base.Right);
        Top.Up = Rotate(Base.Up);
        Top.Back = Rotate(Base.Back);
        Top.Foot = {S.X + X * Shift - X * A * S.Notch, High - B * S.Notch, S.Z + Z * Shift - Z * A * S.Notch};
        const double Lag = Down < 0 ? -1.15 * P * P : -1.15 * std::exp(-Down * 5) * std::abs(std::cos(Down * 12));
        const double Keeps = 1 - Smooth(Since, 0, 0.3);
        Top.Bend = Curve(W, X * Lag + W.X * Keeps, Z * Lag + W.Z * Keeps, S.Notch / Scale, Scale);
        Top.Heat = S.Broken ? 0 : 3.2 * std::exp(-Since * 3.2);
        Top.Gone = Gone;
        Top.Split(S.Heading - W.Yaw, 1, S.Notch / Scale);
        Stalks.push_back(Top);
    }

    void Draw(const Stem& S, const Sway& W, const Frame& F)
    {
        const double Scale = S.Height / 6, Age = S.Age + (F.Alpha - 1) * TickSeconds;
        if (Age <= 0 && S.Cut < 0) return;
        const double Shade = 0.84 + 0.26 * Hash(S.Id * 3 + 1);
        Part Base;
        Base.Tint = {Shade * (0.92 + 0.2 * Hash(S.Id * 5 + 2)), Shade, Shade};
        if (S.Cut >= 0)
        {
            const double Since = std::max(0., S.Cut + ((S.Hostile ? F.FoeAlpha : F.Alpha) - 1) * TickSeconds);
            Base.Place({S.X, 0, S.Z}, W.Yaw, Scale, Scale);
            Base.Heat = S.Broken ? 0 : 3.2 * std::exp(-Since * 2.4);
            Base.Broken = S.Broken;
            Base.Split(S.Heading - W.Yaw, -1, S.Notch / Scale);
            Stalks.push_back(Base);
            Topple(S, W, Base, Scale, Since);
            return;
        }
        const double Share = std::clamp((Age - 0.1) / 1.4, 0., 1.) - 1;
        const double Grown = 1 + 1.95 * Share * Share * Share + 0.95 * Share * Share;
        Base.Place({S.X, -(1 - Grown) * (S.Height + 0.3), S.Z}, W.Yaw, Scale, Scale);
        Base.Bend = Curve(W, W.X, W.Z, 0, Scale);
        Base.Opens = 1 - Smooth(Age, 1.5, 1.9);
        Stalks.push_back(Base);
        if (Age > 2) return;
        const double Up = std::clamp(Age / 0.2, 0., 1.) - 1;
        const double Comes = 1 + 2.7 * Up * Up * Up + 1.7 * Up * Up, Goes = Smooth(Age, 0.7, 2);
        const double Size = Scale * (0.95 + 0.4 * Hash(S.Id));
        Shoots.emplace_back().Place({S.X, -0.55 * (1 - Comes) - 0.6 * Goes, S.Z},
                                   Hash(S.Id * 7) * 6.28, Size, Size * (1 + 0.5 * Goes));
    }

    void Update(const PondRound& Game, const Frame& F, double Time)
    {
        const auto& List = Game.Grove.Stalks;
        Stalks.clear();
        Shoots.clear();
        Swings.resize(List.size());
        if (List.empty()) return;
        const double Gust = 0.5 + 0.5 * std::sin(Time * 0.37) * std::sin(Time * 0.83 + 1.7);
        Wind = 0.5 * (0.55 + 0.9 * Gust);
        for (std::size_t I = 0; I < List.size(); ++I)
        {
            const auto& S = List[I];
            auto& W = Swings[I];
            if (W.Id != S.Id) W = {S.Id, 0, 0, 0, 0, Hash(S.Id) * exact::Pi * 2, Hash(S.Id * 11) * 6.28};
            if (S.Cut < 0) Swing(W, S, Game, std::min(F.FoeDt, 0.05), Time);
            Draw(S, W, F);
        }
    }
};
}
