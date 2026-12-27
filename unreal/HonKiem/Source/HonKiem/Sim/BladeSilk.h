#pragma once

#include "SwordFan.h"
#include <algorithm>
#include <array>
#include <cmath>

namespace hk
{
// Display-only copy of Silk in actors/silks.ts. Positions are in source metres.
struct BladeSilk
{
    std::array<Point3, 4> Points{}, Speed{};
    double Flow = 0;

    void Hang(double Length, Point3 From)
    {
        for (int I = 0; I < 4; ++I)
        {
            Points[I] = {From.X, From.Y - Length * I / 3, From.Z};
            Speed[I] = {};
        }
    }

    static Point3 Offset(Point3 At, Point3 By, double Scale = 1)
    {
        return {At.X + By.X * Scale, At.Y + By.Y * Scale, At.Z + By.Z * Scale};
    }

    void Update(double Length, double Dt, Point3 From, Point3 Air)
    {
        if (Dt <= 0) return;
        const Point3 Moved = Offset(From, Points[0], -1);
        if (Moved.Size() > 60 * std::max(Dt, 1./60))
            for (auto& P : Points) P = Offset(P, Moved);

        const int Steps = static_cast<int>(std::ceil(Dt / (1./90)));
        const double H = Dt / Steps;
        const Point3 Start = Points[0];
        const Point3 Shift = Offset(From, Start, -1);
        for (int Step = 1; Step <= Steps; ++Step)
        {
            Points[0] = {Start.X + Shift.X * Step / Steps, Start.Y + Shift.Y * Step / Steps, Start.Z + Shift.Z * Step / Steps};
            for (int I = 1; I <= 3; ++I)
            {
                Point3& P = Points[I];
                Point3& V = Speed[I];
                const Point3 Before = P;
                V.X += (Air.X - V.X) * 4.2 * H;
                V.Y += (Air.Y - V.Y) * 4.2 * H - 3.4 * H;
                V.Z += (Air.Z - V.Z) * 4.2 * H;
                const Point3 Link = Offset(Offset(P, V, H), Points[I - 1], -1);
                const double Size = Link.Size();
                P = Offset(Points[I - 1], Link, Length / 3 / (Size == 0 ? 1 : Size));
                V = Offset({}, Offset(P, Before, -1), 1 / H);
                const double Rate = V.Size();
                V = Offset({}, Offset({}, V, 1. / (Rate == 0 ? 1 : Rate)), std::min(Rate, 30.));
            }
        }
        Flow += (std::min(1., Speed[3].Size() / 7) - Flow) * (1 - std::exp(-5 * Dt));
    }
};
}
