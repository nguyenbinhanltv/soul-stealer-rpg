#include "PondShot.h"
#include <array>
#include <iostream>
#include <iomanip>

int main()
{
    hk::PondShot Shot;
    hk::Point3 Root, Velocity, Call;
    int Mode, Ride, Offer;
    std::array<hk::Point3, 3> Flowers{};
    double Aspect, Dt, Time, Wheel;
    std::cout << std::setprecision(17);
    while (std::cin >> Mode >> Aspect >> Dt >> Time >> Root.X >> Root.Z >> Velocity.X >> Velocity.Z >> Ride >> Wheel >> Offer >> Call.X >> Call.Z)
    {
        for (auto& Place : Flowers)
            if (!(std::cin >> Place.X >> Place.Z)) return 1;
        Shot.Update(static_cast<hk::PondView>(Mode), Aspect, Dt, Time, Root, Velocity, Ride != 0, Wheel,
                    std::span(Flowers).first(Offer ? Flowers.size() : 0), Call);
        const auto Eye = Shot.Eye();
        std::cout << Eye.X << ' ' << Eye.Y << ' ' << Eye.Z << ' ' << Shot.Field << ' ' << Shot.Aside;
        for (const auto& Place : Flowers)
        {
            const auto Pin = Shot.Project({Place.X, 2.55, Place.Z}, Eye, Shot.Focus, .011, Aspect);
            std::cout << ' ' << Pin.X << ' ' << Pin.Y;
        }
        std::cout << '\n';
    }
}
