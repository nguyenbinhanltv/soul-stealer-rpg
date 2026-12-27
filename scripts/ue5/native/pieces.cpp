#include "BladePieces.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::BladePieces Motion;
    std::vector<hk::BladeHabit> Habits;
    int Count;
    double Dt, Open, Turn;
    hk::Point3 V;
    std::cout << std::setprecision(17);
    while (std::cin >> Count)
    {
        if (Count >= 0)
        {
            if (Count > hk::BladePieces::Capacity) return 1;
            Habits.resize(Count);
            for (auto& H : Habits)
                std::cin >> H.Pivot.X >> H.Pivot.Y >> H.Pivot.Z >> H.Spin >> H.Axis.X >> H.Axis.Y >> H.Axis.Z >>
                    H.Rush >> H.Spread.X >> H.Spread.Y >> H.Spread.Z >> H.Swing >> H.Bob;
            Motion.Wear();
        }
        int Reset;
        if (!(std::cin >> Reset >> Dt >> Open >> Turn >> V.X >> V.Y >> V.Z)) return 2;
        if (Reset) Motion.Scatter();
        Motion.Update(Habits, Dt, Open, Turn, V);
        std::cout << Habits.size();
        for (size_t I = 0; I < Habits.size(); ++I)
        {
            const auto& P = Motion.Parts[I];
            std::cout << ' ' << P.Offset.X << ' ' << P.Offset.Y << ' ' << P.Offset.Z << ' ' <<
                P.Imaginary.X << ' ' << P.Imaginary.Y << ' ' << P.Imaginary.Z << ' ' << P.Real;
        }
        std::cout << '\n';
    }
}
