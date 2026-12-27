#include "PondInscription.h"
#include <array>
#include <iostream>

int main()
{
    using Print = hk::PondInscription;
    std::array<std::uint8_t, 33> Header{
        137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,10,0,0,0,5,160,8,6,0,0,0
    };
    int Width = 0, Height = 0;
    if (!Print::Dimensions(Header, Width, Height) || Width != 2560 || Height != 1440) return 1;
    for (int I : {0, 11, 13, 16, 18, 20, 24, 25, 26, 27, 28})
    {
        auto Bad = Header;
        Bad[I] = 255;
        if (Print::Dimensions(Bad, Width, Height)) return 2;
    }
    Header[22] = 7;
    if (Print::Dimensions(Header, Width, Height)) return 3;
    Header[22] = Header[23] = 0;
    if (Print::Dimensions(Header, Width, Height) ||
        Print::Dimensions(std::span(Header).first(25), Width, Height)) return 4;
    int Background, Ink, Opacity;
    while (std::cin >> Background >> Ink >> Opacity)
        std::cout << int(Print::Over(std::uint8_t(Background), std::uint8_t(Ink), std::uint8_t(Opacity))) << '\n';
}
