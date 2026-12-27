#include "PondReticle.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondReticle Mark;
    double Dt, X, Z, Radius;
    int Id;
    bool Launch, Flying;
    std::cout << std::setprecision(17);
    while (std::cin >> Dt >> Id >> X >> Z >> Radius >> Launch >> Flying)
    {
        Mark.Advance(Dt, Id, X, Z, Radius, Launch, Flying);
        std::cout << Mark.X << ' ' << Mark.Z << ' ' << Mark.Extent() << ' ' << Mark.Turn << ' '
                  << Mark.Opacity() << ' ' << Mark.Flash << ' ' << Mark.Tight << '\n';
    }
}
