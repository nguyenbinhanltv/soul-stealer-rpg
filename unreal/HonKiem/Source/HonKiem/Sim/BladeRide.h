#pragma once

#include "PondBlade.h"
#include <limits>

namespace hk
{
// Ngự Kiếm Phi Hành. Keep the blade ID through merges and vector reallocation.
struct BladeRide
{
    int Id = 0;
    Direction Head{0, 1};
    double Lean = 0;

    PondBlade* Current(std::span<PondBlade> Blades) const
    {
        if (Id) for (auto& B : Blades) if (B.Id == Id) return &B;
        return nullptr;
    }

    bool StepOn(Ronin& Hero, std::span<PondBlade> Blades)
    {
        PondBlade* Best = nullptr;
        for (auto& B : Blades)
            if (B.Phase == BladePhase::Orbit && !B.PartnerId && (!Best || B.Tier > Best->Tier)) Best = &B;
        if (!Best) return false;
        Id = Best->Id;
        Head = Hero.DashWay;
        Best->Begin(BladePhase::Mounted);
        Best->Struck.clear();
        Hero.SetAction(Action::Ride, 2.2);
        return true;
    }

    void Dismiss(PondBlade* B, bool Shoot)
    {
        Id = 0;
        if (!B || B->Phase != BladePhase::Mounted) return;
        B->Struck.clear();
        B->Begin(Shoot ? BladePhase::Dart : BladePhase::Orbit);
        if (Shoot)
        {
            B->Head = Head;
            B->Flown = 0;
        }
    }

    void Watch(const Ronin& Hero, std::span<PondBlade> Blades)
    {
        if (Hero.Act == Action::Ride) return;
        if (Id) Dismiss(Current(Blades), false);
        Lean = Lean < 0 ? std::min(0.0, Lean + 0.1) : std::max(0.0, Lean - 0.1);
    }

    void Steer(const Body& P, const Input& Command)
    {
        const double D = Length(Command.MoveX(), Command.MoveZ());
        Direction Way = D > 0.1 ? Direction{Command.MoveX() / D, Command.MoveZ() / D} : Head;
        const double Range = Length(P.X, P.Z);
        if (Range > PondRadius - Ronin::Radius - 1.6)
        {
            const double NX = P.X / Range, NZ = P.Z / Range;
            if (Way.X * NX + Way.Z * NZ > 0)
            {
                const double Side = Head.X * NZ - Head.Z * NX < 0 ? -1 : 1;
                const double Along = std::sqrt(1 - 0.12 * 0.12);
                Way = {NZ * Side * Along - NX * 0.12, -NX * Side * Along - NZ * 0.12};
            }
        }
        BendRoundLanterns(Way, P.X, P.Z, Ronin::Radius, std::numeric_limits<double>::infinity());
        constexpr double Max = 4.4 * TickSeconds;
        const double From = exact::Atan2(Head.X, Head.Z);
        const double Turn = std::clamp(TurnBetween(From, exact::Atan2(Way.X, Way.Z)), -Max, Max);
        Lean += (Turn / Max - Lean) * (1 - exact::Exp(-9 * TickSeconds));
        Head = {exact::Sin(From + Turn), exact::Cos(From + Turn)};
    }

    template<class Resolve>
    static void Ram(PondBlade& B, std::span<PondHusk> Foes, double Power, const Body* Rider, Direction Way, Resolve Hit)
    {
        const bool SlashFamily = B.Kind == BladeKind::Slash, Heavy = B.Kind == BladeKind::Crush;
        for (auto& F : Foes)
        {
            if (!F.Target().Hittable || std::find(B.Struck.begin(), B.Struck.end(), F.Id) != B.Struck.end()) continue;
            Direction Push = Way;
            if (Rider)
            {
                const double X = F.Pose.X - Rider->X, Z = F.Pose.Z - Rider->Z;
                if (Length(X, Z) - F.Radius > 0.75) continue;
                const double Aside = X * Way.Z - Z * Way.X < 0 ? -1 : 1;
                Push = {Way.X * 0.5 + Way.Z * Aside, Way.Z * 0.5 - Way.X * Aside};
            }
            else if (B.DistanceToPath(F.Pose.X, F.Pose.Z) >
                     (SlashFamily ? 1.15 : Heavy ? 0.9 : 0.7) * B.Scale() + F.Radius) continue;
            B.Struck.push_back(F.Id);
            const double D = Length(Push.X, Push.Z);
            const bool Strong = F.Wisp ? B.Kind == BladeKind::Pierce : SlashFamily;
            const double Damage = (SlashFamily ? 20 : Heavy ? 34 : 30) * B.Force() * Power *
                (Rider ? 1 : 2) * (Strong ? 1.25 : 1);
            const bool Wound = Strong && F.Wounds < (F.Wisp ? 3 : 1);
            if (Wound)
            {
                ++F.Wounds;
                if (!F.Wisp) ++F.Life.Souls;
            }
            Hit(F, Strike{F.Id, Push.X / D, Push.Z / D, Damage, Rider ? 8.0 : 6.0, 0.4, false, false}, Wound);
        }
    }

    template<class Resolve>
    bool Move(Ronin& Hero, const Input& Command, std::span<PondBlade> Blades, std::span<PondHusk> Foes,
              double Power, bool Called, Resolve Hit)
    {
        auto& P = Hero.Pose;
        auto* B = Current(Blades);
        if (!B || Called || Hero.Age >= Hero.Duration - Epsilon ||
            (!Command.Down(DashHeld) && Hero.Age >= 0.22 - Epsilon))
        {
            P.VX = Head.X * Ronin::Speed;
            P.VZ = Head.Z * Ronin::Speed;
            Hero.SetAction(Action::Idle);
            Dismiss(B, !Called);
            return false;
        }
        Steer(P, Command);
        const double Speed = 13 * SwordFlight::Mix(0.7, 1, SwordFlight::Smooth(Hero.Age / 0.3));
        P.VX = Head.X * Speed;
        P.VZ = Head.Z * Speed;
        Ram(*B, Foes, Power, &P, Head, Hit);
        return true;
    }

    void Carry(PondBlade& B, const Body& P, double Time) const
    {
        const double Back = 2.3 * 0.44;
        B.Spring({P.X - Head.X * Back - P.VX * TickSeconds, 0.42 + 0.03 * exact::Sin(Time * 7),
                  P.Z - Head.Z * Back - P.VZ * TickSeconds}, 32, 1, P.VX, P.VZ);
        B.PointAt({Head.X, 0.05, Head.Z}, 0.45, 0.5);
        B.Settle();
    }

    template<class Resolve>
    static void Dart(PondBlade& B, const Body& P, std::span<PondHusk> Foes, double Power, Resolve Hit)
    {
        constexpr double Step = 32 * TickSeconds;
        B.Flown += Step;
        const auto& Place = B.Pose.Place;
        const double Y = std::max(Place.Y - 0.2 * Step, B.Mix(0.42, 0.95, B.Smooth(B.Flown / 3)));
        B.MoveTo({Place.X + B.Head.X * Step, Y, Place.Z + B.Head.Z * Step});
        B.PointAt({B.Head.X, 0, B.Head.Z}, 0.6);
        B.SpinAt(24);
        Ram(B, Foes, Power, nullptr, B.Head, Hit);
        if (B.Flown < 10 && Length(Place.X, Place.Z) < PondRadius) return;
        B.Struck.clear();
        B.Delay = 0;
        B.Lane = 0;
        B.ReturnTo({P.X, P.Z});
        B.Begin(BladePhase::Recall);
    }
};
}
