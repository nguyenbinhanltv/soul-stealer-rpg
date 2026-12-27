#pragma once

#include "PondVolley.h"

namespace hk
{
// Vạn Kiếm Quy Tông. The action, invulnerability, slowed enemy clock and rain have different end times.
struct SpringMyriad
{
    enum class Stage { Rise, Gather, Fall };
    bool Active = false;
    double Time = 0, X = 0, Z = 0, Buffer = 0;
    int PreyId = 0, Before = 0;
    bool Awed() const { return Active && Time < .75; }
    bool Calling() const { return Active && Time < 3.45; }

    bool Heed(const Input& Command, const Ronin& P, double& Intent)
    {
        Buffer = Command.Down(Myriad) ? .35 : CountDown(Buffer);
        if (Active || Buffer <= 0 || Intent < 1) return false;
        Active = true;
        Time = Buffer = Intent = 0;
        PreyId = 0;
        X = P.Pose.X;
        Z = P.Pose.Z;
        return true;
    }

    void Follow(std::span<const PondHusk> Foes)
    {
        for (const auto& Foe : Foes)
            if (Foe.Id == PreyId)
            {
                X = Foe.Pose.X;
                Z = Foe.Pose.Z;
                return;
            }
    }

    void Gather(const Ronin& P, std::span<const PondHusk> Foes)
    {
        double Best = 0;
        for (const auto& Foe : Foes)
        {
            if (!Foe.Target().Hittable || Length(Foe.Pose.X - P.Pose.X, Foe.Pose.Z - P.Pose.Z) > 15) continue;
            double Worth = 0;
            for (const auto& Other : Foes)
                if (Other.Alive() && Length(Other.Pose.X - Foe.Pose.X, Other.Pose.Z - Foe.Pose.Z) <= 4.6)
                    Worth += Other.Life.HP * (&Other == &Foe ? 1.5 : 1.);
            if (Worth <= Best) continue;
            Best = Worth;
            PreyId = Foe.Id;
        }
        constexpr double Edge = PondRadius * .7;
        X = std::clamp(P.Pose.X + exact::Sin(P.Facing) * 4, -Edge, Edge);
        Z = std::clamp(P.Pose.Z + exact::Cos(P.Facing) * 4, -Edge, Edge);
        Follow(Foes);
    }

    template<class Resolve, class Emit>
    void Advance(Ronin& P, std::span<const PondBlade> Blades, std::span<PondHusk> Foes, BladeStrength Strength,
                 Resolve Hit, Emit Notify)
    {
        if (!Active) return;
        const double Prior = Time;
        Time += TickSeconds;
        const auto Passes = [&](double At) { return Prior < At - Epsilon && Time >= At - Epsilon; };
        if (Calling()) P.Invulnerable = std::max(P.Invulnerable, TickSeconds * 2);
        if (Passes(.75)) Notify(Stage::Rise, P.Pose.X, P.Pose.Z);
        const auto Power = [&] {
            double Total = 0;
            for (const auto& Blade : Blades) Total += Strength.Damage(Blade);
            return Total;
        };
        for (int Beat = 0; Beat < 8; ++Beat)
        {
            if (!Passes(1.15 + Beat * .2)) continue;
            const double Damage = Power() * .45;
            for (auto& Foe : Foes)
            {
                if ((Foe.Id - Before + Beat) % 2 != 0 || !Foe.Target().Hittable) continue;
                const double DX = Foe.Pose.X - P.Pose.X, DZ = Foe.Pose.Z - P.Pose.Z, D = Length(DX, DZ);
                if (D - Foe.Radius <= 15)
                    Hit(Foe, Strike{Foe.Id, D > 0 ? DX / D : 0, D > 0 ? DZ / D : 1, Damage, 1.2, .2, false, false});
            }
        }
        if (Passes(2.75))
        {
            Gather(P, Foes);
            Notify(Stage::Gather, X, Z);
        }
        if (Time > 2.75 && Time < 3.2) Follow(Foes);
        if (Passes(3.45))
        {
            const double Whole = Power() * 3;
            Notify(Stage::Fall, X, Z);
            for (auto& Foe : Foes)
            {
                const double DX = Foe.Pose.X - X, DZ = Foe.Pose.Z - Z, D = Length(DX, DZ);
                if (!Foe.Target().Hittable || D - Foe.Radius > 4.6) continue;
                const double Share = 1 - (1 - .45) * std::clamp((D - Foe.Radius) / 4.6, 0., 1.);
                Hit(Foe, Strike{Foe.Id, D > 0 ? DX / D : 0, D > 0 ? DZ / D : 1, Whole * Share, 9, 1.5, true, false});
            }
        }
        if (Passes(4.05)) Active = false;
    }
};
}
