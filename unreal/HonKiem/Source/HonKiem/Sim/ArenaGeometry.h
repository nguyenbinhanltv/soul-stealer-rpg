#pragma once

#include "ExactMath.h"
#include <algorithm>
#include <array>
#include <optional>

namespace hk
{
struct Direction
{
    double X = 0;
    double Z = 0;
};

struct Body
{
    double X = 0;
    double Z = 0;
    double VX = 0;
    double VZ = 0;
};

struct Disc
{
    double X;
    double Z;
    double Radius;
};

struct Arc
{
    double Range;
    double HalfAngle;
    double HalfWidth;
};

inline constexpr double PondRadius = 15.0;
inline constexpr Disc Bell{8.4, -0.3, 0.9};
inline constexpr double Epsilon = 1e-6;

inline const std::array<Disc, 9>& Obstacles()
{
    static const auto Stones = [] {
        std::array<Disc, 9> Result{};
        for (int I = 0; I < 8; ++I)
        {
            const double Angle = exact::Pi / 8 + (I * exact::Pi) / 4;
            Result[I] = {exact::Sin(Angle) * 8.2, exact::Cos(Angle) * 8.2, 0.5};
        }
        Result.back() = Bell;
        return Result;
    }();
    return Stones;
}

inline double Length(double X, double Z) { return std::sqrt(X * X + Z * Z); }

inline double TurnBetween(double From, double To)
{
    constexpr double Tau = exact::Pi * 2;
    const double Turn = std::fmod(To - From, Tau);
    return Turn > exact::Pi ? Turn - Tau : Turn < -exact::Pi ? Turn + Tau : Turn;
}

inline bool Within(Arc Shape, double Distance, double Aside, double Radius)
{
    if (Distance - Radius > Shape.Range) return false;
    if (Shape.HalfWidth > 0)
        return std::abs(Aside) < exact::Pi / 2 &&
            std::abs(exact::Sin(Aside)) * Distance - Radius <= Shape.HalfWidth;
    const double Slack = Distance > Radius ? exact::Asin(Radius / Distance) : exact::Pi;
    return std::abs(Aside) <= Shape.HalfAngle + Slack;
}

inline void Slide(Body& Actor, double X, double Z)
{
    const double Speed = Actor.VX * X + Actor.VZ * Z;
    if (Speed <= 0) return;
    Actor.VX -= Speed * X;
    Actor.VZ -= Speed * Z;
}

// Return the last obstacle normal. The pond rim constrains movement without a stone hit.
inline std::optional<Direction> Constrain(Body& Actor, double Radius)
{
    std::optional<Direction> Against;
    for (const Disc& Stone : Obstacles())
    {
        const double DX = Actor.X - Stone.X;
        const double DZ = Actor.Z - Stone.Z;
        const double Width = Stone.Radius + Radius;
        if (DX * DX + DZ * DZ >= Width * Width) continue;
        const double Distance = Length(DX, DZ);
        const double NX = Distance > 0 ? DX / Distance : 1;
        const double NZ = Distance > 0 ? DZ / Distance : 0;
        Actor.X = Stone.X + NX * Width;
        Actor.Z = Stone.Z + NZ * Width;
        Slide(Actor, -NX, -NZ);
        Against = Direction{-NX, -NZ};
    }
    const double Limit = PondRadius - Radius;
    const double Distance = Length(Actor.X, Actor.Z);
    if (Distance > Limit)
    {
        const double NX = Actor.X / Distance, NZ = Actor.Z / Distance;
        Actor.X = NX * Limit;
        Actor.Z = NZ * Limit;
        Slide(Actor, NX, NZ);
    }
    return Against;
}

inline void BendRoundLanterns(Direction& Way, double X, double Z, double Radius, double Distance)
{
    for (const Disc& Stone : Obstacles())
    {
        const double DX = Stone.X - X, DZ = Stone.Z - Z;
        const double Width = Stone.Radius + Radius + 0.3;
        const double Reach = std::min(Distance, 2.4) + Width;
        const double Ahead = DX * Way.X + DZ * Way.Z;
        if (Ahead <= 0 || Ahead > Reach) continue;
        const double Aside = DX * Way.Z - DZ * Way.X;
        if (std::abs(Aside) >= Width) continue;
        const double Bend = (Aside > 0 ? -2.2 : 2.2) * (1 - std::abs(Aside) / Width) * (1 - Ahead / Reach);
        const double WX = Way.X;
        Way.X += Way.Z * Bend;
        Way.Z -= WX * Bend;
        const double Size = Length(Way.X, Way.Z);
        Way.X /= Size;
        Way.Z /= Size;
    }
}

struct RunDistance
{
    double Distance;
    bool Stone;
};

inline double DistanceToRim(double X, double Z, Direction Dir, double Radius)
{
    const double Along = X * Dir.X + Z * Dir.Z;
    const double Gap = Radius * Radius - X * X - Z * Z;
    const double Root = Along * Along + Gap;
    return Root > 0 ? std::sqrt(Root) - Along : -1;
}

inline RunDistance FreeRun(double X, double Z, Direction Dir, double Radius, double Reach)
{
    double Distance = std::min(Reach, std::max(0.0, DistanceToRim(X, Z, Dir, PondRadius - Radius)));
    bool Stone = false;
    for (const Disc& Block : Obstacles())
    {
        const double DX = Block.X - X, DZ = Block.Z - Z;
        const double Ahead = DX * Dir.X + DZ * Dir.Z;
        const double Aside = DX * Dir.Z - DZ * Dir.X;
        const double Room = Block.Radius + Radius;
        if (Ahead <= 0 || std::abs(Aside) >= Room) continue;
        const double Touch = std::max(0.0, Ahead - std::sqrt(Room * Room - Aside * Aside));
        if (Touch > Distance) continue;
        Distance = Touch;
        Stone = true;
    }
    return {Distance, Stone};
}
}
