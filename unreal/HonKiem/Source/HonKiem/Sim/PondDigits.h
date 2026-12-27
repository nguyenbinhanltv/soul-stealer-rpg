#pragma once

#include <algorithm>
#include <array>
#include <cmath>

namespace hk
{
// Keep the 26 slots in draw order, even when the shortest remaining life is in the middle.
class PondDigits
{
    struct Number
    {
        double Born = -1e6, Struck = 0, Life = .72, Value = 0;
        double X = 0, Y = 0, Z = 0, Drift = 0;
        int Target = 0;
        bool Critical = false, Strong = false, Cold = false;
        bool Alive(double Now) const { return Now >= Born && (Now - Born) / Life < 1; }
    };
    std::array<Number, 26> Pool{};
    static double Smooth(double Lo, double Hi, double V)
    {
        const double T = std::clamp((V - Lo) / (Hi - Lo), 0., 1.);
        return T * T * (3 - 2 * T);
    }

public:
    struct Glyph
    {
        double X, Y, Z, Height, Offset;
        int Cell;
        double Opacity, R, G, B;
    };
    std::array<double, 11> Advance{};

    void Clear() { Pool.fill(Number{}); }

    void Show(double Now, int Target, double Damage, bool Critical, bool Strong, bool Cold,
              double X, double Y, double Z, double Drift)
    {
        auto* Best = &Pool[0];
        for (auto& N : Pool)
        {
            if (N.Target == Target && N.Alive(Now) && Now - N.Struck <= .24)
            {
                N.Value += Damage;
                N.Critical |= Critical;
                N.Strong |= Strong;
                N.Struck = Now;
                N.Born = std::max(N.Born, Now - .72 * .3);
                return;
            }
            if (N.Born + N.Life - Now < Best->Born + Best->Life - Now) Best = &N;
        }
        *Best = {Now, Now, Critical ? .72 * 1.2 : .72, Damage, X, Y + (Target < 0 ? .35 : .45),
                 Z, Drift, Target, Critical, Strong, Cold};
    }

    template<class Write>
    void Draw(double Now, Write Out) const
    {
        for (const auto& N : Pool)
        {
            if (!N.Alive(Now)) continue;
            const double Age = Now - N.Born, Punch = 1 - std::clamp((Now - N.Struck) / .13, 0., 1.);
            const double Size = (N.Critical ? .05 : .03) * (N.Strong ? 1.22 : 1) *
                (1 + (N.Critical ? .75 : .45) * Punch * Punch * Punch) * Smooth(0, .03, Age + .012);
            const double Rest = 1 - std::clamp(Age / .7, 0., 1.);
            const double X = N.X + N.Drift * (1 - Rest * Rest), Y = N.Y + 2.1 * Age - 1.9 * Age * Age;
            const double Opacity = 1 - Smooth(.62, 1, Age / N.Life);
            const bool Hurt = N.Target < 0;
            // COLORS.soul (#5ff0ff) in linear space, lerped to white by .42 and scaled by 1.12.
            const double R = Hurt ? 1.5 : N.Cold ? .5447372188380022 : 1.12;
            const double G = Hurt ? .2 : N.Cold ? 1.0364400806315386 : 1.12;
            int Cells[6], First = 6;
            int Value = static_cast<int>(std::clamp(std::round(N.Value), 1., 99999.));
            for (; Value; Value /= 10) Cells[--First] = Value % 10;
            if (N.Strong) Cells[--First] = 10;
            double Width = 0;
            for (int I = First; I < 6; ++I) Width += Advance[Cells[I]];
            double Pen = -Width / 2;
            for (int I = First; I < 6; ++I)
            {
                const double Step = Advance[Cells[I]];
                Out(Glyph{X, Y, N.Z, Size, Pen + Step / 2, Cells[I], Opacity, R, G, Hurt ? .12 : 1.12});
                Pen += Step;
            }
        }
    }
};
}
