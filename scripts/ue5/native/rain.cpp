#include "MyriadRain.h"
#include <iomanip>
#include <iostream>

static void Print(hk::Point3 P)
{
    std::cout << ' ' << P.X << ' ' << P.Y << ' ' << P.Z;
}

int main()
{
    using Rain = hk::MyriadRain;
    Rain Scene;
    Scene.Begin({1, 0, 2}, 12345);
    std::cout << std::setprecision(15);
    int Landed = 0;
    for (int I = 0; I <= 324; ++I)
    {
        const double T = I / 60.;
        Rain::Target Enemies[] = {{1, 2 - T, 4, .5}, {2, 1, 5, .45}, {9, -5, 1, .4}, {4, 38, 2, 1}};
        if (T >= 2.75) Scene.Place = {std::min(T, 3.2) - 2, 0, 4};
        const auto Big = Scene.Raise(T);
        std::cout << I;
        Print(Big.Point);
        std::cout << ' ' << Big.Size << ' ' << Big.Here << ' ' << Big.Glow << ' ' << Big.Flame
                  << ' ' << Big.Heat << ' ' << Big.Whirl;
        const std::span<const Rain::Target> Visible(Enemies, I < 99 ? 4u : 0u);
        Scene.Frame(T, {1 + T, 10, 11}, Visible, [&](const Rain::Light& L, hk::Point3) {
            Print(L.Grip);
            std::cout << ' ' << L.Size;
            Print(L.Along);
            std::cout << " 0";
            Print(L.Side);
            std::cout << ' ' << L.Cover << ' ' << L.Power << ' ' << L.Gone;
            if (L.Impact) ++Landed;
        });
        std::cout << ' ' << Landed << '\n';
    }
    return Landed == Rain::Count ? 0 : 1;
}
