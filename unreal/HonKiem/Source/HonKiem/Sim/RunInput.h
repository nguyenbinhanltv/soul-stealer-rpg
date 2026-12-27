#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace hk
{
enum Key : std::uint16_t
{
    Slash = 1 << 0, Dash = 1 << 1, DashHeld = 1 << 2,
    Volley = 1 << 3, VolleyHeld = 1 << 4, Wheel = 1 << 5,
    Myriad = 1 << 6, Formation = 1 << 7, CycleTarget = 1 << 8,
    ToggleAuto = 1 << 9, PreciseDash = 1 << 10
};

// Keep quantized axes intact across pause, tape and replay. Truncating twice loses steps.
struct Input
{
    static constexpr int Steps = 99;
    int X = 0;
    int Z = 0;
    std::uint16_t Keys = 0;

    static int Quantize(double Axis)
    {
        if (std::isnan(Axis)) return 0;
        return static_cast<int>(std::clamp(Axis, -1.0, 1.0) * Steps);
    }

    static Input Live(double MoveX, double MoveZ, std::uint16_t Buttons)
    {
        if (!(Buttons & Dash)) Buttons &= ~PreciseDash;
        return {Quantize(MoveX), Quantize(MoveZ), Buttons};
    }

    bool Down(Key Button) const { return (Keys & Button) != 0; }
    double MoveX() const { return double(X) / Steps; }
    double MoveZ() const { return double(Z) / Steps; }
    bool operator==(const Input&) const = default;
};
}
