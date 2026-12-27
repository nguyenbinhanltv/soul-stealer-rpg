#pragma once

#include "PondLock.h"
#include "SwordFlight.h"

namespace hk
{
enum class BladePhase { Orbit, Aim, Flight, Hold, Recall, Riding, Mounted, Dart };

struct PondBlade : SwordFlight
{
    BladePhase Phase = BladePhase::Orbit;
    int TargetId = 0, Id = 0, PartnerId = 0;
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
