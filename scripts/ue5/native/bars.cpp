#include "PondBar.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondBar Bar;
    std::cout << std::setprecision(17);
    double Now, Dt, Health;
    while (std::cin >> Now >> Dt >> Health)
    {
        Bar.Update(Now, Dt, Health);
        std::cout << Bar.Health << ' ' << Bar.Was << ' ' << Bar.Opacity << '\n';
    }
}
