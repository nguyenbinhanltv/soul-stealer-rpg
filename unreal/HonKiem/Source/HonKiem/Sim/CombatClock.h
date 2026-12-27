#pragma once

#include <algorithm>

namespace hk
{
inline constexpr double TickSeconds = 1.0 / 60.0;

inline double CountDown(double Seconds)
{
    return Seconds > TickSeconds ? Seconds - TickSeconds : 0.0;
}

// src/game/still.ts. Only hostile simulation skips steps.
struct FoeClock
{
    double Left = 0;
    double RestLeft = 0;
    double Clock = 0;
    int Since = 0;
    int Span = 1;

    bool Advance(bool Watched = false, bool Flashing = false, bool Awed = false)
    {
        Left = CountDown(Left);
        RestLeft = CountDown(RestLeft);
        if (Watched || ++Since < Span) return false;
        Since = 0;
        Span = Left > 0.3 || Flashing || Awed ? 4 : Left > 0 ? 2 : 1;
        Clock += TickSeconds;
        return true;
    }
};

struct Frame
{
    double Dt = 0;
    int Steps = 0;
    double Alpha = 0;
    double FoeAlpha = 0;
    double FoeDt = 0;
    double Halted = 0;
    double Discarded = 0;

    double SimDt() const { return Steps * TickSeconds; }
    double CueDelay(int Batch) const
    {
        return Batch * std::min(TickSeconds, 0.032 / std::max(1, Steps - 1));
    }
};

struct CombatClock
{
    static constexpr int MaxSteps = 5;
    double Accumulator = 0;
    double Hitstop = 0;
    double Rest = 0;
    int Weight = 0;
    double SlowLeft = 0;
    double ImpactScale = 1;
    bool SlowFinish = true;
    double FoeNow = 0;

    // Apply cues after all steps of a frame, in the original batch order.
    void Freeze(double Seconds, int Strength, double Impact = 1.0)
    {
        Impact *= ImpactScale;
        if (Impact <= 0 || Seconds <= 0) return;
        if (Rest > 0 && Strength <= Weight && Strength < 2) return;
        Hitstop = std::max(Hitstop, Seconds * Impact);
        Rest = 0.28;
        Weight = Strength;
    }

    void Crawl(double Seconds) { if (SlowFinish) SlowLeft = std::max(SlowLeft, Seconds); }

    // A held load clears the accumulator. A pause preserves it. A step may begin a load.
    template<class AdvanceTick>
    Frame Advance(double Elapsed, const FoeClock& Foes, AdvanceTick Step, bool Paused = false, bool Held = false)
    {
        Frame Result;
        const double Dt = std::clamp(Elapsed, 0.0, 0.1);
        Result.Dt = Dt;
        Rest = std::max(0.0, Rest - Dt);
        if (Held) Accumulator = 0;
        if (!Paused && !Held)
        {
            if (Hitstop > 0)
            {
                Result.Halted = std::min(Dt, Hitstop);
                Hitstop = std::max(0.0, Hitstop - Dt);
            }
            else
            {
                Result.Discarded = std::max(0.0, Elapsed - Dt);
                SlowLeft = std::max(0.0, SlowLeft - Dt);
                const double T = std::min(SlowLeft / 0.5, 1.0);
                const double Smooth = T * T * (3 - 2 * T);
                Accumulator += Dt * (1 - 0.7 * Smooth);
            }
            while (Accumulator >= TickSeconds && Result.Steps < MaxSteps)
            {
                const bool KeepGoing = Step();
                Accumulator -= TickSeconds;
                ++Result.Steps;
                if (!KeepGoing) break;
            }
            if (Result.Steps == MaxSteps)
            {
                Result.Discarded += Accumulator;
                Accumulator = 0;
            }
        }
        Result.Alpha = std::min(1.0, Accumulator / TickSeconds);
        Result.FoeAlpha = (Foes.Since + Result.Alpha) / Foes.Span;
        const double Now = Foes.Clock - (1 - Result.FoeAlpha) * TickSeconds;
        Result.FoeDt = std::max(0.0, Now - FoeNow);
        FoeNow = Now;
        return Result;
    }
};
}
