#pragma once

#include "ArenaGeometry.h"
#include "RunInput.h"
#include "RunRandom.h"
#include <span>
#include <vector>

namespace hk
{
enum class Form { Fall, Thrust, Whirl, Rise };

struct Cut
{
    Arc Shape;
    double Power;
    double Push;
    double Stagger;
    double Stride;
};

inline constexpr Cut DrawCut{{4.1, 1.4, 0}, 2.6, 4, 0.9, 0};
inline constexpr Cut Forms[] = {
    {{2.6, 1.3, 0}, 1.65, 5, 0, 0},
    {{4.6, 0, 0.55}, 1.6, 7.5, 0.25, 6},
    {{3, 3.15, 0}, 1.4, 6.5, 0.3, -5.5},
    {{2.8, 1.05, 0}, 1.5, 1.6, 0, 0},
};

inline Form FormOf(const Input& Command, double Heading)
{
    if (Length(Command.MoveX(), Command.MoveZ()) <= 0.1) return Form::Fall;
    const double Off = std::abs(TurnBetween(Heading, exact::Atan2(Command.MoveX(), Command.MoveZ())));
    return Off < 0.9 ? Form::Thrust : Off > 2.2 ? Form::Whirl : Form::Rise;
}

struct Mark
{
    int Id;
    double X, Z, Radius;
    bool Hittable;
    bool Alive;
};

inline const Mark* ClosestFoe(const Body& Hero, double Facing, double Reach, std::span<const Mark> Targets)
{
    const Mark* Best = nullptr;
    double Score = std::numeric_limits<double>::infinity();
    for (const auto& Foe : Targets)
    {
        if (!Foe.Hittable) continue;
        const double DX = Foe.X - Hero.X, DZ = Foe.Z - Hero.Z;
        const double Gap = Length(DX, DZ) - Foe.Radius;
        if (Gap > Reach) continue;
        const double Cost = Gap + 0.3 * std::abs(TurnBetween(Facing, exact::Atan2(DX, DZ)));
        if (Cost >= Score) continue;
        Best = &Foe;
        Score = Cost;
    }
    return Best;
}

struct Strike
{
    int Id;
    double DirX, DirZ;
    double Damage;
    double Push, Stagger;
    bool Critical;
    bool Rising;
};

struct Katana
{
    bool Drawn = false;
    bool Landed = false;
    int Combo = 0;
    int NextCombo = 0;
    int Target = 0;
    double Facing = 0.4;
    Form Style = Form::Fall;

    double Duration(double Speed) const { return (Drawn ? 0.56 : Combo == 2 ? 0.52 : 0.4) / Speed; }
    double LandsAt(double DurationSeconds) const { return DurationSeconds * (Drawn ? 0.23 : 0.34); }

    Cut Spec() const
    {
        if (Drawn) return DrawCut;
        if (Combo == 2) return Forms[static_cast<int>(Style)];
        return {{2.6, 1.3, 0}, Combo == 0 ? 1.0 : 1.1, 2.4, 0, 0};
    }

    void Begin(const Body& Hero, const Mark* Foe, const Input& Command, bool Home, bool Linked, double Way)
    {
        Drawn = Home;
        Combo = Linked && !Home ? NextCombo : 0;
        NextCombo = (Combo + 1) % 3;
        Landed = false;
        Target = Foe ? Foe->Id : 0;
        Facing = Foe ? exact::Atan2(Foe->X - Hero.X, Foe->Z - Hero.Z) : Way;
        Style = Combo == 2 ? FormOf(Command, Facing) : Form::Fall;
    }

    // Resolve immediately. Death and soul release consume RNG before the next target.
    template<class ResolveStrike>
    void Land(const Body& Hero, std::span<const Mark> Targets, RunRandom& Random, double DamageMul,
              bool Still, ResolveStrike Resolve, int Thunder = 0)
    {
        if (Landed) return;
        Landed = true;
        const auto Current = Spec();
        for (const auto& Foe : Targets)
        {
            if (!Foe.Hittable) continue;
            const double DX = Foe.X - Hero.X, DZ = Foe.Z - Hero.Z;
            const double Distance = Length(DX, DZ);
            const double Aside = TurnBetween(Facing, exact::Atan2(DX, DZ));
            if (!Within(Current.Shape, Distance, Aside, Foe.Radius)) continue;
            const bool Critical = Random.Chance(0.12 + 0.06 * Thunder) || Drawn || Still;
            const double Damage = 15 * Current.Power * DamageMul * (Critical ? 2 : 1);
            Resolve(Strike{Foe.Id, Distance > 0 ? DX / Distance : 0, Distance > 0 ? DZ / Distance : 1,
                           Damage, Current.Push, Current.Stagger, Critical, Style == Form::Rise});
        }
    }
};

struct Burst
{
    double VX, VY, VZ;
    int Value;
    double Hover, Bend;
};

inline void ReleaseSouls(RunRandom& Random, int Souls, std::vector<Burst>& Out)
{
    const int Count = std::min(14, Souls);
    constexpr double Tau = 2 * exact::Pi;
    const double Start = Random.Range(0, Tau);
    for (int I = 0; I < Count; ++I)
    {
        const double Angle = Start + (double(I) / Count) * Tau + Random.Range(-0.3, 0.3);
        const double Outwards = Random.Range(1.4, 2.6) + Count * 0.12;
        const double VY = Random.Range(4.4, 6.4);
        const double Hover = 0.12 + I * 0.045 + Random.Range(0, 0.14);
        const int Side = Random.Sign();
        const double Bend = Side * Random.Range(2.4, 4.2);
        Out.push_back({exact::Sin(Angle) * Outwards, VY, exact::Cos(Angle) * Outwards,
                       Souls / Count + (I < Souls % Count ? 1 : 0), Hover, Bend});
    }
}
}
