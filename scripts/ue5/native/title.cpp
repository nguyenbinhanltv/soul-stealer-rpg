#include "TitleFan.h"
#include <iomanip>
#include <iostream>

int main()
{
    const hk::Ronin Hero;
    hk::TitleFan Display(Hero);
    std::cout << std::setprecision(17);
    for (int Tick = 0; Tick <= 3600; Tick++)
    {
        for (const auto& B : Display.Blades)
        {
            const auto& P = B.Pose.Place;
            const auto& D = B.Pose.Axis;
            std::cout << B.Id << ' ' << B.Slot << ' ' << int(B.Kind) << ' ' << B.Tier << ' '
                      << P.X << ' ' << P.Y << ' ' << P.Z << ' ' << D.X << ' ' << D.Y << ' ' << D.Z
                      << ' ' << B.Pose.Roll << '\n';
        }
        Display.Step(Hero);
    }
}
