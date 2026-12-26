#pragma once

#include "HuskDamage.h"
#include "Ronin.h"
#include <memory>

namespace hk
{
// Ordinary spring pond, wave one. The coordinator calls BeginStep before the
// player's turn, then Think in ID order, Separate and finally Move.
enum class Gait { Spawn, Idle, Move, Windup, Attack, Recover, Hurt, Stagger, Death };

struct ClawWarning
{
    int Id = 0;
    double X = 0, Z = 0, Facing = 0, Age = 0;
    static constexpr double Duration = 0.5 + 0.06;
    static constexpr double Radius = 1.9, HalfAngle = 0.85;
};

struct Surge
{
    int Left = 3;
    std::array<int, 4> Struck{};
    explicit Surge(int Id) { Struck[0] = Id; }
};

struct PondHusk
{
    double Radius = 0.45, Speed = 3.9;
    bool Wisp = false;
    double Tolled = 0;
    int Wounds = 0, MaxHealth = 66;
    int Id = 0;
    Body Pose;
    double Facing = 0;
    HuskDamage Life;
    Gait Anim = Gait::Spawn;
    double Age = 0, Duration = 0.9, Cooldown = 0;
    int Circle = 0;
    double CircleLeft = 0, Sway = 0, SlipRest = 0;
    double Y = 0, Thrown = 0, Grounded = 0;
    bool Struck = false;
    std::shared_ptr<Surge> Surging;
    double Harm = 10;
    double Spared = 0;
    ClawWarning Warning;

    static PondHusk Spawn(int Number, double X, double Z, const Ronin& Hero, RunRandom& Random, bool Lantern = false)
    {
        PondHusk Foe;
        Foe.Wisp = Lantern;
        if (Lantern)
        {
            Foe.Radius = 0.4;
            Foe.Speed = 2.4;
            Foe.Life.Souls = 2;
        }
        Foe.Id = Number;
        Foe.Pose = {X, Z};
        Constrain(Foe.Pose, Foe.Radius);
        Foe.Facing = exact::Atan2(Hero.Pose.X - Foe.Pose.X, Hero.Pose.Z - Foe.Pose.Z);
        Foe.Cooldown = Random.Range(0.2, 0.9);
        Foe.Wander(Random);
        Foe.Sway = Random.Range(0, 2 * exact::Pi);
        Foe.SlipRest = Random.Range(0, 1.5);
        return Foe;
    }

    bool Alive() const { return Anim != Gait::Death; }
    bool Solid() const { return Alive() && Thrown == 0; }
    bool Done() const { return Duration > 0 && Age >= Duration - Epsilon; }
    bool Gone() const { return !Alive() && Done(); }

    Mark Target() const
    {
        const bool Hittable = Anim == Gait::Spawn ? Age >= Duration / 2 : Alive() && Y < 1.6 && Y > -0.9;
        return {Id, Pose.X, Pose.Z, Radius, Hittable, Alive()};
    }

    void Set(Gait Next, double Seconds = 0)
    {
        Anim = Next;
        Age = 0;
        Duration = Seconds;
    }

    void BeginStep()
    {
        Age += TickSeconds;
        if (Warning.Id) Warning.Age = std::min(ClawWarning::Duration, Warning.Age + TickSeconds);
    }

    void Wander(RunRandom& Random)
    {
        Circle = Random.Sign();
        CircleLeft = Random.Range(1.5, 3.5);
    }

    double Distance(const Body& Hero) const
    {
        return std::max(0.001, Length(Hero.X - Pose.X, Hero.Z - Pose.Z));
    }

    void Face(double X, double Z, double Rate)
    {
        const double Step = Rate * TickSeconds;
        Facing += std::clamp(TurnBetween(Facing, exact::Atan2(X, Z)) * 0.2, -Step, Step);
    }

    void Halt(double Agility = 10)
    {
        const double Part = 1 - exact::Exp(-Agility * TickSeconds);
        Pose.VX -= Pose.VX * Part;
        Pose.VZ -= Pose.VZ * Part;
    }

    void Walk(double X, double Z, double Pace, double Agility, double Range = 4)
    {
        const double Size = Length(X, Z);
        if (Size < 1e-6) return Halt(Agility);
        Direction Way{X / Size, Z / Size};
        BendRoundLanterns(Way, Pose.X, Pose.Z, Radius, Range);
        const double Part = 1 - exact::Exp(-Agility * TickSeconds);
        Pose.VX += (Way.X * Pace - Pose.VX) * Part;
        Pose.VZ += (Way.Z * Pace - Pose.VZ) * Part;
    }

    void ShowGait()
    {
        const double Pace = Length(Pose.VX, Pose.VZ);
        if (Anim != Gait::Move && Pace > 0.6) Set(Gait::Move);
        else if (Anim != Gait::Idle && Pace < 0.3) Set(Gait::Idle);
    }

    double OffBack(const Ronin& Hero) const
    {
        return TurnBetween(Hero.Facing + exact::Pi, exact::Atan2(Pose.X - Hero.Pose.X, Pose.Z - Hero.Pose.Z));
    }

    bool GoRound(const Ronin& Hero, std::span<const PondHusk> Group, double Gap)
    {
        if (Cooldown < -1.4 || Gap > 7.5) return false;
        const double Off = OffBack(Hero);
        if (std::abs(Off) < 0.75) return false;
        int Ahead = 0;
        bool Held = false;
        for (const auto& Other : Group)
        {
            if (Other.Id == Id || Other.Wisp != Wisp || !Other.Solid() || Other.Anim == Gait::Spawn) continue;
            const double Theirs = std::abs(Other.OffBack(Hero));
            if (Theirs > exact::Pi - 1.1 && Other.Distance(Hero.Pose) < 5) Held = true;
            if (Theirs < std::abs(Off) && ++Ahead == 2) return false;
        }
        if (!Held) return false;
        CircleAt(Hero.Pose, Gap, std::clamp((Gap - 3) * 0.9, -1.0, 1.0), Off > 0 ? 1 : -1, Speed, 7);
        return true;
    }

    void CircleAt(const Body& Hero, double Gap, double In, int Side, double Pace, double Agility)
    {
        const double NX = (Hero.X - Pose.X) / Gap, NZ = (Hero.Z - Pose.Z) / Gap;
        Walk(NX * In + NZ * Side, NZ * In - NX * Side, Pace, Agility);
    }

    void Hunt(const Ronin& Hero, std::span<const PondHusk> Group, RunRandom& Random, int& LastId)
    {
        Cooldown -= TickSeconds;
        CircleLeft -= TickSeconds;
        if (CircleLeft <= 0) Wander(Random);
        const double Gap = Distance(Hero.Pose);
        const double DX = Hero.Pose.X - Pose.X, DZ = Hero.Pose.Z - Pose.Z;
        Face(DX, DZ, 8);
        const bool Ready = Cooldown <= 0 && std::count_if(Group.begin(), Group.end(),
            [](const PondHusk& Foe) { return !Foe.Wisp && Foe.Anim == Gait::Windup; }) < 3;
        if (Ready && Gap <= 2.3)
        {
            Struck = false;
            Set(Gait::Windup, 0.5);
            Warning = {++LastId, Pose.X, Pose.Z, Facing, 0};
            return Halt();
        }
        if (!GoRound(Hero, Group, Gap))
        {
            if (Ready || Gap > 2.9 + 1.2)
            {
                if (Gap > 2.3 * 0.85) Walk(DX + Hero.Pose.VX * 0.35, DZ + Hero.Pose.VZ * 0.35, Speed, 7, Gap);
                else Halt();
            }
            else CircleAt(Hero.Pose, Gap, (Gap - 2.9) * 0.9, Circle, Speed * 0.5, 5);
        }
        ShowGait();
    }

    bool InSector(const Body& Hero) const
    {
        const double DX = Hero.X - Pose.X, DZ = Hero.Z - Pose.Z;
        const double Gap = Length(DX, DZ);
        if (Gap > ClawWarning::Radius + 0.15) return false;
        const double Ahead = DX * exact::Sin(Facing) + DZ * exact::Cos(Facing);
        return Gap < Ronin::Radius || Ahead >= Gap * exact::Cos(ClawWarning::HalfAngle);
    }

    void Part(const Body& Hero)
    {
        if (Anim != Gait::Idle && Anim != Gait::Move)
        {
            Warning = {};
            Set(Gait::Idle);
        }
        const double X = Pose.X - Hero.X, Z = Pose.Z - Hero.Z;
        if (Length(Pose.X, Pose.Z) > PondRadius - Radius - 0.5 || Length(X, Z) > 5.5) Halt(3);
        else
        {
            Face(X, Z, 3.2);
            Walk(X, Z, Speed * 0.38 * std::max(0.0, exact::Cos(Facing - exact::Atan2(X, Z))), 5);
        }
        ShowGait();
    }

    static bool MayShoot(std::span<const PondHusk> Group)
    {
        int Busy = 0;
        for (const auto& Foe : Group)
        {
            if (!Foe.Wisp || Foe.Anim != Gait::Windup) continue;
            if (std::abs(0.8 - (Foe.Duration - Foe.Age)) < 0.35 - Epsilon || ++Busy == 2) return false;
        }
        return true;
    }

    void Drift(const Body& Player, std::span<const PondHusk> Group, RunRandom& Random)
    {
        if (Anim == Gait::Windup)
        {
            Halt(6);
            if (Age < 0.8 * 0.85) Face(Player.X - Pose.X, Player.Z - Pose.Z, 5);
            if (Done()) Set(Gait::Attack, 0.3);
            return;
        }
        if (Anim == Gait::Attack || Anim == Gait::Recover)
        {
            Halt(6);
            if (!Done()) return;
            if (Anim == Gait::Attack) return Set(Gait::Recover, 0.4);
            Cooldown = Random.Range(1.6, 2.6);
            return Set(Gait::Idle);
        }
        Cooldown -= TickSeconds;
        CircleLeft -= TickSeconds;
        if (CircleLeft <= 0) Wander(Random);
        const double Gap = Distance(Player);
        Face(Player.X - Pose.X, Player.Z - Pose.Z, 5);
        if (Cooldown <= 0 && Gap < 11 && MayShoot(Group))
        {
            Struck = false;
            return Set(Gait::Windup, 0.8);
        }
        CircleAt(Player, Gap, Gap < 6 ? -1.4 : Gap > 8 ? 1.4 : 0, Circle, Speed, 3);
        ShowGait();
    }

    void Hover(double Time)
    {
        const double U = Anim == Gait::Spawn ? std::clamp(Age / Duration, 0.0, 1.0) : 1;
        Y = (U * U * (3 - 2 * U)) * (0.35 + 0.1 * exact::Sin(Time * 1.7 + Sway));
    }

    template<class OnClaw>
    void Think(const Ronin& Hero, std::span<const PondHusk> Group, RunRandom& Random,
               int& LastId, bool Calm, OnClaw Hit)
    {
        Life.SteadyLeft = CountDown(Life.SteadyLeft);
        Grounded = CountDown(Grounded);
        SlipRest = CountDown(SlipRest);
        if (Calm && Anim != Gait::Spawn && Solid()) return Part(Hero.Pose);
        if (Wisp && Alive() && Anim != Gait::Spawn && Anim != Gait::Hurt && Anim != Gait::Stagger)
            return Drift(Hero.Pose, Group, Random);
        const double DX = Hero.Pose.X - Pose.X, DZ = Hero.Pose.Z - Pose.Z;
        switch (Anim)
        {
        case Gait::Death:
            Halt();
            break;
        case Gait::Spawn:
        case Gait::Hurt:
        case Gait::Stagger:
            Halt();
            if (Done()) Set(Gait::Idle);
            break;
        case Gait::Windup:
            if (Age < 0.5 * 0.6)
            {
                Face(DX, DZ, 6);
                if (Distance(Hero.Pose) > 1.25) Walk(DX, DZ, 2.6, 12);
                else Halt();
            }
            else Halt(20);
            Warning.X = Pose.X;
            Warning.Z = Pose.Z;
            Warning.Facing = Facing;
            if (Done()) Set(Gait::Attack, 0.3);
            break;
        case Gait::Attack:
            if (!Struck && Warning.Id && Warning.Age >= ClawWarning::Duration - Epsilon)
            {
                Struck = true;
                Warning = {};
                if (InSector(Hero.Pose)) Hit(*this);
                if (Anim != Gait::Attack) return;
                Pose.VX = exact::Sin(Facing) * 2.4;
                Pose.VZ = exact::Cos(Facing) * 2.4;
            }
            else Halt();
            if (Done()) Set(Gait::Recover, 0.4);
            break;
        case Gait::Recover:
            Halt();
            if (Done())
            {
                Cooldown = Random.Range(0.5, 1.1);
                Set(Gait::Idle);
            }
            break;
        default:
            Hunt(Hero, Group, Random, LastId);
        }
    }

    static void Separate(std::span<PondHusk> Group)
    {
        for (std::size_t I = 0; I < Group.size(); ++I)
        {
            auto& A = Group[I];
            if (!A.Solid()) continue;
            for (auto& B : Group.subspan(I + 1))
            {
                if (!B.Solid()) continue;
                const double DX = B.Pose.X - A.Pose.X, DZ = B.Pose.Z - A.Pose.Z;
                const double Room = A.Radius + B.Radius + 0.15;
                if (DX * DX + DZ * DZ >= Room * Room) continue;
                const double Gap = Length(DX, DZ);
                const double NX = Gap > 0 ? DX / Gap : 1, NZ = Gap > 0 ? DZ / Gap : 0;
                const double Push = (Room - Gap) * 0.25;
                const double MassB = B.Radius * B.Radius;
                const double Share = MassB / (A.Radius * A.Radius + MassB);
                A.Pose.X -= NX * Push * Share;
                A.Pose.Z -= NZ * Push * Share;
                B.Pose.X += NX * Push * (1 - Share);
                B.Pose.Z += NZ * Push * (1 - Share);
            }
        }
    }

    void Interrupt(Gait Response, double Seconds)
    {
        Warning = {};
        Life.SteadyLeft = Seconds + (Response == Gait::Hurt ? 1 : 1.3);
        Set(Response, Seconds);
    }

    double PushSpeed() const { return Length(Life.Push.X, Life.Push.Z); }

    int Receive(Strike Contact, RunRandom& Random, std::vector<Burst>& Released, bool PaperCut = false)
    {
        if (!Target().Hittable) return 0;
        if (Wisp) Contact.Push /= 0.9;
        const bool Bonus = Tolled > 0;
        if (Bonus) ++Life.Souls;
        const int Damage = Life.Receive(Contact, Random, Released);
        if (Bonus) --Life.Souls;
        if (PaperCut && Wisp && Life.HP > 0 && Anim != Gait::Spawn)
        {
            Interrupt(Gait::Stagger, 0.9);
            Cooldown = std::max(Cooldown, 2.0);
            Pose.VX = Pose.VZ = 0;
            Life.Push = {Contact.DirX * 6, Contact.DirZ * 6};
        }
        if (!Surging && PushSpeed() >= 4.9)
        {
            Surging = std::make_shared<Surge>(Id);
        }
        if (Life.HP == 0)
        {
            Warning = {};
            Set(Gait::Death, 0.7);
            return Damage;
        }
        if (Life.SteadyLeft == 0 && Anim != Gait::Spawn)
        {
            if (Contact.Stagger >= 0.4) Interrupt(Gait::Stagger, std::max(0.6, Contact.Stagger));
            else Interrupt(Gait::Hurt, std::max(0.25, Contact.Stagger));
        }
        if (Contact.Rising && Grounded == 0 && Y == 0 && Anim != Gait::Spawn)
        {
            Interrupt(Gait::Stagger, 0.95);
            Thrown = TickSeconds;
            Grounded = 3;
        }
        return Damage;
    }

    void KnockOver(double Reels)
    {
        if (!Alive() || Anim == Gait::Spawn || Grounded > 0) return;
        Interrupt(Gait::Stagger, Reels);
        Grounded = 2;
    }

    void Soar()
    {
        if (Thrown == 0) return;
        Thrown += TickSeconds;
        const double Alpha = Thrown / 0.62;
        if (Alpha < 1) Y = 1.35 * 4 * Alpha * (1 - Alpha);
        else Y = Thrown = 0;
    }

    std::optional<Direction> Move(const Body& Hero)
    {
        Pose.X += (Pose.VX + Life.Push.X) * TickSeconds;
        Pose.Z += (Pose.VZ + Life.Push.Z) * TickSeconds;
        const double Decay = 1 - exact::Exp((Surging ? -3 : -9) * TickSeconds);
        Life.Push.X -= Life.Push.X * Decay;
        Life.Push.Z -= Life.Push.Z * Decay;
        const double DX = Pose.X - Hero.X, DZ = Pose.Z - Hero.Z;
        const double Gap = Length(DX, DZ);
        const double Overlap = Radius * 0.8 + Ronin::Radius - Gap;
        if (Solid() && Overlap > 0)
        {
            Pose.X += (Gap > 0 ? DX / Gap : 0) * Overlap * 0.3;
            Pose.Z += (Gap > 0 ? DZ / Gap : 1) * Overlap * 0.3;
        }
        return Constrain(Pose, Radius);
    }
};
}
