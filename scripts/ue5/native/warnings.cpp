#include "PondWarnings.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondWarnings Warnings;
    int Count, Focus;
    bool Patterns;
    double Now, Blended, Elapsed, X, Z;
    std::cout << std::setprecision(12);
    while (std::cin >> Now >> Blended >> Elapsed >> Patterns >> Focus >> X >> Z >> Count)
    {
        std::vector<hk::PondWarnings::Mark> Marks(Count);
        for (auto& M : Marks)
            if (!(std::cin >> M.Id >> M.Owner >> M.X >> M.Z >> M.Facing >> M.Radius >> M.Duration >> M.Age >> M.Circle)) return 2;
        int N = 0;
        Warnings.Show(Marks, Now, Blended, Elapsed, Patterns, Focus, X, Z, [&](const hk::PondWarnings::Drawn& V) {
            const auto& M = V.Shape;
            std::cout << M.X << ' ' << M.Z << ' ' << M.Facing << ' ' << !M.Circle << ' '
                      << M.Radius << ' ' << V.Seed << ' ' << V.Fill << ' ' << V.Snap << ' '
                      << V.Presence << ' ' << V.Time << ' ' << V.Pattern << ' ';
            ++N;
        });
        std::cout << N << '\n';
    }
}
