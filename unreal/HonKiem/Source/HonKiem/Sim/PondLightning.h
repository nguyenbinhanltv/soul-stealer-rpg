#pragma once

#include "SwordFan.h"
#include <algorithm>
#include <array>

namespace hk
{
// The cosmetic stream comes from the caller. Nothing here draws from the replay's RNG.
class PondLightning
{
public:
    enum class Dye { Storm, Thunder };
    struct Link
    {
        Point3 A, B;
        Dye Color;
        double Width, Power;
    };

private:
    struct Bolt
    {
        Point3 From, To;
        std::array<Point3, 13> Path;
        std::array<Point3, 4> Twig;
        double Born = -1e6, Life = .24, Width = 0;
        int Joints = 0, Shape = -1;
        Dye Color = Dye::Storm;
        bool Falls = false;
    };
    std::array<Bolt, 26> Pool{};

    template<class Random>
    static void Bend(Bolt& B, Random& Sample)
    {
        const auto Between = [&](double A, double Z) { return A + Sample() * (Z - A); };
        const Point3 D{B.To.X - B.From.X, B.To.Y - B.From.Y, B.To.Z - B.From.Z};
        const double Flat = std::hypot(D.X, D.Z), Length = D.Size();
        const Point3 Side = B.Falls ? Point3{1, 0, 0} : Flat > 0 ? Point3{-D.Z / Flat, 0, D.X / Flat} : Point3{};
        const double Stray = B.Falls ? .8 : std::min(.42, Length * .13);
        for (int I = 0; I <= B.Joints; ++I)
        {
            const bool End = I == 0 || I == B.Joints;
            const double Off = End ? 0 : Between(-Stray, Stray);
            const double Up = End ? 0 : Between(-Stray, Stray);
            B.Path[I] = {B.From.X + D.X * I / B.Joints + Side.X * Off, B.From.Y + D.Y * I / B.Joints + Up,
                         B.From.Z + D.Z * I / B.Joints + Side.Z * Off};
        }
        const auto& Root = B.Path[1 + static_cast<int>(Sample() * (B.Joints - 1))];
        const double Way = Sample() < .5 ? -1. : 1.;
        for (int I = 0; I <= 3; ++I)
        {
            const double Out = I * (B.Falls ? 1.1 : .34);
            B.Twig[I] = {Root.X + Side.X * Way * Out + (D.X / Length) * Out * .8 + (I ? Between(-.12, .12) : 0),
                         Root.Y + (I ? Between(-.25, .2) : 0),
                         Root.Z + Side.Z * Way * Out + (D.Z / Length) * Out * .8 + (I ? Between(-.12, .12) : 0)};
        }
    }

public:
    void Clear() { Pool.fill(Bolt{}); }

    void Arc(double Now, Point3 From, Point3 To, double Width, double Life, Dye Color, bool Falls = false)
    {
        const double Length = Point3{To.X - From.X, To.Y - From.Y, To.Z - From.Z}.Size();
        if (Length <= 1e-8) return;
        auto* Best = &Pool[0];
        for (auto& B : Pool)
            if (B.Born + B.Life - Now < Best->Born + Best->Life - Now) Best = &B;
        Best->Born = Now;
        Best->Life = Life;
        Best->Width = Width;
        Best->From = From;
        Best->To = To;
        Best->Joints = Falls ? 12 : std::clamp(static_cast<int>(std::round(Length / .55)), 3, 12);
        Best->Shape = -1;
        Best->Color = Color;
        Best->Falls = Falls;
    }

    template<class Random>
    void Fall(double Now, Point3 At, double Width, Random& Sample)
    {
        Arc(Now, {At.X - 4 + Sample() * 8, 11, At.Z - (6 + Sample() * 3)}, At, Width, .42, Dye::Storm, true);
    }

    template<class Random, class Write>
    void Draw(double Now, Random& Sample, Write Out)
    {
        for (auto& B : Pool)
        {
            const double T = (Now - B.Born) / B.Life;
            if (T < 0 || T >= 1) continue;
            const int Shape = static_cast<int>(T * 3);
            if (B.Shape != Shape)
            {
                B.Shape = Shape;
                Bend(B, Sample);
            }
            const double Power = (1 - (T * 3 - Shape) * .55) * (1 - .65 * T);
            for (int I = 0; I < B.Joints; ++I)
                Out(Link{B.Path[I], B.Path[I + 1], B.Color, B.Width * (1 - .4 * T), Power});
            for (int I = 0; I < 3; ++I)
                Out(Link{B.Twig[I], B.Twig[I + 1], B.Color, B.Width * .66 * (1 - I / 3.5), Power * .7});
        }
    }
};
}
