#pragma once

#include "CombatClock.h"
#include "Katana.h"

namespace hk
{
enum class Action { Idle, Run, Sheathe, Recall, Slash, Dash, Hurt, Dead, Cast, Guard, Parry, Ride, Pointing, Calling, Bear };

struct Modifiers
{
    double Speed = 1;
    double Power = 1;
    double DashCooldown = 0.85;
    bool Still = false;
    const Mark* Threat = nullptr;
    const Mark* Locked = nullptr;
    const Mark* Incoming = nullptr;
    bool UnderTrial = false;
    const Mark* Bamboo = nullptr;
    int Thunder = 0;
    double RunSpeed = 1;
    const Mark* Selected = nullptr;
    bool CastMyriad = false, LockedByCall = false, UnderBolt = false;
};

struct Ronin
{
    static constexpr double Radius = 0.4;
    static constexpr double Speed = 6.4;

    Body Pose;
    Direction Push;
    Direction DashWay{0, 1};
    std::optional<Direction> BufferedAim;
    bool HoldDashDirection = false;
    Katana Sword;
    Action Act = Action::Idle;
    double Facing = 0.4;
    double Age = 0, Duration = 0;
    double Calm = 0, ComboLeft = 0;
    double DashLeft = 0, Invulnerable = 0, DodgeLeft = 0;
    double SlashBuffer = 0, DashBuffer = 0;
    double Restless = 0;
    bool Home = false, JustSheathed = false;
    bool AutoSlash = true;
    bool SlashHeld = false;

    void SetAction(Action Next, double Seconds = 0)
    {
        if (Next == Action::Slash || Next == Action::Hurt || Next == Action::Dead ||
            Next == Action::Guard || Next == Action::Parry || Next == Action::Calling || Next == Action::Bear) Home = false;
        Age = Calm = 0;
        Act = Next;
        Duration = Seconds;
    }

    const Mark* Find(std::span<const Mark> Targets) const
    {
        for (const auto& Foe : Targets) if (Foe.Id == Sword.Target) return &Foe;
        return nullptr;
    }

    void CoolDown()
    {
        DashLeft = CountDown(DashLeft);
        Invulnerable = CountDown(Invulnerable);
        DodgeLeft = CountDown(DodgeLeft);
        SlashBuffer = CountDown(SlashBuffer);
        DashBuffer = CountDown(DashBuffer);
        ComboLeft = CountDown(ComboLeft);
        Restless = CountDown(Restless);
    }

    void Finish()
    {
        if (Act == Action::Slash) ComboLeft = 0.55;
        if (Act == Action::Sheathe) Home = JustSheathed = true;
        if (Act == Action::Dash)
        {
            Pose.VX = DashWay.X * Speed;
            Pose.VZ = DashWay.Z * Speed;
        }
        SetAction(Action::Idle);
    }

    void Choose(const Input& Command, std::span<const Mark> Targets, bool Moving, double AttackSpeed,
                const Mark* Incoming, bool UnderTrial, const Mark* Bamboo)
    {
        if (Act != Action::Idle && Act != Action::Run && Act != Action::Sheathe) return;
        const bool MeetBolt = Incoming && (SlashBuffer > 0 || (AutoSlash && Home));
        const Mark* Foe = MeetBolt ? Incoming : ClosestFoe(Pose, Facing, Home ? 3 : 2.2, Targets);
        if (SlashBuffer > 0 || (AutoSlash ? Foe != nullptr : Command.Down(Slash)))
        {
            const double Way = Moving ? exact::Atan2(Command.MoveX(), Command.MoveZ()) : Facing;
            Sword.Begin(Pose, Foe ? Foe : Bamboo, Command, Home, ComboLeft > 0, Way);
            if (MeetBolt) Sword.Style = Form::Fall;
            SlashBuffer = 0;
            SetAction(Action::Slash, Sword.Duration(AttackSpeed));
            return;
        }
        if (!Home)
        {
            bool Alone = !UnderTrial && !Moving && Length(Pose.VX, Pose.VZ) < 0.4;
            for (const auto& Target : Targets)
                if (Target.Hittable && Length(Target.X - Pose.X, Target.Z - Pose.Z) - Target.Radius < 4.4)
                    Alone = false;
            if (Act == Action::Sheathe && Alone) return;
            Calm = Alone ? Calm + TickSeconds : 0;
            if (Calm >= 0.5)
            {
                SetAction(Action::Sheathe, 1.1);
                return;
            }
        }
        const Action Stance = Moving ? Action::Run : Action::Idle;
        if (Act != Stance) SetAction(Stance);
    }

    void Turn(const Input& Command, bool Moving, const Mark* Foe, const Mark* Locked, const Mark* Selected)
    {
        const bool Aiming = Act == Action::Slash || Act == Action::Guard || Act == Action::Parry;
        if (Act == Action::Slash && Foe && Foe->Alive && !Sword.Landed)
            Sword.Facing = exact::Atan2(Foe->X - Pose.X, Foe->Z - Pose.Z);
        double Way;
        if (Aiming) Way = Sword.Facing;
        else if (Act == Action::Dash) Way = exact::Atan2(DashWay.X, DashWay.Z);
        else if (Act == Action::Ride) Way = exact::Atan2(Pose.VX, Pose.VZ);
        else if (Act == Action::Pointing && Selected) Way = exact::Atan2(Selected->X - Pose.X, Selected->Z - Pose.Z);
        else if (Act == Action::Cast)
        {
            if (!Locked) return;
            Way = exact::Atan2(Locked->X - Pose.X, Locked->Z - Pose.Z);
        }
        else if (Moving && Act != Action::Hurt && Act != Action::Calling) Way = exact::Atan2(Command.MoveX(), Command.MoveZ());
        else return;
        const double Part = 1 - exact::Exp(-(Aiming ? 32.0 : 17.0) * TickSeconds);
        const double Limit = Aiming ? 0.6 : 0.3;
        Facing += std::clamp(TurnBetween(Facing, Way) * Part, -Limit, Limit);
    }

    void Move(const Input& Command, bool Moving, const Mark* Foe, double Swift = 1)
    {
        const bool Winding = Act == Action::Slash && !Sword.Landed;
        const double Stride = Winding ? Sword.Spec().Stride : 0;
        const double Gap = Foe ? Length(Foe->X - Pose.X, Foe->Z - Pose.Z) - Foe->Radius : 0;
        if (Act == Action::Dash)
        {
            const double T = std::clamp(Age / Duration, 0.0, 1.0);
            const double S = std::clamp((T - 0.6) / 0.4, 0.0, 1.0);
            const double Pace = 25 * (1 + (0.35 - 1) * (S * S * (3 - 2 * S)));
            Pose.VX = DashWay.X * Pace;
            Pose.VZ = DashWay.Z * Pace;
        }
        else if (Stride < 0 || (Stride > 0 && (!Foe || Gap >= 0.35)))
        {
            Pose.VX = exact::Sin(Sword.Facing) * Stride;
            Pose.VZ = exact::Cos(Sword.Facing) * Stride;
        }
        else
        {
            double GoalX = 0, GoalZ = 0;
            if (Moving)
            {
                const double Pace = Speed * (Act == Action::Calling ? 0 : Act == Action::Bear ? .15 :
                    Act == Action::Slash || Act == Action::Hurt || Act == Action::Cast
                    ? 0.5 : Act == Action::Pointing ? 0.6 : Act == Action::Guard || Act == Action::Parry ? 0.3 : 1.0) * Swift;
                GoalX = Command.MoveX() * Pace;
                GoalZ = Command.MoveZ() * Pace;
            }
            else if (Winding && Gap > 1)
            {
                GoalX = exact::Sin(Sword.Facing) * 1.8;
                GoalZ = exact::Cos(Sword.Facing) * 1.8;
            }
            const double DX = GoalX - Pose.VX, DZ = GoalZ - Pose.VZ;
            const double Change = Length(DX, DZ), Step = 60 * TickSeconds;
            const double Part = Change > Step ? Step / Change : 1;
            Pose.VX += DX * Part;
            Pose.VZ += DZ * Part;
        }
    }

    void Shift()
    {
        Pose.X += (Pose.VX + Push.X) * TickSeconds;
        Pose.Z += (Pose.VZ + Push.Z) * TickSeconds;
        const double Decay = 1 - exact::Exp(-10 * TickSeconds);
        Push.X -= Push.X * Decay;
        Push.Z -= Push.Z * Decay;
        Constrain(Pose, Radius);
    }

    // One ordinary pond tick. Target order is fixed until all contacts have been dispatched.
    template<class ResolveStrike>
    void Step(const Input& Command, std::span<const Mark> Targets, Modifiers Stats,
              RunRandom& Random, ResolveStrike Resolve)
    {
        Step(Command, Targets, Stats, Random, Resolve, [] { return false; }, [] {});
    }

    template<class ResolveStrike, class TryMount, class Steer>
    void Step(const Input& Command, std::span<const Mark> Targets, Modifiers Stats,
              RunRandom& Random, ResolveStrike Resolve, TryMount Mount, Steer Cruise)
    {
        JustSheathed = false;
        if (Act == Action::Dead) return;
        Age += TickSeconds;
        CoolDown();
        const double Size = Length(Command.MoveX(), Command.MoveZ());
        const bool Moving = Size > 0.1;
        if (Command.Down(ToggleAuto)) AutoSlash = !AutoSlash;
        const auto Aim = [&] {
            return Moving ? Direction{Command.MoveX() / Size, Command.MoveZ() / Size}
                          : Direction{exact::Sin(Facing), exact::Cos(Facing)};
        };
        if (Command.Down(Dash))
        {
            DashBuffer = 0.2;
            BufferedAim.reset();
            if (Command.Down(PreciseDash) || HoldDashDirection) BufferedAim = Aim();
        }
        if (Command.Down(Slash) && !SlashHeld)
        {
            const bool Deliberate = Restless == 0;
            Restless = 0.4;
            if (Deliberate && (Stats.Threat || Stats.UnderBolt) && Act != Action::Dash && Act != Action::Hurt &&
                Act != Action::Ride && Act != Action::Calling)
            {
                Sword.Facing = Stats.Threat ? exact::Atan2(Stats.Threat->X - Pose.X, Stats.Threat->Z - Pose.Z) : Facing;
                SetAction(Action::Guard, 0.32);
            }
            else SlashBuffer = 0.2;
        }
        SlashHeld = Command.Down(Slash);
        if (Stats.CastMyriad)
        {
            Push = {};
            SetAction(Action::Calling, 4.05);
        }
        if (DashBuffer > 0 && DashLeft <= 0 && !Stats.LockedByCall)
        {
            DashWay = BufferedAim ? *BufferedAim : Aim();
            DashBuffer = 0;
            DashLeft = Stats.DashCooldown;
            DodgeLeft = 0.3;
            Invulnerable = std::max(Invulnerable, DodgeLeft);
            Push = {};
            SetAction(Action::Dash, 0.2);
        }
        if (Act == Action::Slash && !Sword.Landed && Age >= Sword.LandsAt(Duration) - Epsilon)
            Sword.Land(Pose, Targets, Random, Stats.Power * (AutoSlash ? 1 : 1.3), Stats.Still, Resolve, Stats.Thunder);
        if (Duration > 0 && Age >= Duration - Epsilon && Act != Action::Ride &&
            !(Act == Action::Guard && (Stats.Threat || Stats.UnderBolt)) &&
            !(Act == Action::Dash && Command.Down(DashHeld) && Mount())) Finish();
        Choose(Command, Targets, Moving, Stats.Speed * (AutoSlash ? 1 : 1.25), Stats.Incoming, Stats.UnderTrial, Stats.Bamboo);
        const auto* Foe = Find(Targets);
        Turn(Command, Moving, Foe, Stats.Locked, Stats.Selected);
        if (Act == Action::Ride) Cruise();
        else Move(Command, Moving, Foe, Stats.RunSpeed);
        Shift();
    }
};
}
