#include "SwordFan.h"
#include <iomanip>
#include <iostream>

using namespace hk;

int main()
{
    Ronin Hero;
    SwordFan Fan{Hero.Facing};
    std::array<FlyingSword, 2> Pair;
    for (int I = 0; I < 2; ++I)
    {
        Pair[I].Slot = I;
        Pair[I].Pose = Fan.Home(Hero.Pose, I, 0);
    }

    double Time = 0;
    bool DashNow;
    auto& P = Hero.Pose;
    std::cout << std::setprecision(17);
    while (std::cin >> P.X >> P.Z >> P.VX >> P.VZ >> Hero.Facing >> DashNow)
    {
        Time += TickSeconds;
        Hero.Act = DashNow ? Action::Dash : Action::Run;
        Fan.Advance(Hero);
        std::cout << Fan.Yaw << ' ' << Fan.Rate << ' ' << Fan.Fold;
        for (auto& Blade : Pair)
        {
            Blade.Previous = Blade.Pose;
            Blade.Follow(Fan, P, Time);
            const auto& X = Blade.Pose.Place;
            const auto& D = Blade.Pose.Axis;
            std::cout << ' ' << X.X << ' ' << X.Y << ' ' << X.Z << ' ' << D.X << ' ' << D.Y << ' ' << D.Z
                      << ' ' << Blade.V.X << ' ' << Blade.V.Y << ' ' << Blade.V.Z
                      << ' ' << Blade.Spin << ' ' << Blade.Pose.Roll << ' ' << Blade.DistanceToPath(1.25, -0.3);
        }
        std::cout << '\n';
    }
}
