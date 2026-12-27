#include "PondLotus.h"
#include <iomanip>
#include <iostream>

int main()
{
    using namespace hk;
    std::array<PondLotus, 3> Flowers{};
    constexpr SpringOffer::Gift Kind[] = {SpringOffer::Ember, SpringOffer::Lotus, SpringOffer::Moons};
    std::cout << std::setprecision(17);
    for (int I = 0; I < 3; ++I)
        Flowers[I].Open({Kind[I], (I - 1) * 3., I == 1 ? -2.9 : -1.74, 0}, I, 0);
    for (int Frame = 1; Frame <= 240; ++Frame)
    {
        if (Frame == 135)
        {
            Flowers[0].Taken = 0;
            Flowers[1].Left = Flowers[2].Left = 0;
        }
        for (int I = 0; I < 3; ++I)
            Flowers[I].Tick(1. / 60, Frame / 60., Frame < 135,
                I ? 0. : std::clamp((Frame - 108.) / 27., 0., 1.), {2, 1.3, 0}, {1.9, 1.5, .1});

        for (const auto& F : Flowers)
            if (F.HasPetals)
                for (const auto& P : F.Row)
                    std::cout << P.Root.X << ' ' << P.Root.Y << ' ' << P.Root.Z << ' ' << P.Heading << ' ' << P.Lean
                              << ' ' << P.Height << ' ' << P.Girth << ' ' << P.Gone << ' ' << P.Light << ' ';
        for (const auto& F : Flowers)
            if (F.Presence > 0)
                std::cout << F.X << ' ' << F.Z << " 1.1 " << F.Seed << ' ' << F.Presence << ' ' << F.Held << ' ' << F.Age << ' ';
        for (const auto& F : Flowers)
            if (F.Symbol.Presence > 0)
            {
                const auto& V = F.Symbol;
                std::cout << V.At.X << ' ' << V.At.Y << ' ' << V.At.Z << ' ' << V.Size << ' '
                          << int(F.Kind) << ' ' << V.Presence << ' ' << V.Heat << ' ' << F.Seed << ' ';
            }
        std::cout << "-100\n";
    }
}
