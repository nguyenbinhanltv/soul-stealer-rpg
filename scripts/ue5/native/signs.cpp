#include "PondSigns.h"
#include <iomanip>
#include <iostream>

int main()
{
    std::cout << std::setprecision(17);
    hk::BellShell Bell;
    for (int I = 0; I <= 150; ++I)
    {
        const double Closed = I < 96 ? std::clamp(I / 90., 0., 1.) : 0.;
        const double Now = I / 60., Previous = std::max(0, I - 1) / 60.;
        if (I == 96) Bell.Strike(.6, -.8, Previous);
        const bool Visible = Bell.Advance(Closed, Now, Now - Previous);
        std::cout << Visible << ' ' << Bell.Stands << ' ' << Bell.Age << ' ' << Bell.X << ' ' << Bell.Z;
        for (int J = 0; J < 3; ++J)
        {
            const double Height = hk::SwordSign::Height(0, 2.3, 0, 2.3 / 2);
            const double Span = std::hypot(double(J - 1), Height - 1., 2.);
            const hk::SwordSign Sign(I / 60., J, 3, I < 25, Span);
            std::cout << ' ' << Height << ' ' << Sign.Reach << ' ' << Sign.Fresh << ' ' << Sign.Radius
                      << ' ' << Sign.Brightness << ' ' << Sign.Step << ' ' << Sign.Arch;
        }
        std::cout << '\n';
    }
}
