#include "BladeSilk.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::BladeSilk Trail;
    hk::Point3 From, Air;
    double Dt, Length;
    std::cout << std::setprecision(17);
    while (std::cin >> Length >> Dt >> From.X >> From.Y >> From.Z >> Air.X >> Air.Y >> Air.Z)
    {
        if (Dt < 0) Trail.Hang(Length, From);
        else Trail.Update(Length, Dt, From, Air);
        for (const auto& P : Trail.Points) std::cout << P.X << ' ' << P.Y << ' ' << P.Z << ' ';
        std::cout << Trail.Flow << '\n';
    }
}
