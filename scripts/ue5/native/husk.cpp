#include "PondHusk.h"
#include <iomanip>
#include <iostream>

using namespace hk;

int main()
{
    std::uint32_t Seed;
    int Ticks;
    Ronin Hero;
    if (!(std::cin >> Seed >> Ticks >> Hero.Pose.X >> Hero.Pose.Z)) return 1;
    RunRandom Random(Seed);
    std::array<PondHusk, 2> Foes;
    int LastId = 0;
    for (auto& Foe : Foes)
    {
        double X, Z;
        if (!(std::cin >> X >> Z)) return 2;
        Foe = PondHusk::Spawn(++LastId, X, Z, Hero, Random);
    }
    std::cout << std::setprecision(17);
    for (int Tick = 1; Tick <= Ticks; ++Tick)
    {
        bool Advance, Calm;
        auto& P = Hero.Pose;
        if (!(std::cin >> P.X >> P.Z >> P.VX >> P.VZ >> Hero.Facing >> Advance >> Calm)) return 3;
        int Contacts = 0;
        if (Advance)
        {
            for (auto& Foe : Foes) Foe.BeginStep();
            for (auto& Foe : Foes)
                Foe.Think(Hero, Foes, Random, LastId, Calm, [&](PondHusk& H) { Contacts = Contacts * 10 + H.Id; });
            PondHusk::Separate(Foes);
            for (auto& Foe : Foes) Foe.Move(P);
        }
        std::cout << Tick << ' ' << Random.State << ' ' << LastId << ' ' << Contacts;
        for (const auto& Foe : Foes)
        {
            const auto& W = Foe.Warning;
            std::cout << ' ' << Foe.Id << ' ' << Foe.Pose.X << ' ' << Foe.Pose.Z << ' ' << Foe.Pose.VX
                << ' ' << Foe.Pose.VZ << ' ' << Foe.Facing << ' ' << int(Foe.Anim) << ' ' << Foe.Age
                << ' ' << Foe.Duration << ' ' << Foe.Cooldown << ' ' << Foe.Circle << ' ' << Foe.CircleLeft
                << ' ' << Foe.Sway << ' ' << Foe.SlipRest << ' ' << Foe.Struck << ' ' << Foe.Target().Hittable
                << ' ' << W.Id << ' ' << W.X << ' ' << W.Z << ' ' << W.Facing << ' ' << W.Age;
        }
        std::cout << '\n';
    }
}
