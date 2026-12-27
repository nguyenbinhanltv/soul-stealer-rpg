#include "PondClear.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondRound Round;
    double Calm = 1, Dt, Facing, Left;
    int Shape;
    auto& P = Round.Hero.Pose;
    std::cout << std::setprecision(17);
    while (std::cin >> Dt >> Round.Watched.Id >> Shape >> P.X >> P.Z >> Facing >> Left)
    {
        auto& Claw = Round.Foes.front().Warning;
        Claw = {};
        Round.Storm.Circles.clear();
        if (Shape == 1) Claw = {1, 0, 0, Facing, Claw.Duration - Left};
        if (Shape == 2) Round.Storm.Circles.push_back({2, 0, 0, 1.9, Left, 0, false});
        const bool Danger = hk::PondClear::Danger(Round);
        Calm = hk::PondClear::Calm(Calm, Danger, Dt);
        std::cout << Danger << ' ' << Calm << '\n';
    }
}
