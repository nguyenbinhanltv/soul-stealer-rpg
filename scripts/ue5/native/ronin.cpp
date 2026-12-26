#include "HuskDamage.h"
#include "Ronin.h"
#include "RunTape.h"
#include <fstream>
#include <iomanip>
#include <iostream>
#include <iterator>

using namespace hk;

static void Print(const Ronin& P)
{
    const auto& K = P.Sword;
    std::cout << P.Pose.X << ' ' << P.Pose.Z << ' ' << P.Pose.VX << ' ' << P.Pose.VZ << ' '
              << P.Facing << ' ' << static_cast<int>(P.Act) << ' ' << P.Age << ' ' << P.Duration << ' '
              << P.Home << ' ' << K.Drawn << ' ' << K.Landed << ' ' << K.Combo << ' ' << K.NextCombo << ' '
              << K.Target << ' ' << K.Facing << ' ' << static_cast<int>(K.Style) << ' ' << P.ComboLeft << ' '
              << P.SlashBuffer << ' ' << P.DashBuffer << ' ' << P.DashLeft << ' ' << P.DodgeLeft << ' '
              << P.Invulnerable << ' ' << P.DashWay.X << ' ' << P.DashWay.Z << ' ' << P.Calm;
}

int main(int Argc, char** Argv)
{
    if (Argc != 2) return 1;
    std::ifstream File(Argv[1], std::ios::binary);
    const std::vector<std::uint8_t> Bytes(std::istreambuf_iterator<char>{File}, {});
    TapeReader Tape(Bytes, 3600);
    Input Command;
    int Start, Length, Change, State, Rate;
    std::uint32_t Seed;
    Ronin P;
    if (!(std::cin >> Start >> Length >> Change >> Rate >> Seed >> P.Pose.X >> P.Pose.Z >> P.Pose.VX >> P.Pose.VZ
          >> P.Facing >> State >> P.Age >> P.Duration >> P.Home >> P.AutoSlash >> P.Sword.Facing)) return 2;
    P.Act = static_cast<Action>(State);
    RunRandom Random(Seed);
    std::cout << std::setprecision(17);
    for (int N = 0; N < Start; ++N)
        if (Tape.Next(Command, [](int){}) != TapeResult::Step) return 3;
    int I = Start;
    const auto Advance = [&]() -> bool {
        if (Tape.Next(Command, [](int){}) != TapeResult::Step) return false;
        ++I;
        if (I == Change) Command.Keys |= Dash;
        Modifiers Stats;
        int Outside, Count;
        if (!(std::cin >> Outside >> Stats.Speed >> Stats.Power >> Stats.Still >> Count)) return false;
        for (int N = 0; N < Outside; ++N) Random.Next();
        std::vector<Mark> Targets;
        std::vector<HuskDamage> Bodies;
        for (int J = 0; J < Count; ++J)
        {
            Mark M;
            HuskDamage D;
            if (!(std::cin >> M.Id >> M.X >> M.Z >> M.Radius >> M.Hittable >> M.Alive >> D.HP >> D.Souls))
                return false;
            Targets.push_back(M);
            Bodies.push_back(D);
        }
        std::vector<Burst> Released;
        std::vector<double> Hits;
        P.Step(Command, Targets, Stats, Random, [&](Strike Hit) {
            for (int J = 0; J < Count; ++J)
            {
                if (Targets[J].Id != Hit.Id) continue;
                const int Damage = Bodies[J].Receive(Hit, Random, Released);
                Hits.insert(Hits.end(), {double(Hit.Id), double(Damage), double(Bodies[J].HP),
                                        double(Hit.Critical), Hit.DirX, Hit.DirZ});
            }
        });
        Print(P);
        std::cout << ' ' << Random.State << ' ' << Hits.size() / 6;
        for (double Field : Hits) std::cout << ' ' << Field;
        std::cout << ' ' << Released.size();
        for (const auto& Orb : Released)
            std::cout << ' ' << Orb.VX << ' ' << Orb.VY << ' ' << Orb.VZ << ' ' << Orb.Value
                      << ' ' << Orb.Hover << ' ' << Orb.Bend;
        std::cout << '\n';
        return true;
    };
    CombatClock Clock;
    FoeClock Foes;
    int Frames = 0;
    bool Valid = true;
    while (I < Start + Length && Valid)
    {
        ++Frames;
        const double Dt = Rate == 0 ? (Frames == 21 ? 0.15 : TickSeconds) : 1.0 / Rate;
        Clock.Advance(Dt, Foes, [&] {
            Foes.Advance();
            Valid = Advance();
            return Valid && I < Start + Length;
        });
    }
    return Valid ? 0 : 4;
}
