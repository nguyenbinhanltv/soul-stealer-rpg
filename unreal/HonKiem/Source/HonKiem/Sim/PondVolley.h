#pragma once

#include "PondLock.h"
#include "BladeWheel.h"

namespace hk
{
enum class PairPhase { Ready, Flying, Recalling, Cooldown, Turning };
enum class BladePhase { Orbit, Aim, Flight, Hold, Recall, Riding };
enum class PairEvent { VolleyLaunch, BladeLaunch, BladeImpact, RecallStart, BladeReturn, Ground, Cleave };

struct PondBlade : SwordFlight
{
    BladePhase Phase = BladePhase::Orbit;
    int TargetId = 0, Id = 0, PartnerId = 0;
    double Bearing = 0;
    double Spacing = 0;
    double SettleLeft = 0;
    std::vector<int> Struck;

    int StrikeAt(std::size_t I) const { return I < Struck.size() ? Struck[I] : 0; }

    void Begin(BladePhase Next)
    {
        Phase = Next;
        PhaseTime = 0;
    }

    void Retarget(std::span<const PondHusk> Foes, bool Tracking)
    {
        if (!TargetId) return;
        const auto* Enemy = PondLock{TargetId}.Find(Foes);
        if (!Enemy || !Enemy->Alive())
        {
            Enemy = PondLock::Nearest(Foes, Aim.X, Aim.Z, 5);
            TargetId = Enemy ? Enemy->Id : 0;
        }
        if (!Enemy) return;
        if (!Tracking)
        {
            Aim = {Enemy->Pose.X, Enemy->Pose.Z};
            return;
        }
        const double Near = Kind == BladeKind::Crush ? Enemy->Radius * 0.6 : 0;
        const double X = Enemy->Pose.X - Head.X * Near + Head.Z * Spacing - Aim.X;
        const double Z = Enemy->Pose.Z - Head.Z * Near - Head.X * Spacing - Aim.Z;
        const double Gap = Length(X, Z);
        const double Part = Gap > 0.25 ? 0.25 / Gap : 1;
        Aim.X += X * Part;
        Aim.Z += Z * Part;
    }

    void AimAt(const Body& P, int Count)
    {
        const double X = Aim.X - P.X, Z = Aim.Z - P.Z;
        const double Gap = std::max(0.5, Length(X, Z)), NX = X / Gap, NZ = Z / Gap;
        const double Aside = ((Count - 1) / 2.0 - Slot) * 0.36;
        Spring({P.X + NZ * Aside + NX * 0.15, 2.05 + 0.2 - 0.12 * Aside * Aside,
                P.Z - NX * Aside + NZ * 0.15}, 21, 0.85, P.VX, P.VZ);
        PointAt({NX, Kind == BladeKind::Crush ? 1.3 : std::clamp((1.1 - Pose.Place.Y) / Gap, -0.5, 0.0), NZ},
                1 - exact::Exp(-17 * TickSeconds));
        Settle();
        if (PhaseTime >= Delay)
        {
            Aim.X += NZ * Spacing;
            Aim.Z -= NX * Spacing;
        }
    }
};

// Tap cast and recall in the ordinary two-Husk fixture. No school, blessings,
// bonus tiers or director. Use stable foe IDs when a dead Husk leaves the list.
struct PondVolley
{
    SwordFan Fan;
    BladeWheel Hub;

    void Mount(PondBlade& B)
    {
        B.Begin(BladePhase::Riding);
        B.From = {B.Pose.Place.X - Hub.X, B.Pose.Place.Y, B.Pose.Place.Z - Hub.Z};
        B.Bearing = Hub.Place(B.Slot, static_cast<int>(Blades.size()));
    }

    template<class Resolve>
    void Drive(std::span<PondHusk> Foes, double Power, Resolve Hit)
    {
        double Total = 0;
        for (auto& B : Blades)
        {
            if (B.Phase == BladePhase::Orbit && !B.SettleLeft) Mount(B);
            if (B.Phase != BladePhase::Riding) continue;
            const int Base = B.Kind == BladeKind::Slash ? 20 : B.Kind == BladeKind::Pierce ? 30 : 34;
            Total += Base * B.Force() * Power;
        }
        for (auto& Foe : Foes)
        {
            Foe.Spared = CountDown(Foe.Spared);
            const double X = Hub.X - Foe.Pose.X, Z = Hub.Z - Foe.Pose.Z, D = Length(X, Z);
            if (Foe.Alive() && Foe.Anim != Gait::Spawn && D >= 3.5 * 0.7 && D <= 7)
            {
                const double Pull = (2.4 * (1 - exact::Exp(-9 * TickSeconds))) / D;
                Foe.Life.Push.X += X * Pull;
                Foe.Life.Push.Z += Z * Pull;
            }
            if (Foe.Spared > 0 || D - Foe.Radius > 3.5 || !Foe.Target().Hittable) continue;
            const double Size = std::max(D, 0.1);
            const double DX = (-Z + X * 0.55) / Size, DZ = (X + Z * 0.55) / Size;
            const double Norm = Length(DX, DZ);
            Hit(Foe, Strike{Foe.Id, Norm > 0 ? DX / Norm : 0, Norm > 0 ? DZ / Norm : 1,
                            Total * 0.4, 2.6, 0, false, false});
            Foe.Spared = 0.2;
        }
    }
    std::vector<PondBlade> Blades;
    PairPhase Phase = PairPhase::Ready;
    double Time = 0, Buffer = 0, Age = 0, Cooldown = 0;
    bool Wanted = false;
    double ReturnPower = 0;
    int ReturningCount = 0;
    std::vector<int> Connected;

    double Gathered(int Id)
    {
        const int Before = static_cast<int>(std::count(Connected.begin(), Connected.end(), Id));
        Connected.push_back(Id);
        return 1 + 0.1 * Before;
    }

    void Reset(const Ronin& Hero, int FirstId = 1)
    {
        *this = {};
        Fan.Yaw = Hero.Facing;
        Blades.resize(2);
        Blades[1].Kind = BladeKind::Pierce;
        int Slot = 0;
        for (auto& B : Blades)
        {
            B.Slot = Slot++;
            B.Id = FirstId + B.Slot;
            B.Previous = B.Pose = Fan.Home(Hero.Pose, B.Slot, 0);
        }
    }

    void BeginStep(const Input& Command)
    {
        Time += TickSeconds;
        Hub.Buffer = Command.Down(Wheel) ? 0.2 : CountDown(Hub.Buffer);
        Buffer = Command.Down(Volley) ? 0.2 : CountDown(Buffer);
        for (auto& B : Blades)
        {
            B.Previous = B.Pose;
            B.PhaseTime += TickSeconds;
        }
    }

    void Spread(PondBlade& B, int Side) const
    {
        int Same = 0, Order = 0;
        for (const auto& Other : Blades)
        {
            if (Other.Kind != B.Kind) continue;
            if (B.Id == Other.Id) Order = Same;
            ++Same;
        }
        B.Side = Order % 2 ? -Side : Side;
        B.Lane = Order / 2;
        const double Gap = B.Kind == BladeKind::Pierce ? 0.5 : B.Kind == BladeKind::Crush ? 0.9 : 0;
        B.Spacing = Gap * ((Same - 1) / 2.0 - Order);
    }

    void Release(Ronin& Hero, std::span<const PondHusk> Foes, RunRandom& Random)
    {
        const int Side = Random.Sign();
        Buffer = Hub.Buffer = Age = 0;
        Wanted = false;
        Connected.clear();
        Phase = PairPhase::Flying;
        int Order = 0;
        for (auto& B : Blades)
        {
            if (B.Phase != BladePhase::Riding) continue;
            const double Heading = Hub.Angle + B.Bearing;
            const PondHusk* Best = nullptr;
            double BestCost = std::numeric_limits<double>::infinity();
            for (const auto& Foe : Foes)
            {
                const double X = Foe.Pose.X - Hub.X, Z = Foe.Pose.Z - Hub.Z;
                const double Distance = Length(X, Z);
                if (!Foe.Target().Hittable || Distance > PondLock::Range) continue;
                int Taken = 0;
                for (const auto& Other : Blades)
                {
                    if (&B == &Other) break;
                    if (Other.Phase == BladePhase::Riding && Other.TargetId == Foe.Id) ++Taken;
                }
                const double Cost = std::abs(TurnBetween(Heading, exact::Atan2(X, Z))) +
                    Distance * 0.08 + Taken * 1.4 + (B.Kind == (Foe.Wisp ? BladeKind::Pierce : BladeKind::Slash) ? -1 : 0);
                if (Cost >= BestCost) continue;
                BestCost = Cost;
                Best = &Foe;
            }
            B.TargetId = Best ? Best->Id : 0;
            if (Best) B.Aim = {Best->Pose.X, Best->Pose.Z};
            else
            {
                const double X = Hub.X + exact::Sin(Heading) * 7;
                const double Z = Hub.Z + exact::Cos(Heading) * 7;
                const double D = Length(X, Z), Fit = D > 14 ? 14 / D : 1;
                B.Aim = {X * Fit, Z * Fit};
            }
            B.Struck.clear();
            B.Delay = B.PhaseTime + 0.05 * Order++;
            Spread(B, Side);
        }
        for (auto& B : Blades)
        {
            if (B.Phase != BladePhase::Riding) continue;
            if (std::none_of(Blades.begin(), Blades.end(), [&](const auto& Other) {
                return &Other != &B && Other.Phase == BladePhase::Riding && Other.TargetId == B.TargetId;
            })) B.Spacing = 0;
        }
        if (Hero.Act == Action::Idle || Hero.Act == Action::Run) Hero.SetAction(Action::Cast, 0.45);
    }

    template<class Emit>
    void Plan(Ronin& Hero, const PondLock& Lock, std::span<const PondHusk> Foes, RunRandom& Random, Emit Notify)
    {
        auto& P = Hero.Pose;
        if (Phase == PairPhase::Ready)
        {
            if (Buffer == 0 || Hero.Act == Action::Dash) return;
            Buffer = Age = 0;
            Wanted = false;
            Phase = PairPhase::Flying;
            Connected.clear();
            const auto* Target = Lock.Find(Foes);
            if (!Target) Target = PondLock::Nearest(Foes, P.X, P.Z);
            const int Side = Random.Sign();
            for (auto& B : Blades)
            {
                B.Begin(BladePhase::Aim);
                B.Delay = 0.28 + 0.06 * B.Slot;
                B.Struck.clear();
                Spread(B, Side);
                B.TargetId = Target ? Target->Id : 0;
                if (Target) B.Aim = {Target->Pose.X, Target->Pose.Z};
                else
                {
                    const double X = P.X + exact::Sin(Hero.Facing) * 8, Z = P.Z + exact::Cos(Hero.Facing) * 8;
                    const double Range = Length(X, Z);
                    const double Fit = Range > 14 ? 14 / Range : 1;
                    B.Aim = {X * Fit, Z * Fit};
                }
            }
            Hero.SetAction(Action::Cast, 0.45);
            Notify(PairEvent::VolleyLaunch, 0);
        }
        else if (Phase == PairPhase::Flying)
        {
            Age += TickSeconds;
            if (Buffer > 0)
            {
                Wanted = true;
                Buffer = 0;
            }
            if (!Wanted && Age < 2.6) return;
            for (const auto& B : Blades) if (B.Phase != BladePhase::Hold) return;
            int Left = 0, Right = 0;
            ReturnPower = 0;
            ReturningCount = 0;
            const auto* Target = Lock.Find(Foes);
            for (auto& B : Blades)
            {
                B.ReturnTo({P.X, P.Z});
                ReturnPower += B.Force();
                ++ReturningCount;
                B.Begin(BladePhase::Recall);
                const double Aside = Target ? (Target->Pose.X - B.Pose.Place.X) * B.Head.Z -
                                              (Target->Pose.Z - B.Pose.Place.Z) * B.Head.X : 0;
                const bool GoLeft = std::abs(Aside) > 0.8 ? Aside > 0 : Left <= Right;
                B.Side = GoLeft ? 1 : -1;
                B.Lane = std::min(2, GoLeft ? Left++ : Right++);
                B.Delay = 0.045 * B.Slot;
                B.Struck.clear();
            }
            Phase = PairPhase::Recalling;
            if (Hero.Act == Action::Idle || Hero.Act == Action::Run || (Wanted && Hero.Act != Action::Dash))
                Hero.SetAction(Action::Recall, 0.45);
            Notify(PairEvent::RecallStart, 0);
        }
        else if (Phase == PairPhase::Recalling)
        {
            for (const auto& B : Blades) if (B.Phase == BladePhase::Recall) return;
            Phase = PairPhase::Cooldown;
            Cooldown = 2.2;
            if (ReturningCount >= 3) Notify(PairEvent::Cleave, 0);
        }
        else
        {
            Cooldown = CountDown(Cooldown);
            if (Cooldown == 0) Phase = PairPhase::Ready;
        }
    }

    template<class Resolve>
    void Cut(PondBlade& B, std::span<PondHusk> Foes, double Power, bool Returning, Resolve Hit)
    {
        const bool SlashFamily = B.Kind == BladeKind::Slash, Heavy = B.Kind == BladeKind::Crush;
        const double Reach = (SlashFamily ? 1.15 : Heavy ? 0.9 : 0.7) * B.Scale();
        for (auto& Foe : Foes)
        {
            const auto Already = [&](const PondBlade& Other) {
                return std::find(Other.Struck.begin(), Other.Struck.end(), Foe.Id) != Other.Struck.end();
            };
            if (!Foe.Target().Hittable || Already(B) ||
                B.DistanceToPath(Foe.Pose.X, Foe.Pose.Z) > Reach + Foe.Radius) continue;
            B.Struck.push_back(Foe.Id);
            const double Speed = Length(B.V.X, B.V.Z);
            const double DX = Speed > 0 ? B.V.X / Speed : 0, DZ = Speed > 0 ? B.V.Z / Speed : 1;
            const double Gather = Returning ? 1.35 : Gathered(Foe.Id);
            const bool Strong = Foe.Wisp ? B.Kind == BladeKind::Pierce : SlashFamily;
            const double Damage = (SlashFamily ? 20 : Heavy ? 34 : 30) * B.Force() * Power *
                Gather * (Strong ? 1.25 : 1);
            const bool Wound = Strong && Foe.Wounds < (Foe.Wisp ? 3 : 1);
            if (Wound)
            {
                ++Foe.Wounds;
                if (!Foe.Wisp) ++Foe.Life.Souls;
            }
            Hit(Foe, Strike{Foe.Id, DX, DZ, Damage, (SlashFamily ? 3.5 : Heavy ? 6 : 3) * 0.8,
                            SlashFamily ? 0.15 : Heavy ? 0.3 : 0.2, false, false}, Wound, B.Kind, Returning);
        }
    }

    template<class Emit, class Resolve>
    void Advance(Ronin& Hero, const PondLock& Lock, std::span<PondHusk> Foes, double Power,
                 RunRandom& Random, bool ReleaseNow, Emit Notify, Resolve Hit)
    {
        const int Count = static_cast<int>(Blades.size());
        if (ReleaseNow) Release(Hero, Foes, Random);
        else if (Phase != PairPhase::Turning) Plan(Hero, Lock, Foes, Random, Notify);
        Hub.Spin(Hero.Pose, Phase == PairPhase::Turning);
        for (auto& B : Blades)
        {
            switch (B.Phase)
            {
            case BladePhase::Orbit:
            {
                int Partner = -1;
                if (B.PartnerId) for (const auto& Other : Blades) if (Other.Id == B.PartnerId) Partner = Other.Slot;
                B.Follow(Fan, Hero.Pose, Time, Count, Partner);
                break;
            }
            case BladePhase::Riding:
                Hub.Ride(B, B.Bearing, Count);
                if (Phase != PairPhase::Turning && B.PhaseTime >= B.Delay)
                {
                    B.Retarget(Foes, false);
                    const double X = B.Aim.X - B.Pose.Place.X, Z = B.Aim.Z - B.Pose.Place.Z;
                    const double D = std::max(0.5, Length(X, Z));
                    B.Aim.X += (Z / D) * B.Spacing;
                    B.Aim.Z -= (X / D) * B.Spacing;
                    B.Launch();
                    B.Begin(BladePhase::Flight);
                    Notify(PairEvent::BladeLaunch, B.Id);
                }
                break;
            case BladePhase::Aim:
                B.Retarget(Foes, false);
                B.AimAt(Hero.Pose, Count);
                if (B.PhaseTime >= B.Delay)
                {
                    B.Launch();
                    B.Begin(BladePhase::Flight);
                    Notify(PairEvent::BladeLaunch, B.Id);
                }
                break;
            case BladePhase::Flight:
            {
                if (B.Beyond < 0) B.Retarget(Foes, true);
                const bool Impact = B.Fly();
                const bool Heavy = B.Kind == BladeKind::Crush;
                if (!Heavy) Cut(B, Foes, Power, false, Hit);
                if (Impact) Notify(PairEvent::BladeImpact, B.Id);
                if (Impact && Heavy)
                {
                    Notify(PairEvent::Ground, B.Slot);
                    for (auto& Foe : Foes)
                    {
                        const double X = Foe.Pose.X - B.Aim.X, Z = Foe.Pose.Z - B.Aim.Z;
                        const double Gap = Length(X, Z);
                        if (!Foe.Target().Hittable || Gap - Foe.Radius > 2.6 * B.Scale()) continue;
                        const double DX = X != 0 ? X : B.Head.X, DZ = Z != 0 ? Z : B.Head.Z;
                        const double D = Length(DX, DZ);
                        const double Damage = 34 * B.Force() * Power * Gathered(Foe.Id);
                        Hit(Foe, Strike{Foe.Id, D > 0 ? DX / D : 0, D > 0 ? DZ / D : 1,
                                      Damage, Gap < 0.6 ? 3.5 : 6, 0.7, false, false}, false, B.Kind, false);
                    }
                }
                if (B.Landed)
                {
                    B.Rest();
                    B.Begin(BladePhase::Hold);
                }
                break;
            }
            case BladePhase::Hold: B.Linger(); break;
            case BladePhase::Recall:
            {
                const bool Arrived = B.FlyHome(Fan.Home(Hero.Pose, B.Slot, Time, Count));
                if (B.PhaseTime > B.Delay) Cut(B, Foes, Power, true, Hit);
                if (Arrived)
                {
                    B.Begin(BladePhase::Orbit);
                    B.SettleLeft = 0.45;
                    Notify(PairEvent::BladeReturn, B.Id);
                }
                break;
            }
            }
        }
    }
};
}
