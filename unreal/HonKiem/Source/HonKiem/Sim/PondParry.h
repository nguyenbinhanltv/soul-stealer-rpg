#pragma once

#include <algorithm>
#include <cmath>

namespace hk
{
// Metres in the original (X, height, Z) coordinate system. The ink layer
// converts to UE coordinates when building the camera-facing vertices.
struct ParryGlint
{
    enum Shape { Star = 0, Ring = 2, Cut = 4, Closing = 5 };
    Shape Kind;
    double X, Y, Z, Size;
    double Power, Cover, Pull;
    double Age = 0, Turn = 0, Head = 0, Tail = 0;
    double ToX = 0, ToY = 0, ToZ = 0;
    bool Steel = false;
};

struct ParryWatch
{
    int Id = 0;
    double Born = 0;

    static double Smooth(double From, double To, double Value)
    {
        const double X = std::clamp((Value - From) / (To - From), 0., 1.);
        return X * X * (3 - 2 * X);
    }

    // As in vfx/parry.ts, pass 0 if the watched enemy left the roster. The
    // ring follows its remaining time even during a slowdown of hostile steps.
    template<class Draw>
    void Update(double Now, int Target, double Left, double X, double Z, double FX, double FZ, Draw Show)
    {
        if (Id != Target)
        {
            Born = Now;
            Id = Target;
        }
        if (!Id) return;
        const double Height = Id == -1 ? 2.35 : 1.28;
        if (Id > 0)
        {
            const double Distance = std::max(.01, std::hypot(FX - X, FZ - Z));
            const double Reach = std::min(.95, Distance);
            X += (FX - X) / Distance * Reach;
            Z += (FZ - Z) / Distance * Reach;
        }
        if (Left <= .28)
        {
            const double Near = 1 - Left / .28;
            Show(ParryGlint{ParryGlint::Star, X, Height, Z, .5 + .35 * Near, .75 + .5 * Near, .35, 1.2, 0, .4});
        }
        if (Left <= 0 || Now < Born) return;
        const double Age = Now - Born;
        const double T = Age / (Age + Left);
        const double Radius = 1.35 + (.24 - 1.35) * T * T;
        const double Size = Radius * 1.02 + .055 * 1.6;
        const double Power = 1.5 * Smooth(0, .5, T) * (1 - Smooth(.88, 1, T));
        Show(ParryGlint{ParryGlint::Closing, X, Height, Z, Size, Power, .4, 1.2, T, 0, Radius / Size, .055 / Size});
    }
};
struct ParryClash
{
    double Born, X, Z, Facing, Turn;
    int Side;

    static double Ease(double T, double Power)
    {
        return 1 - std::pow(1 - std::clamp(T, 0., 1.), Power);
    }

    template<class Draw>
    void Update(double Now, Draw Show) const
    {
        const double Age = Now - Born;
        if (Age < 0 || Age >= .34) return;
        const double Ahead = std::sin(Facing), Aside = std::cos(Facing);
        const double Way = Side == 0 ? -1. : 1.;
        const double DX = Way * Aside, DZ = -Way * Ahead;
        if (Age < .3)
        {
            const double T = Age / .3;
            ParryGlint Star{ParryGlint::Star, X, 1.28, Z, 1.9 * (.5 + .5 * Ease(T * 3.5, 3)),
                            1.6 * std::pow(1 - T, 1.6), .5, 1.4, T, Way * Turn};
            Star.Steel = true;
            Show(Star);
        }
        const double Phase = Age / .34;
        const double Radius = .2 + 1.5 * Ease(Phase, 2.8);
        const double Size = Radius * 1.02 + .05 * 1.6;
        Show(ParryGlint{ParryGlint::Ring, X, 1.28, Z, Size, 1.2 * std::pow(1 - Phase, 1.3),
                         .25, 1.2, Phase, 0, Radius / Size, .05 / Size});
        auto Cut = [&](bool His) {
            const double T = Age / (His ? .26 : .2);
            if (T >= 1) return;
            const double Start = His ? -.7 : .8;
            const double End = His ? 1.9 : -1.1;
            const double Shift = His ? 0 : .6;
            Show(ParryGlint{ParryGlint::Cut,
                X + DX * Start, 1.28 - (His ? .5 : .35), Z + DZ * Start, His ? .1 : .07,
                (His ? 1.5 : 1.1) * (1 - ParryWatch::Smooth(.55, 1, T)), His ? .5 : .4, 1.,
                T, 0, Ease(T / .42, 2.2), std::pow(std::clamp((T - .16) / .84, 0., 1.), 1.5),
                X + DX * End + Ahead * Shift, 1.28 + (His ? .75 : 1.25), Z + DZ * End + Aside * Shift, !His});
        };
        Cut(true);
        Cut(false);
    }
};
}
