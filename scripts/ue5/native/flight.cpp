#include "SwordFlight.h"
#include <iomanip>
#include <iostream>

using namespace hk;

int main()
{
    std::cout << std::setprecision(17);
    int Slot, Side, Lane, Recall;
    Direction Aim;
    while (std::cin >> Slot >> Side >> Lane >> Aim.X >> Aim.Z >> Recall)
    {
        if (Lane < 0 || Lane > 2 || Slot < 0 || Slot > 1 || std::abs(Side) != 1) return 2;
        Ronin Hero;
        SwordFan Fan{Hero.Facing};
        SwordFlight B;
        B.Slot = Slot;
        B.Kind = Slot == 0 ? BladeKind::Slash : BladeKind::Pierce;
        B.Side = Side;
        B.Lane = Lane;
        B.Pose = Fan.Home(Hero.Pose, Slot, 0);
        B.Aim = Aim;
        B.Launch();
        int Phase = 0;
        double Time = 0;
        for (int Tick = 1; Tick <= 200; ++Tick)
        {
            Time += TickSeconds;
            Hero.Pose.X += 0.02;
            Hero.Pose.Z -= 0.015;
            Hero.Facing += 0.01;
            Fan.Advance(Hero);
            const auto Home = Fan.Home(Hero.Pose, Slot, Time);
            if (Tick == Recall)
            {
                Phase = 2;
                B.PhaseTime = 0;
                B.Delay = Slot * 0.05;
                B.ReturnTo({Home.Place.X, Home.Place.Z});
            }
            B.Previous = B.Pose;
            B.PhaseTime += TickSeconds;
            bool Crossed = false, Done = false;
            if (Phase == 0)
            {
                B.Aim.X += 0.018;
                B.Aim.Z -= 0.007;
                Crossed = B.Fly();
                if (B.Landed)
                {
                    B.Rest();
                    B.PhaseTime = 0;
                    Phase = 1;
                }
            }
            else if (Phase == 1) B.Linger();
            else Done = B.FlyHome(Home);
            const auto& P = B.Pose.Place;
            const auto& D = B.Pose.Axis;
            std::cout << Tick << ' ' << Phase << ' ' << Crossed << ' ' << Done << ' ' << B.Landed
                      << ' ' << B.Aim.X << ' ' << B.Aim.Z << ' ' << B.Head.X << ' ' << B.Head.Z
                      << ' ' << B.Span << ' ' << B.Duration << ' ' << B.Flown << ' ' << B.Beyond
                      << ' ' << P.X << ' ' << P.Y << ' ' << P.Z << ' ' << D.X << ' ' << D.Y << ' ' << D.Z
                      << ' ' << B.V.X << ' ' << B.V.Y << ' ' << B.V.Z << ' ' << B.Spin << ' ' << B.Pose.Roll
                      << ' ' << B.DistanceToPath(0.4, 0.7) << '\n';
            if (Done) break;
            if (Tick == 200) return 3;
        }
    }
}
