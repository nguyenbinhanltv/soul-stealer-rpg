#include "SpringDirector.h"
#include <iomanip>
#include <iostream>

using hk::SpringDirector;

template<class... T> void Out(T... Numbers) { ((std::cout << Numbers << ' '), ...); }

int main()
{
    std::cout << std::setprecision(17);
    std::uint32_t Seed;
    int Wave, Size;
    while (std::cin >> Seed >> Wave >> Size)
    {
        hk::RunRandom Rng(Seed);
        SpringDirector D;
        if (D.Begin(0, Rng) || D.Begin(4, Rng) || !D.Begin(Wave, Rng)) return 2;
        Out(Rng.State, D.Remaining);
        for (const auto& Pack : D.Groups)
        {
            Out(Pack.size());
            for (auto Entry : Pack) Out(int(Entry.Type), int(Entry.Mark));
        }
        std::cout << '\n';
        for (int I = 0; I < Size; ++I)
        {
            hk::Body Hero;
            int Alive;
            if (!(std::cin >> Hero.X >> Hero.Z >> Alive)) return 3;
            D.Advance(Alive, Hero, Rng, [&](SpringDirector::Recruit Who, double X, double Z)
            {
                Out(int(Who.Type), int(Who.Mark), X, Z);
                // Isolate the director. Actual spawn consumes the same five draws on both sides.
                for (int J = 0; J < 5; ++J) Rng.Next();
            });
            Out(D.Remaining, D.Timer, D.Groups.size(), Rng.State, D.Queue.size());
            for (auto Entry : D.Queue)
                Out(int(Entry.Who.Type), int(Entry.Who.Mark), Entry.X, Entry.Z, Entry.Delay);
            std::cout << '\n';
        }
    }
}
