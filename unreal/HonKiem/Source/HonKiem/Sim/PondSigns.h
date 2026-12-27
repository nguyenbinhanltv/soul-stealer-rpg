#pragma once

#include <algorithm>
#include <cmath>

namespace hk
{
// Two instance rows per flying blade in render/vfx/pointing.ts. All distances are metres.
struct SwordSign
{
    double Reach, Fresh, Radius, Brightness, Step, Arch;

    SwordSign(double Age, int Before, int Count, bool Aiming, double Distance)
    {
        Reach = std::clamp(Age / .11, 0., 1.);
        Fresh = std::exp(-7 * Age);
        const double Left = 1 - std::clamp(Age / .22, 0., 1.);
        Radius = .34 * (1 + 1.1 * (Left * Left * Left));
        Brightness = std::clamp(Age / .08, 0., 1.);
        Step = Before - (Count - 1) / 2.;
        Arch = Aiming ? .07 * Distance : 0;
    }

    static double Height(double Base, double Above, double Bottom, double Top)
    {
        if (Top <= .84) return Above;
        return Base + (Above - Base) * std::clamp((.84 - Bottom) / std::max(.001, Top - Bottom), 0., 1.);
    }
};

struct BellShell
{
    static constexpr int Around = 72, Rows = 13;
    static constexpr double Profile[Rows] = {0, .04, .1, .2, .34, .5, .64, .74, .8, .86, .92, .97, 1};
    double Stands = 0, Age = .7, X = 0, Z = 1, StruckAt = -1;

    void Strike(double DirX, double DirZ, double AtTime)
    {
        StruckAt = AtTime;
        X = -DirX;
        Z = -DirZ;
    }

    bool Advance(double Closed, double Now, double Delta)
    {
        Stands = std::max(Closed, Stands - 7 * Delta);
        Age = std::min(.7, Now - StruckAt);
        return Stands > 0 || Age < .7;
    }

    struct Section { double Radius, Height; };
    static Section Outline(double V)
    {
        const double Wall = std::min(V / .74, 1.), Dome = std::max(0., (V - .74) / .26) * 1.5708;
        const double R = 1.16 + .34 * (1 - Wall) + .36 * std::pow(1 - Wall, 5);
        return {R * std::cos(Dome), 1.86 * Wall + .62 * std::sin(Dome)};
    }

    struct Sample { double Radius, Height, Far, NormalR, NormalY; };
    Sample At(double V, double Side) const
    {
        auto Here = Outline(V);
        const auto A = Outline(V - .01), B = Outline(std::min(V + .01, 1.));
        if (Age < .7)
        {
            Here.Radius += std::exp(-Age * 5) * (.07 * (2 * Side * Side - 1) * std::cos(Age * 70) +
                .05 * std::exp(-Age * 9)) * (1 - .7 * V);
        }
        const double Along = std::acos(std::clamp(Side, -1., 1.)) * Here.Radius;
        return {Here.Radius, Here.Height, std::hypot(Along, Here.Height - 1.15), B.Height - A.Height, A.Radius - B.Radius};
    }
};
}
