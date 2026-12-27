#include "PondBamboo.h"
#include <iomanip>
#include <iostream>

using namespace hk;

static void Print(Point3 V)
{
    std::cout << ' ' << V.X << ' ' << V.Y << ' ' << V.Z;
}

int main()
{
    std::cout << std::setprecision(17);
    PondRound Game;
    Game.Foes.resize(1);
    Game.Foes[0].Pose = {4.1, -3.6};
    Game.Foes[0].Radius = 0.4;
    Game.Hero.Pose = {-2.8, -4};
    auto& List = Game.Grove.Stalks;
    List = {{108, -3, -4, 5.5, 0.85, -0.12}, {109, 4, -3.2, 6.4, 0.97, -0.45},
            {110, -3.4, -3.5, 6.1, 0.69, -0.07}};
    PondBamboo Art;
    for (int I = 1; I <= 420; ++I)
    {
        Frame F;
        F.Alpha = (I % 7) / 7.;
        F.FoeAlpha = (I % 4) / 4.;
        F.FoeDt = I % 30 ? TickSeconds : 0.075;
        for (auto& S : List)
        {
            S.Age += TickSeconds;
            if (S.Cut >= 0 && (!S.Hostile || I % 2 == 0)) S.Cut += TickSeconds;
        }
        if (I == 133)
        {
            PondEvent E{PondCue::BambooSpring, 108};
            E.DirX = 0.6;
            E.DirZ = -0.8;
            Art.Feel(E, List);
        }
        for (int J = 0; J < 3; ++J) if (I == 155 + 10 * J)
        {
            Game.Fell(List[J], J == 1 ? 1.2 : -2.7, J == 1);
            if (J == 2) List[J].Broken = true;
            Art.Feel(Game.Events.back(), List);
        }
        Art.Update(Game, F, I * TickSeconds);
        std::cout << Art.Stalks.size() << ' ' << Art.Shoots.size();
        for (auto* Parts : {&Art.Stalks, &Art.Shoots}) for (const auto& P : *Parts)
        {
            Print(P.Right);
            Print(P.Up);
            Print(P.Back);
            Print(P.Foot);
            if (Parts == &Art.Shoots) continue;
            Print(P.Tint);
            Print(P.Plane);
            std::cout << ' ' << P.Along;
            Print(P.Bend);
            std::cout << ' ' << P.Heat << ' ' << P.Gone << ' ' << P.Broken << ' ' << P.Opens;
        }
        std::cout << '\n';
    }
    Art.Update(PondRound{}, Frame{}, 0);
    return Art.Swings.empty() && Art.Stalks.empty() && Art.Shoots.empty() ? 0 : 1;
}
