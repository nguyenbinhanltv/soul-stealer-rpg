#pragma once

#include "BladeRide.h"
#include "BladeWheel.h"
#include <optional>

namespace hk
{
enum class PairPhase { Ready, Flying, Recalling, Cooldown, Turning, Pointing };
enum class PairEvent { VolleyLaunch, BladeLaunch, BladeImpact, RecallStart, BladeReturn, Ground, Cleave, Assigned, Loosed, Spent };

struct PondVolley
{
    SwordFan Fan;
    BladeWheel Hub;
    BladeRide Ride;
    std::optional<Direction> Blocked;

    bool Ringed() const
    {
        return Fan.Current == SwordFan::Layout::BellRing && std::count_if(Blades.begin(), Blades.end(),
            [](const auto& B) { return B.Phase == BladePhase::Orbit; }) >= 2;
    }

    int Swell(const Body& Hero, Direction Blow)
    {
        int Responding = 0;
        double Closest = -2;
        for (auto& B : Blades)
        {
            if (B.Phase != BladePhase::Orbit) continue;
            const double X = B.Pose.Place.X - Hero.X, Z = B.Pose.Place.Z - Hero.Z;
            const double Size = std::max(Length(X, Z), 0.1);
            B.V.X += X / Size * 13;
            B.V.Z += Z / Size * 13;
            const double Facing = -(X * Blow.X + Z * Blow.Z) / Size;
            if (Facing > Closest)
            {
                Closest = Facing;
                Responding = B.Id;
            }
        }
        return Responding;
    }

    void Mount(PondBlade& B)
    {
        B.Begin(BladePhase::Riding);
        B.From = {B.Pose.Place.X - Hub.X, B.Pose.Place.Y, B.Pose.Place.Z - Hub.Z};
        B.Bearing = Hub.Place(B.Slot, static_cast<int>(Blades.size()));
    }

    template<class Resolve>
    void Drive(std::span<PondHusk> Foes, BladeStrength Power, Resolve Hit)
    {
        double Total = 0;
        for (auto& B : Blades)
        {
            if (B.Phase == BladePhase::Orbit && !B.SettleLeft) Mount(B);
            if (B.Phase != BladePhase::Riding) continue;
            Total += Power.Damage(B);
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
    SwordFan::Layout Outbound = SwordFan::Layout::Peacock;
    PairPhase Phase = PairPhase::Ready;
    double Time = 0, Buffer = 0, Age = 0, Cooldown = 0;
    bool Wanted = false, Held = false, Holds = false, Pointed = false;
    double MarkLeft = 0;
    int Marks = 0, LookId = 0;

    bool Abreast() const { return Outbound == SwordFan::Layout::Geese && !Pointed; }
    double ReturnPower = 0;
    int ReturningCount = 0;
    std::vector<int> Connected;

    double Gathered(int Id)
    {
        if (Outbound != SwordFan::Layout::Peacock) return 1;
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
        Held = Command.Down(VolleyHeld);
        Hub.Buffer = Command.Down(Wheel) ? 0.2 : CountDown(Hub.Buffer);
        Buffer = Command.Down(Volley) ? 0.2 : CountDown(Buffer);
        for (auto& B : Blades)
        {
            B.Previous = B.Pose;
            B.PhaseTime += TickSeconds;
        }
    }

    void Spread(PondBlade& B, int Side, bool Launching = false) const
    {
        int Same = 0, Order = 0;
        for (const auto& Other : Blades)
        {
            if (Other.Kind != B.Kind) continue;
            if (Launching && Other.Phase != BladePhase::Orbit && Other.Phase != BladePhase::Aim) continue;
            if (B.Id == Other.Id) Order = Same;
            ++Same;
        }
        B.Side = Order % 2 ? -Side : Side;
        B.Lane = Order / 2;
        const double Gap = B.Kind == BladeKind::Pierce ? 0.5 : B.Kind == BladeKind::Crush ? 0.9 : 0;
        B.Spacing = Gap * ((Same - 1) / 2.0 - Order);
    }

    const PondHusk* PreyFor(const PondBlade& B, std::span<const PondHusk> Foes, BladePhase Group,
                           Direction Center, double Heading) const
    {
        const PondHusk* Best = nullptr;
        double BestCost = std::numeric_limits<double>::infinity();
        for (const auto& Foe : Foes)
        {
            const double X = Foe.Pose.X - Center.X, Z = Foe.Pose.Z - Center.Z;
            const double Distance = Length(X, Z);
            if (!Foe.Target().Hittable || Distance > PondLock::Range) continue;
            int Taken = 0;
            for (const auto& Other : Blades)
            {
                if (Other.Phase != Group) continue;
                if (Group != BladePhase::Aim && &B == &Other) break;
                if ((Group == BladePhase::Aim ? Other.MarkId : Other.TargetId) == Foe.Id) ++Taken;
            }
            const double Cost = std::abs(TurnBetween(Heading, exact::Atan2(X, Z))) +
                Distance * 0.08 + Taken * 1.4 + (B.Kind == (Foe.Wisp ? BladeKind::Pierce : BladeKind::Slash) ? -1 : 0);
            if (Cost >= BestCost) continue;
            BestCost = Cost;
            Best = &Foe;
        }
        return Best;
    }

    void BeginMarks(bool Hold)
    {
        Holds = Hold;
        Pointed = false;
        Marks = LookId = 0;
    }

    template<class Emit>
    void ChooseMarks(Ronin& Hero, std::span<const PondHusk> Foes, RunRandom& Random, Emit Notify)
    {
        const auto Pick = [&](const PondBlade& B) {
            return PreyFor(B, Foes, BladePhase::Aim, {Hero.Pose.X, Hero.Pose.Z}, Hero.Facing);
        };
        if (Held && Hero.Act == Action::Pointing && Hero.Age < 2.6)
        {
            MarkLeft = CountDown(MarkLeft);
            if (MarkLeft > 0) return;
            for (auto& B : Blades)
            {
                if (B.Phase != BladePhase::Aim || B.MarkId) continue;
                const auto* Prey = Pick(B);
                if (!Prey) return;
                B.MarkId = B.TargetId = LookId = Prey->Id;
                MarkLeft = 0.13;
                Notify(PairEvent::Assigned, LookId, B.Id, Marks++);
                return;
            }
            return;
        }

        Phase = PairPhase::Flying;
        Age = 0;
        int Order = 0;
        for (auto& B : Blades)
            if (B.Phase == BladePhase::Aim && B.MarkId) B.Delay = B.PhaseTime + 0.05 * Order++;
        const int Total = Order;
        for (auto& B : Blades)
        {
            if (B.Phase != BladePhase::Aim || B.MarkId) continue;
            const auto* Prey = Pick(B);
            B.TargetId = Prey ? Prey->Id : 0;
            B.Delay = B.PhaseTime + 0.05 * Order++;
        }
        SpreadHunters(BladePhase::Aim, Random.Sign());
        if (Hero.Act == Action::Pointing) Hero.SetAction(Action::Cast, 0.45);
        Notify(PairEvent::Loosed, 0, 0, Total);
    }

    template<class Emit>
    static bool Spend(PondBlade& B, const PondHusk& Foe, Emit Notify)
    {
        if (B.MarkId != Foe.Id) return false;
        B.MarkId = 0;
        Notify(PairEvent::Spent, Foe.Id, B.Id);
        return true;
    }

    void Hunt(std::span<const PondHusk> Foes, int Side, BladePhase Group, Direction Center)
    {
        int Order = 0;
        for (auto& B : Blades)
        {
            if (B.Phase != Group) continue;
            const double Heading = Group == BladePhase::Riding ? Hub.Angle + B.Bearing :
                Fan.RingAngle(B.Slot, static_cast<int>(Blades.size()));
            const auto* Best = PreyFor(B, Foes, Group, Center, Heading);
            B.TargetId = Best ? Best->Id : 0;
            if (Best) B.Aim = {Best->Pose.X, Best->Pose.Z};
            else
            {
                const double X = Center.X + exact::Sin(Heading) * 7;
                const double Z = Center.Z + exact::Cos(Heading) * 7;
                const double D = Length(X, Z), Fit = D > 14 ? 14 / D : 1;
                B.Aim = {X * Fit, Z * Fit};
            }
            B.Struck.clear();
            if (Group == BladePhase::Riding) B.Delay = B.PhaseTime + 0.05 * Order++;
        }
        SpreadHunters(Group, Side);
    }

    void SpreadHunters(BladePhase Group, int Side)
    {
        for (auto& B : Blades)
        {
            if (B.Phase != Group) continue;
            Spread(B, Side);
            if (std::none_of(Blades.begin(), Blades.end(), [&](const auto& Other) {
                return &Other != &B && Other.Phase == Group && Other.TargetId == B.TargetId;
            })) B.Spacing = 0;
        }
    }

    void Release(Ronin& Hero, std::span<const PondHusk> Foes, RunRandom& Random)
    {
        const int Side = Random.Sign();
        Buffer = Hub.Buffer = Age = 0;
        Wanted = false;
        Connected.clear();
        Phase = PairPhase::Flying;
        BeginMarks(false);
        Outbound = SwordFan::Layout::BellRing;
        Hunt(Foes, Side, BladePhase::Riding, {Hub.X, Hub.Z});
        if (Hero.Act == Action::Idle || Hero.Act == Action::Run) Hero.SetAction(Action::Cast, 0.45);
    }

    template<class Emit>
    void Plan(Ronin& Hero, const PondLock& Lock, std::span<const PondHusk> Foes, RunRandom& Random, BladeStrength Power, Emit Notify)
    {
        auto& P = Hero.Pose;
        if (Phase == PairPhase::Ready)
        {
            if (Buffer == 0 || Hero.Act == Action::Dash || Hero.Act == Action::Ride || Hero.Act == Action::Calling ||
                std::none_of(Blades.begin(), Blades.end(), [](const auto& B) { return B.Phase == BladePhase::Orbit; }))
                return;
            Buffer = Age = 0;
            Wanted = false;
            Phase = PairPhase::Flying;
            Connected.clear();
            const auto* Target = Lock.Find(Foes);
            if (!Target) Target = PondLock::Nearest(Foes, P.X, P.Z);
            const int Side = Random.Sign();
            BeginMarks(Held);
            Outbound = Fan.Current;
            const bool BellAim = Outbound == SwordFan::Layout::BellRing, Flock = Outbound == SwordFan::Layout::Geese;
            if (BellAim) Hunt(Foes, Side, BladePhase::Orbit, {P.X, P.Z});
            const double Gap = BellAim ? 0.04 : Flock ? 0 : 0.06;
            for (auto& B : Blades)
            {
                if (B.Phase != BladePhase::Orbit) continue;
                B.Begin(BladePhase::Aim);
                B.Delay = 0.28 + Gap * B.Slot;
                if (BellAim) continue;
                B.Struck.clear();
                if (Flock) B.Side = B.Slot > (Blades.size() - 1) / 2. ? -1 : 1;
                else Spread(B, Side, true);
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
        else if (Phase == PairPhase::Pointing) ChooseMarks(Hero, Foes, Random, Notify);
        else if (Phase == PairPhase::Flying)
        {
            Age += TickSeconds;
            if (Holds)
            {
                Holds = Held && Hero.Act == Action::Cast;
                if (Holds && Age >= 0.2)
                {
                    Holds = false;
                    Pointed = true;
                    MarkLeft = 0;
                    Phase = PairPhase::Pointing;
                    Hero.SetAction(Action::Pointing);
                    return;
                }
            }
            if (Buffer > 0)
            {
                Wanted = true;
                Buffer = 0;
            }
            if (!Wanted && Age < 2.6) return;
            for (const auto& B : Blades)
                if (B.Phase == BladePhase::Riding || B.Phase == BladePhase::Aim || B.Phase == BladePhase::Flight) return;
            int Left = 0, Right = 0;
            ReturnPower = 0;
            ReturningCount = 0;
            const auto* Target = Lock.Find(Foes);
            for (auto& B : Blades)
            {
                if (B.Phase != BladePhase::Hold) continue;
                B.ReturnTo({P.X, P.Z});
                ReturnPower += B.Force();
                ++ReturningCount;
                B.Begin(BladePhase::Recall);
                const double Aside = Target ? (Target->Pose.X - B.Pose.Place.X) * B.Head.Z -
                                              (Target->Pose.Z - B.Pose.Place.Z) * B.Head.X : 0;
                const bool GoLeft = std::abs(Aside) > 0.8 ? Aside > 0 : Left <= Right;
                B.Side = GoLeft ? 1 : -1;
                B.Lane = std::min(2, GoLeft ? Left++ : Right++);
                B.Delay = 0.045 * (ReturningCount - 1);
                B.MarkId = 0;
                B.Struck.clear();
            }
            Phase = PairPhase::Recalling;
            if (Hero.Act == Action::Idle || Hero.Act == Action::Run || (Wanted && Hero.Act != Action::Dash && Hero.Act != Action::Ride && Hero.Act != Action::Calling))
                Hero.SetAction(Action::Recall, 0.45);
            Notify(PairEvent::RecallStart, 0);
        }
        else if (Phase == PairPhase::Recalling)
        {
            for (const auto& B : Blades) if (B.Phase == BladePhase::Recall) return;
            Phase = PairPhase::Cooldown;
            Cooldown = Power.Cooldown();
            if (ReturningCount >= 3) Notify(PairEvent::Cleave, 0);
        }
        else
        {
            Cooldown = CountDown(Cooldown);
            if (Cooldown == 0) Phase = PairPhase::Ready;
        }
    }

    template<class Resolve, class Emit>
    void Cut(PondBlade& B, std::span<PondHusk> Foes, BladeStrength Power, bool Returning, Resolve Hit, Emit Notify)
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
            const bool Marked = Spend(B, Foe, Notify);
            const bool Flock = !Returning && Abreast();
            const double Gather = Returning ? 1.35 : Flock ? (Heavy ? 0.9 : 1.2) : Gathered(Foe.Id);
            const bool Strong = Foe.Wisp ? B.Kind == BladeKind::Pierce : SlashFamily;
            const double Damage = Power.Damage(B) *
                Gather * (Marked ? 1.5 : 1) * (Strong ? 1.25 : 1);
            Hit(Foe, Strike{Foe.Id, DX, DZ, Damage, (SlashFamily ? 3.5 : Heavy ? 6 : 3) * 0.8 * (Flock ? 2.4 : 1),
                            SlashFamily ? 0.15 : Heavy ? 0.3 : 0.2, Marked, false}, Strong, B.Kind, Returning);
        }
    }

    template<class Emit, class Resolve, class ResolveRide>
    void Advance(Ronin& Hero, const PondLock& Lock, std::span<PondHusk> Foes, BladeStrength Power,
                 RunRandom& Random, bool ReleaseNow, Emit Notify, Resolve Hit, ResolveRide RideHit)
    {
        const int Count = static_cast<int>(Blades.size());
        if (ReleaseNow) Release(Hero, Foes, Random);
        else if (Phase != PairPhase::Turning) Plan(Hero, Lock, Foes, Random, Power, Notify);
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
            case BladePhase::Mounted:
                Ride.Carry(B, Hero.Pose, Time);
                break;
            case BladePhase::Dart:
                Ride.Dart(B, Hero.Pose, Foes, Power, RideHit);
                break;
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
            {
                B.Retarget(Foes, false);
                const auto Way = B.AimAt(Hero, Blades, Outbound, Fan.Turn, Pointed);
                if (Phase != PairPhase::Pointing && B.PhaseTime >= B.Delay)
                {
                    if (Abreast()) B.SetLane(Hero.Pose, Way, Count, Foes);
                    else
                    {
                        B.Aim.X += Way.Z * B.Spacing;
                        B.Aim.Z -= Way.X * B.Spacing;
                        B.Launch();
                    }
                    B.Begin(BladePhase::Flight);
                    Notify(PairEvent::BladeLaunch, B.Id);
                }
                break;
            }
            case BladePhase::Flight:
            {
                const bool Flock = Abreast();
                if (!Flock && B.Beyond < 0) B.Retarget(Foes, true);
                const bool Impact = Flock ? B.FlyAbreast(B.Spacing) : B.Fly();
                const bool Heavy = B.Kind == BladeKind::Crush;
                if (!Heavy || Flock) Cut(B, Foes, Power, false, Hit, Notify);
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
                        const bool Marked = Spend(B, Foe, Notify);
                        const double Damage = Power.Damage(B) * Gathered(Foe.Id) * (Marked ? 1.5 : 1);
                        Hit(Foe, Strike{Foe.Id, D > 0 ? DX / D : 0, D > 0 ? DZ / D : 1,
                                      Damage, Gap < 0.6 ? 3.5 : 6, 0.7, Marked, false}, false, B.Kind, false);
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
                if (B.PhaseTime > B.Delay) Cut(B, Foes, Power, true, Hit, Notify);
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
