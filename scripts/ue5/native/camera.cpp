#include "PondShot.h"
#include <iostream>
#include <iomanip>

int main()
{
    hk::PondShot Shot;
    hk::Point3 Root, Velocity;
    int Mode, Ride;
    double Aspect, Dt, Time, Wheel;
    std::cout << std::setprecision(17);
    while (std::cin >> Mode >> Aspect >> Dt >> Time >> Root.X >> Root.Z >> Velocity.X >> Velocity.Z >> Ride >> Wheel)
    {
        Shot.Update(static_cast<hk::PondView>(Mode), Aspect, Dt, Time, Root, Velocity, Ride != 0, Wheel);
        const auto Eye = Shot.Eye();
        std::cout << Eye.X << ' ' << Eye.Y << ' ' << Eye.Z << ' ' << Shot.Field << ' ' << Shot.Aside << '\n';
    }
}
