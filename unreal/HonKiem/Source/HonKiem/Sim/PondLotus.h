#pragma once

#include "SpringOffer.h"
#include "SwordFan.h"
#include <array>
#include <cmath>

namespace hk
{
// Presentation only. Every random-looking variation comes from the effect
// clock and the instance number, never from the run's random generator.
struct PondLotus
{
    struct Petal
    {
        Point3 Root;
        double Heading, Lean, Height, Girth, Gone, Light;
    };
    struct Shape
    {
        Point3 At, Normal;
    };
    struct Sign
    {
        Point3 At;
        double Size = 0, Presence = 0, Heat = 0;
    };
    double X = 0, Z = 0, Seed = 0, Age = 0, Held = 0;
    double Taken = -1, Left = -1, Presence = 0;
    SpringOffer::Gift Kind{};
    bool Visible = false, HasPetals = false;
    Sign Symbol;
    std::array<Petal, 23> Row{};

    static double Hash(double N)
    {
        const double V = std::sin(N * 127.1 + 11.7) * 43758.5453;
        return V - std::floor(V);
    }
    static double Clamp(double T) { return std::clamp(T, 0., 1.); }
    static double Ease(double T, double Power) { return 1 - std::pow(1 - Clamp(T), Power); }
    static double Smooth(double From, double To, double V)
    {
        const double T = Clamp((V - From) / (To - From));
        return T * T * (3 - 2 * T);
    }
    void Open(const SpringOffer::Bloom& Bloom, int Index, double Now)
    {
        Kind = Bloom.Kind;
        X = Bloom.X;
        Z = Bloom.Z;
        Seed = Hash(Now * 7 + Index);
        Age = -.12 * Index;
        Held = Presence = 0;
        Left = Taken = -1;
        Visible = HasPetals = false;
        Symbol = {};
    }

    void Tick(double Dt, double Now, bool Offered, double Fill, Point3 Chest, Point3 Back)
    {
        // The web batch drops a folded flower after drawing its last frame.
        const bool Folded = Left >= .7;
        Age += Dt;
        if (Taken >= 0) Taken += Dt;
        else if (Left >= 0) Left += Dt;
        else if (!Offered) Left = 0;
        else Held = Fill;
        Visible = Age >= 0 && Taken < .42 + .85 && !Folded;
        HasPetals = false;
        Symbol = {};
        Presence = 0;
        if (!Visible) return;
        const double Rise = Ease(Age / .9, 2.2);
        const double Going = Clamp(Left / .7);
        const double Burst = Clamp(Taken / .75);
        const double Unfold = Smooth(.25, 1.15, Age) * (1 - Smooth(0, .7, Going));
        Presence = Smooth(.5, 1.2, Age) * (1 - Smooth(0, .6, Going)) * (1 - Smooth(0, .5, Burst));
        if (Burst < 1) Draw(Now, Rise, Unfold, Going * Going, Burst);
        if (Taken < 0)
        {
            const double Bob = std::sin(Now * 1.7 + Seed * 6) * .05;
            if (Presence > 0) Symbol = {{X, 1.86 + Bob, Z}, .6 * (1 + .16 * Held), Presence, Held};
            return;
        }
        const double Flown = Clamp(Taken / .42), After = Clamp((Taken - .42) / .85);
        if (After > 0)
            Symbol = {{Back.X, Back.Y + .35, Back.Z}, .9 + .85 * Ease(After, 3), 1, 1 - After * 1.6};
        else
        {
            const double T = Flown * Flown;
            Symbol = {{X + (Chest.X - X) * T, 1.86 + (Chest.Y - 1.86) * T, Z + (Chest.Z - Z) * T},
                      .6 * (1.16 - .8 * T), 1, 1};
        }
    }

    void Draw(double Now, double Rise, double Unfold, double Sink, double Burst)
    {
        struct Ring { int Count; double Lean, Height, Girth, Lift; };
        constexpr Ring Rings[] = {{9, 1.28, .98, .31, .02}, {8, .95, .86, .28, .06}, {6, .55, .66, .22, .1}};
        const double Thrown = Ease(Burst, 2);
        const double Light = (.35 + .5 * Unfold + .9 * Held) * (1 - Sink) + Burst;
        HasPetals = true;
        int Index = 0;
        for (int R = 0; R < 3; ++R)
        {
            const auto& Group = Rings[R];
            const double Spread = Smooth(R * .14, .72 + R * .14, Unfold);
            const double Sway = std::sin(Now * 1.3 + Seed * 6 + R) * .03;
            for (int N = 0; N < Group.Count; ++N)
            {
                const double Own = Hash(Seed * 31 + R * 17 + N);
                const double Heading = (N + R * .5) / Group.Count * exact::Pi * 2 + Seed * 6 +
                    (Own - .5) * .16 + Thrown * (Own - .5) * 2;
                const double Out = Thrown * (.8 + 1.3 * Own);
                const double Size = (.35 + .65 * Rise) * (.92 + .16 * Own) * (1 - .35 * Burst);
                const double Y = Group.Lift - .95 * (1 - Rise) - 1.05 * Sink +
                    Thrown * (.5 + 1.2 * Own) - Burst * Burst * .6;
                const double Lean = .1 + (Group.Lean - .1) * Spread + Sway + Burst * (Own - .2) * 1.4;
                Row[Index++] = {{X + std::sin(Heading) * Out, Y, Z + std::cos(Heading) * Out},
                                Heading, Lean, Group.Height * Size, Group.Girth * Size, std::max(Burst, Sink * .6), Light};
            }
        }
    }

    // PETAL_VERTEX evaluated on the 63 vertices of petalShape.
    struct Placement
    {
        const Petal& P;
        double C, S, HC, HS, Curl;
        explicit Placement(const Petal& In)
            : P(In), C(std::cos(P.Lean)), S(std::sin(P.Lean)), HC(std::cos(P.Heading)), HS(std::sin(P.Heading)),
              Curl(.42 - .64 * Clamp(P.Lean / 1.2)) {}

        Shape Vertex(Point3 V, Point3 Normal) const
        {
            const double A = V.X * P.Girth, B = V.Y * P.Height, D = (V.Z - V.Y * V.Y * Curl) * P.Height;
            const double OffsetZ = B * S + D * C + .1, NZ = Normal.Y * S + Normal.Z * C;
            return {{P.Root.X + A * HC + OffsetZ * HS, P.Root.Y + B * C - D * S, P.Root.Z + OffsetZ * HC - A * HS},
                    {Normal.X * HC + NZ * HS, Normal.Y * C - Normal.Z * S, NZ * HC - Normal.X * HS}};
        }
    };
};
}
