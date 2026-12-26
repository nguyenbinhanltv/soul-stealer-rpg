#include "PondRound.h"
#include <iomanip>
#include <iostream>

using namespace hk;

template<class... T>
static void Fields(T... Values)
{
    ((std::cout << ' ' << Values), ...);
}

static void Snapshot(const PondRound& R)
{
    const auto& P = R.Hero;
    const auto& K = P.Sword;
    const auto& C = R.FoeTime;
    std::cout << R.Tick;
    Fields(R.Random.State, R.LastId, int(R.State), R.Health, R.DamageDealt, R.DamageTaken, R.Kills,
           R.Collected, R.Fervor, C.Left, C.RestLeft, C.Clock, C.Since, C.Span,
           P.Pose.X, P.Pose.Z, P.Pose.VX, P.Pose.VZ, P.Push.X, P.Push.Z, P.Facing,
           int(P.Act), P.Age, P.Duration, P.Home, P.Calm, P.AutoSlash, P.SlashBuffer, P.DashBuffer,
           P.SlashHeld, P.Restless, P.Invulnerable, P.DodgeLeft, P.DashLeft, P.ComboLeft,
           K.Drawn, K.Landed, K.Combo, K.NextCombo, K.Target, K.Facing, int(K.Style));
    Fields(R.Foes.size());
    for (const auto& E : R.Foes)
        Fields(E.Id, E.Pose.X, E.Y, E.Pose.Z, E.Pose.VX, E.Pose.VZ, E.Facing, E.Life.HP,
               E.Life.Push.X, E.Life.Push.Z, E.Life.SteadyLeft, int(E.Anim), E.Age, E.Duration,
               E.Thrown, E.Grounded, E.Surging, E.Warning.Id, E.Warning.Age);
    Fields(R.Souls.size());
    for (const auto& O : R.Souls)
        Fields(O.Id, int(O.Phase), O.X, O.Y, O.Z, O.Flight.VX, O.Flight.VY, O.Flight.VZ,
               O.Flight.Value, O.Age, O.PhaseAge, O.Flight.Hover, O.HomeFor, O.Flight.Bend);
    Fields(R.Events.size());
    for (const auto& E : R.Events) Fields(int(E.Type), E.Foe, E.Value, E.Critical);
    std::cout << '\n';
}

int main()
{
    std::uint32_t Seed;
    Direction A, B;
    bool Auto;
    if (!(std::cin >> Seed >> A.X >> A.Z >> B.X >> B.Z >> Auto)) return 1;
    std::vector<Input> Commands;
    Input Next;
    while (std::cin >> Next.X >> Next.Z >> Next.Keys) Commands.push_back(Next);
    PondRound Round;
    std::cout << std::setprecision(17);
    for (int Trial = 0; Trial < 2; ++Trial)
    {
        Round.Restart(Seed, A, B, Auto);
        for (const auto& Command : Commands)
        {
            Round.Step(Command);
            Snapshot(Round);
        }
        if (Round.State == RoundState::Playing) continue;
        const int End = Round.Tick, Count = Round.Collected;
        for (int J = 0; J < 100; ++J)
        {
            Round.Step({0, 0, Slash});
            if (Round.Tick != End || Round.Collected != Count || !Round.Events.empty()) return 2;
        }
    }
}
