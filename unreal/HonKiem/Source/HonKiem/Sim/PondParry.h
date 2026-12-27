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
}
