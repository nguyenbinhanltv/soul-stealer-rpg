#include "ArenaGeometry.h"
#include <bit>
#include <cstdint>
#include <iostream>

using namespace hk;

static double Value()
{
    std::uint64_t Bits = 0;
    std::cin >> Bits;
    return std::bit_cast<double>(Bits);
}

static void Write(std::initializer_list<double> Values)
{
    for (double X : Values) std::cout << std::bit_cast<std::uint64_t>(X) << ' ';
    std::cout << '\n';
}

int main()
{
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    char Kind;
    while (std::cin >> Kind)
    {
        if (Kind == 'M')
        {
            const double A = Value(), X = Value(), Y = Value(), S = Value(), Power = Value();
            Write({exact::Sin(A), exact::Cos(A), exact::Atan2(Y, X), exact::Asin(S), exact::Acos(S),
                   exact::Exp(X), exact::Pow(std::abs(Y), Power), exact::Round(A), TurnBetween(X, Y)});
        }
        else if (Kind == 'D')
        {
            for (const auto& Obstacle : Obstacles()) Write({Obstacle.X, Obstacle.Z, Obstacle.Radius});
        }
        else if (Kind == 'A')
        {
            const Arc Shape{Value(), Value(), Value()};
            const double Distance = Value(), Aside = Value(), Radius = Value();
            Write({Within(Shape, Distance, Aside, Radius) ? 1.0 : 0.0});
        }
        else if (Kind == 'B')
        {
            Body Actor{Value(), Value(), Value(), Value()};
            const double Radius = Value();
            Direction Way{Value(), Value()};
            const double Reach = Value();
            const auto Run = FreeRun(Actor.X, Actor.Z, Way, Radius, Reach);
            BendRoundLanterns(Way, Actor.X, Actor.Z, Radius, Reach);
            const auto Normal = Constrain(Actor, Radius);
            Write({Actor.X, Actor.Z, Actor.VX, Actor.VZ, Normal ? 1.0 : 0.0,
                   Normal ? Normal->X : 0.0, Normal ? Normal->Z : 0.0, Way.X, Way.Z,
                   Run.Distance, Run.Stone ? 1.0 : 0.0});
        }
        else return 1;
        if (!std::cin) return 2;
    }
    return 0;
}
