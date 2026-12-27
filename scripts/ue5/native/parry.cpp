#include "PondParry.h"
#include <iomanip>
#include <iostream>

static void Show(const hk::ParryGlint& G)
{
    std::cout << ' ' << int(G.Kind) << ' ' << G.X << ' ' << G.Y << ' ' << G.Z << ' ' << G.Size
              << ' ' << G.Power << ' ' << G.Cover << ' ' << G.Pull << ' ' << G.Age << ' ' << G.Turn
              << ' ' << G.Head << ' ' << G.Tail << ' ' << G.ToX << ' ' << G.ToY << ' ' << G.ToZ << ' ' << G.Steel;
}

int main()
{
    std::cout << std::setprecision(17);
    hk::ParryWatch Watch;
    double Now, Left, X, Z, FX, FZ;
    int Id;
    while (std::cin >> Now >> Id >> Left >> X >> Z >> FX >> FZ)
    {
        std::cout << Now;
        if (Id <= -2) hk::ParryClash{Left, X, Z, FX, FZ, -Id - 2}.Update(Now, Show);
        else Watch.Update(Now, Id, Left, X, Z, FX, FZ, Show);
        std::cout << '\n';
    }
    return std::cin.eof() ? 0 : 1;
}
