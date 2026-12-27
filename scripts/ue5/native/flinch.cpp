#include "PondFlinch.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondFlinch Pulse;
    std::cout << std::setprecision(17);
    double Flash, Delta;
    while (std::cin >> Flash >> Delta)
    {
        Pulse.Update(Flash, Delta);
        const auto Live = Pulse.Strength(false);
        for (int I = 0; I < 10; ++I)
            if (Pulse.Strength(true) != Live * 0.2 || Pulse.Strength(false) != Live) return 1;
        std::cout << Live << ' ' << Pulse.Strength(true) << '\n';
    }
}
