#include "PondLightning.h"
#include <iomanip>
#include <iostream>

int main()
{
    using Arc = hk::PondLightning;
    std::cout << std::setprecision(12);
    Arc Bolts;
    // Fixed samples make the cosmetic stream reproducible without using gameplay randomness.
    auto Sample = []() { return .38; };
    for (int I = 0; I < 90; ++I)
    {
        const double Now = I / 60.;
        if (I == 0) Bolts.Fall(Now, {.2, .05, -1.5}, .5, Sample);
        if (I == 9) Bolts.Arc(Now, {3, 1.8, 2}, {1.8, .8, 0}, .3, .24, Arc::Dye::Thunder);
        if (I == 28 || I == 48)
        {
            const double Scale = I == 28 ? 1. : 1.5;
            const hk::Point3 Chest{-.3, 1.2, .34}, Tip{-.55, 2.3, .6};
            Bolts.Fall(Now, Tip, I == 28 ? .42 : .62, Sample);
            Bolts.Arc(Now, Tip, Chest, .34 * Scale, .34, Arc::Dye::Storm);
            Bolts.Arc(Now, Chest, {-.2, 2.1, .45}, .24, .26 + .38 * .16, Arc::Dye::Thunder);
        }
        if (I == 54) Bolts.Arc(Now, {1, 2, 3}, {1, 2, 3}, .3, .24, Arc::Dye::Thunder);
        int Count = 0;
        Bolts.Draw(Now, Sample, [&](const Arc::Link& L) {
            std::cout << L.A.X << ' ' << L.A.Y << ' ' << L.A.Z << ' ' << L.Width << ' '
                      << L.B.X << ' ' << L.B.Y << ' ' << L.B.Z << ' ' << L.Power << ' '
                      << (L.Color == Arc::Dye::Storm) << ' ';
            ++Count;
        });
        std::cout << Count << '\n';
    }
}
