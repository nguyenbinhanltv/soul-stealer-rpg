#pragma once

#include "PondLock.h"
#include "SwordFlight.h"

namespace hk
{
enum class BladePhase { Orbit, Aim, Flight, Hold, Recall, Riding, Mounted, Dart };

struct PondBlade : SwordFlight
{
    BladePhase Phase = BladePhase::Orbit;
    int TargetId = 0, MarkId = 0, Id = 0, PartnerId = 0;
    double Bearing = 0;
    double Spacing = 0;
    double SettleLeft = 0;
    std::vector<int> Struck;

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
            if (MarkId) MarkId = TargetId;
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

    Direction AimAt(const Ronin& Hero, std::span<const PondBlade> Blades, SwordFan::Layout Layout,
                    double Turn, bool Pointed)
    {
        const auto& P = Hero.Pose;
        const int Count = static_cast<int>(Blades.size());
        const bool Ring = Layout == SwordFan::Layout::BellRing;
        const bool Flock = Layout == SwordFan::Layout::Geese;
        const double X = Aim.X - (Ring || Pointed ? Pose.Place.X : P.X), Z = Aim.Z - (Ring || Pointed ? Pose.Place.Z : P.Z);
        const double Gap = std::max(0.5, Length(X, Z)), NX = X / Gap, NZ = Z / Gap;
        const double Wing = (Count - 1) / 2. - Slot;
        const double ForwardX = Pointed ? exact::Sin(Hero.Facing) : NX;
        const double ForwardZ = Pointed ? exact::Cos(Hero.Facing) : NZ;
        Point3 Goal;
        if (Pointed && MarkId)
        {
            int Order = 0, Same = 0;
            for (const auto& Other : Blades)
            {
                if (Other.MarkId != MarkId) continue;
                if (Other.Id == Id) Order = Same;
                ++Same;
            }
            const double Aside = (Order - (Same - 1) / 2.) * 0.42;
            const double ToX = Aim.X - P.X, ToZ = Aim.Z - P.Z;
            const double Reach = std::max(0.5, Length(ToX, ToZ));
            Goal = {P.X + (ToX * 0.95 + ToZ * Aside) / Reach, 1.95, P.Z + (ToZ * 0.95 - ToX * Aside) / Reach};
        }
        else if (Ring)
        {
            const double Angle = Turn + (Slot * (2 * exact::Pi)) / Count;
            Goal = {P.X + exact::Sin(Angle) * 0.98, 1.95 + 0.75 * 0.8, P.Z + exact::Cos(Angle) * 0.98};
        }
        else if (Flock)
        {
            const double Depth = std::abs(Wing), Over = std::max(0., 1 - Depth * 2);
            const double Aside = (Wing < 0 ? -1 : 1) * (0.4 + 0.6 * std::max(0., Depth - 0.5)) * (1 - Over);
            const double Behind = 0.1 + 0.36 * Depth + 0.5;
            Goal = {P.X - ForwardX * Behind + ForwardZ * Aside, 1.3 + 0.12 * Depth + 0.8 * Over,
                    P.Z - ForwardZ * Behind - ForwardX * Aside};
        }
        else
        {
            const double Aside = Wing * 0.36;
            Goal = {P.X + ForwardZ * Aside + ForwardX * 0.15, 2.05 + 0.2 - 0.12 * Aside * Aside,
                    P.Z - ForwardX * Aside + ForwardZ * 0.15};
        }
        Spring(Goal, 21, 0.85, P.VX, P.VZ);
        const double Lift = Flock && !Pointed ? 0 : Kind == BladeKind::Crush ? 1.3 : std::clamp((1.1 - Pose.Place.Y) / Gap, -0.5, 0.0);
        PointAt({NX, Lift, NZ}, 1 - exact::Exp(-17 * TickSeconds));
        Settle();
        return {NX, NZ};
    }

    void SetLane(const Body& P, Direction Way, int Count, std::span<const PondHusk> Foes)
    {
        const double Lanes = std::max(1., (Count - 1) / 2.);
        const double Widest = Lanes * 1.1 + 1.15;
        double Need = 0;
        for (const auto& Foe : Foes)
        {
            const double X = Foe.Pose.X - P.X, Z = Foe.Pose.Z - P.Z;
            const double Ahead = X * Way.X + Z * Way.Z, Aside = std::abs(X * Way.Z - Z * Way.X);
            if (Foe.Target().Hittable && Ahead > 0 && Ahead < 9.5 && Aside < Widest) Need = std::max(Need, Aside);
        }
        const double LaneOffset = ((Count - 1) / 2. - Slot) * std::clamp(Need / Lanes, 0.45, 1.1);
        Spacing = LaneOffset - (Pose.Place.X - P.X) * Way.Z + (Pose.Place.Z - P.Z) * Way.X;
        BeginGlide(Way, Spacing);
    }
};

// Keep the order of combat.damageOf, including the blessing after base power.
struct BladeStrength
{
    double Power;
    int Level;

    double Damage(const PondBlade& B) const
    {
        const int Base = B.Kind == BladeKind::Slash ? 20 : B.Kind == BladeKind::Pierce ? 30 : 34;
        return Base * B.Force() * Power * (1 + 0.1 * Level);
    }

    double Cooldown() const { return 2.2 * (1 - 0.14 * Level); }
};
}
