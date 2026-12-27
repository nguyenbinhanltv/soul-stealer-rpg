#include "PondRoam.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondShot Live;
    auto& P = Live.Focus;
    if (!(std::cin >> P.X >> P.Y >> P.Z >> Live.Range >> Live.Yaw >> Live.Pitch >> Live.Field)) return 1;
    Live.Aside = .1;
    hk::PondRoam Camera(Live);
    std::cout << std::setprecision(17);
    double Dt, Yaw, Pitch, Factor, Right, Up;
    while (std::cin >> Dt >> Yaw >> Pitch >> Factor >> Right >> Up)
    {
        Camera.Turn(Yaw, Pitch);
        if (Factor != 1) Camera.Approach(Factor);
        if (Right != 0 || Up != 0) Camera.Drift(Right, Up);
        Camera.Update(Dt);
        const auto Eye = Camera.Eye();
        const auto& Look = Camera.At.Focus;
        const auto Axis = hk::Point3{Look.X - Eye.X, Look.Y - Eye.Y, Look.Z - Eye.Z};
        const double Size = Axis.Size();
        std::cout << Eye.X << ' ' << Eye.Y << ' ' << Eye.Z << ' '
                  << Axis.X / Size << ' ' << Axis.Y / Size << ' ' << Axis.Z / Size << ' '
                  << Camera.At.Range << ' ' << Camera.At.Aside << '\n';
    }
    return Live.Aside == .1 ? 0 : 2;
}
