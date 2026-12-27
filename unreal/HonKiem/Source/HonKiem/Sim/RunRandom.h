#pragma once

#include <cmath>
#include <cstdint>
#include <span>

namespace hk
{
// One gameplay stream per world. Cosmetic choices must use a separate stream.
struct RunRandom
{
    std::uint32_t State;
    std::uint64_t Draws = 0;

    explicit RunRandom(std::uint32_t Seed) : State(Seed) {}

    double Next()
    {
        ++Draws;
        State += 0x6d2b79f5u;
        std::uint32_t T = State;
        T = (T ^ (T >> 15)) * (T | 1u);
        T ^= T + (T ^ (T >> 7)) * (T | 61u);
        return double(T ^ (T >> 14)) / 4294967296.0;
    }

    double Range(double Low, double High) { return Low + (High - Low) * Next(); }
    int Index(int Count) { return static_cast<int>(std::floor(Next() * Count)); }
    bool Chance(double Probability) { return Next() < Probability; }
    int Sign() { return Next() < 0.5 ? -1 : 1; }

    int Weighted(std::span<const double> Weights)
    {
        double Total = 0;
        for (double Weight : Weights) Total += Weight;
        if (Total <= 0) return -1;
        double Left = Next() * Total;
        int Last = -1;
        for (double Weight : Weights)
        {
            ++Last;
            Left -= Weight;
            if (Weight > 0 && Left < 0) return Last;
        }
        while (Last >= 0 && Weights[Last] <= 0) --Last;
        return Last;
    }
};
}
