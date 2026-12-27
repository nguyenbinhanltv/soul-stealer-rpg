#pragma once

#include "PondHusk.h"

namespace hk
{
struct WispShot
{
    int Id, Owner;
    double X, Z, VX, VZ, Damage;
    double Age = 0;
    bool Spent = false;
    static constexpr double Radius = 0.28;

    void Fly()
    {
        Age += TickSeconds;
        X += VX * TickSeconds;
        Z += VZ * TickSeconds;
    }

    bool Expired() const
    {
        if (Age > 6 || Length(X, Z) > PondRadius + Radius) return true;
        for (const auto& Stone : Obstacles())
            if (Length(X - Stone.X, Z - Stone.Z) < Stone.Radius + Radius * 0.5) return true;
        return false;
    }

    const PondHusk* Prey(std::span<const PondHusk> Foes) const
    {
        const double Back = exact::Atan2(-VX, -VZ);
        const PondHusk* Best = nullptr;
        double Least = std::numeric_limits<double>::infinity();
        for (const auto& Foe : Foes)
        {
            if (!Foe.Target().Hittable) continue;
            if (Foe.Id == Owner) return &Foe;
            const double DX = Foe.Pose.X - X, DZ = Foe.Pose.Z - Z;
            const double Cost = Length(DX, DZ) * (1 + std::abs(TurnBetween(Back, exact::Atan2(DX, DZ))));
            if (Cost >= Least) continue;
            Least = Cost;
            Best = &Foe;
        }
        return Best;
    }
};

struct SpringShots
{
    std::vector<WispShot> Out, Returned;

    template<class Notify>
    void Shatter(double X, double Z, double Reach, Notify End)
    {
        std::erase_if(Out, [&](const WispShot& B) {
            if (Length(B.X - X, B.Z - Z) - B.Radius > Reach) return false;
            End();
            return true;
        });
    }

    void Shoot(const PondHusk& Foe, int Id)
    {
        const double S = exact::Sin(Foe.Facing), C = exact::Cos(Foe.Facing);
        Out.push_back({Id, Foe.Id, Foe.Pose.X + S * 0.6, Foe.Pose.Z + C * 0.6, S * 6, C * 6, Foe.Harm});
    }

    std::optional<Mark> Coming(const Body& Hero) const
    {
        std::optional<Mark> Result;
        double Notice = 0.5;
        for (const auto& B : Out)
        {
            if (B.Spent) continue;
            const double DX = Hero.X - B.X, DZ = Hero.Z - B.Z;
            const double Speed = Length(B.VX, B.VZ);
            const double Ahead = (DX * B.VX + DZ * B.VZ) / Speed;
            if (Ahead < 0 || std::abs(DX * B.VZ - DZ * B.VX) / Speed > 1 || Ahead / Speed >= Notice) continue;
            Notice = Ahead / Speed;
            Result = Mark{0, B.X, B.Z, B.Radius, true, true};
        }
        return Result;
    }

    bool Turn(const Body& Hero, const Katana& K, double Power, std::span<const PondHusk> Foes, int& LastId, Direction& Center)
    {
        const Arc Shape = K.Drawn ? DrawCut.Shape : K.Combo == 2 && K.Style == Form::Whirl ?
            Forms[2].Shape : Forms[0].Shape;
        Center = {};
        const auto Count = std::erase_if(Out, [&](const WispShot& B) {
            const double X = B.X - Hero.X, Z = B.Z - Hero.Z;
            if (B.Spent || Length(X, Z) - B.Radius > Shape.Range ||
                std::abs(TurnBetween(K.Facing, exact::Atan2(X, Z))) > Shape.HalfAngle) return false;
            Center.X += B.X;
            Center.Z += B.Z;
            const auto* Foe = B.Prey(Foes);
            const double A = Foe ? exact::Atan2(Foe->Pose.X - B.X, Foe->Pose.Z - B.Z) : exact::Atan2(X, Z);
            Returned.push_back({++LastId, Foe ? Foe->Id : 0, B.X, B.Z, exact::Sin(A) * 17, exact::Cos(A) * 17,
                                15 * 2 * 2.2 * Power});
            return true;
        });
        if (!Count) return false;
        Center.X /= double(Count);
        Center.Z /= double(Count);
        return true;
    }

    template<class Hit, class BurnOut>
    void Home(std::span<PondHusk> Foes, Hit StrikeFoe, BurnOut End)
    {
        std::erase_if(Returned, [&](WispShot& B) {
            for (const auto& Foe : Foes)
            {
                if (Foe.Id != B.Owner || !Foe.Target().Hittable) continue;
                const double From = exact::Atan2(B.VX, B.VZ);
                const double To = exact::Atan2(Foe.Pose.X - B.X, Foe.Pose.Z - B.Z);
                const double A = From + std::clamp(TurnBetween(From, To), -5 * TickSeconds, 5 * TickSeconds);
                B.VX = exact::Sin(A) * 17;
                B.VZ = exact::Cos(A) * 17;
                break;
            }
            B.Fly();
            for (auto& Foe : Foes)
            {
                if (!Foe.Target().Hittable || Length(Foe.Pose.X - B.X, Foe.Pose.Z - B.Z) > Foe.Radius + B.Radius)
                    continue;
                const double Speed = Length(B.VX, B.VZ);
                const double Damage = std::max(B.Damage, Foe.Wisp ? double(Foe.MaxHealth) : 0.0);
                StrikeFoe(Foe, Strike{Foe.Id, B.VX / Speed, B.VZ / Speed, Damage, 5, 0.9, true, false});
                End(B, true);
                return true;
            }
            if (B.Age < 2.4 - Epsilon && Length(B.X, B.Z) < PondRadius + 1.5) return false;
            End(B, false);
            return true;
        });
    }
};
}
