#include "PondDigits.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondDigits Digits;
    for (double& V : Digits.Advance)
        if (!(std::cin >> V)) return 2;
    std::cout << std::setprecision(10);
    double Now;
    int Count;
    while (std::cin >> Now >> Count)
    {
        for (int J = 0; J < Count; ++J)
        {
            int Id;
            double Damage, X, Y, Z, Drift;
            bool Crit, Strong, Cold;
            if (!(std::cin >> Id >> Damage >> Crit >> Strong >> Cold >> X >> Y >> Z >> Drift)) return 3;
            Digits.Show(Now, Id, Damage, Crit, Strong, Cold, X, Y, Z, Drift);
        }
        int N = 0;
        Digits.Draw(Now, [&](hk::PondDigits::Glyph G) {
            std::cout << G.X << ' ' << G.Y << ' ' << G.Z << ' ' << G.Height << ' ' << G.Offset << " 0 "
                      << G.Cell << ' ' << G.Opacity << ' ' << G.R << ' ' << G.G << ' ' << G.B << ' ';
            ++N;
        });
        std::cout << N << '\n';
    }
    return 0;
}
