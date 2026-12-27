#pragma once

#include <algorithm>
#include <cmath>

namespace hk
{
// Ordinary (unmarked) enemies in src/render/vfx/bars.ts.
struct PondBar
{
    double Health = 1, Was = 1, Struck = -10, Opacity = 0;
    void Update(double Now, double Dt, double Fraction)
    {
        const double Next = std::clamp(Fraction, 0.0, 1.0);
        if (Next < Health - 1e-4) Struck = Now;
        Health = Next;
        const double Since = Now - Struck;
        if (Since > 0.18) Was += (Health - Was) * (1 - std::exp(-9 * Dt));
        Was = std::max(Was, Health);
        const double T = std::clamp((Since - 2.2) / 0.45, 0.0, 1.0);
        const double Want = Health > 0 && Health < 1 ? 1 - T * T * (3 - 2 * T) : 0;
        Opacity += (Want - Opacity) * (1 - std::exp(-(Want > Opacity ? 30 : 14) * Dt));
    }
};
}
