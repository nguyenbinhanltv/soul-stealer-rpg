#include "BladeCoils.h"
#include <iostream>
#include <iomanip>

int main()
{
    int Id, Kind, Tier, Aim, Still;
    hk::Point3 Grip, Axis, Eye;
    double Age, Now, Calm, Thin, Length;
    std::cout << std::setprecision(17);
    while (std::cin >> Id >> Kind >> Tier >> Aim >> Age >> Now >> Calm >> Thin >> Still >>
           Grip.X >> Grip.Y >> Grip.Z >> Axis.X >> Axis.Y >> Axis.Z >> Eye.X >> Eye.Y >> Eye.Z >> Length)
    {
        std::cout << Id;
        hk::BladeCoils::Show(Id, static_cast<hk::BladeKind>(Kind), Tier, Aim != 0, Age, Now, Calm, Thin, Still != 0,
                            Grip, Axis, Eye, Length, [](int, const hk::BladeCoils::Rung& R) {
            std::cout << ' ' << R.Left.X << ' ' << R.Left.Y << ' ' << R.Left.Z
                      << ' ' << R.Right.X << ' ' << R.Right.Y << ' ' << R.Right.Z
                      << ' ' << R.Age << ' ' << R.Along << ' ' << R.Ink << ' ' << R.Seed << ' ' << R.Strength;
        });
        std::cout << '\n';
    }
}
