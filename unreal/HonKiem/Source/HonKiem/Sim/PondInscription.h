#pragma once

#include <algorithm>
#include <cstdint>
#include <iterator>
#include <span>

namespace hk
{
// The browser contributes only the seal and the writing. Validate dimensions
// before a decoder can allocate the image. The renderer supplies the scene.
struct PondInscription
{
    static constexpr int MaxEncoded = 1024 * 1024;

    static bool Dimensions(std::span<const std::uint8_t> Bytes, int& Width, int& Height)
    {
        static constexpr std::uint8_t Header[] = {
            137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 'I', 'H', 'D', 'R'
        };
        if (Bytes.size() < 33 || Bytes.size() > MaxEncoded * 3 / 4 ||
            !std::equal(std::begin(Header), std::end(Header), Bytes.begin()) ||
            Bytes[24] != 8 || Bytes[25] != 6 || Bytes[26] || Bytes[27] || Bytes[28] > 1) return false;
        const auto Size = [&](int Offset) {
            return (std::uint32_t(Bytes[Offset]) << 24) | (std::uint32_t(Bytes[Offset + 1]) << 16) |
                   (std::uint32_t(Bytes[Offset + 2]) << 8) | std::uint32_t(Bytes[Offset + 3]);
        };
        const auto X = Size(16), Y = Size(20);
        if (X < 1 || Y < 1 || X > 2560 || Y > 2560 || X * Y > 3700000) return false;
        Width = static_cast<int>(X);
        Height = static_cast<int>(Y);
        return true;
    }

    static std::uint8_t Over(std::uint8_t Background, std::uint8_t Ink, std::uint8_t Alpha)
    {
        return static_cast<std::uint8_t>((Background * (255 - Alpha) + Ink * Alpha + 127) / 255);
    }
};
}
