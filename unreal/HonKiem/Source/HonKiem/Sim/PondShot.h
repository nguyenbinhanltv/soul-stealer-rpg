#pragma once

#include "SwordFan.h"
#include <algorithm>
#include <cmath>
#include <span>

namespace hk
{
// Desktop and touch framing from render/camera.ts. Field is vertical.
// Apply the horizontal shift in projection space to keep the horizon level.
enum class PondView { Title, Play, Rest, Dead, Season, Calling, Ordeal };

struct PondShot
{
    Point3 Focus{0, .9, 0}, Lean;
    double Field = 30, Range = 18.5, Pitch = .82, Yaw = 0, Aside = 0;
    bool Ready = false;

    void Update(PondView View, double Aspect, double Dt, double Clock, Point3 Root, Point3 Velocity,
                bool Ride, double Wheel, std::span<const Point3> Flowers = {}, Point3 Call = {})
    {
        const bool Title = View == PondView::Title;
        const bool Playing = !Title && View != PondView::Dead;
        const auto Damp = [this, Dt](double A, double B, double Rate) {
            return Ready ? A + (B - A) * (1 - std::exp(-Rate * Dt)) : B;
        };
        double Distance = 18.5, Elevation = .82, Turn = 0, Height = .9, Fov = 30;
        switch (View)
        {
        case PondView::Title:
            Distance = 8.2; Elevation = .075; Turn = .42 + std::sin(Clock * .11) * .35; Height = 1.62; Fov = 32; break;
        case PondView::Rest:
            Distance = 11.5; Elevation = .52; Height = 1.05; break;
        case PondView::Dead:
            Distance = 11; Elevation = .6; Turn = .25; Height = .5; break;
        case PondView::Season:
            Distance = 27; Elevation = .56; Height = 1.4; Fov = 33; break;
        case PondView::Calling:
            Distance = 26; Elevation = .55; Height = 3.5; Fov = 33; break;
        case PondView::Ordeal:
            Distance = 23; Elevation = .66; Height = 1.5; Fov = 32; break;
        default: break;
        }
        const double Fit = std::max(.46, Aspect);
        const double Narrow = std::clamp((1.45 - Fit) / (1.45 - .46), 0., 1.);
        if (Title) Fov += Narrow * 20;
        else if (Narrow > 0)
        {
            const double Width = Distance * std::tan(Fov * exact::Pi / 360) * 1.45 * (1 - Narrow * .15);
            Fov *= 1 + Narrow * .35;
            Distance = Width / (std::tan(Fov * exact::Pi / 360) * Fit);
        }
        if (Playing) Distance *= 1 + std::max({Ride ? .07 : 0., .12 * Wheel, Flowers.empty() ? 0. : .08});
        const double Ahead = Playing ? (Ride ? .2 : .16) : 0.;
        double LookX = Velocity.X * Ahead, LookZ = Velocity.Z * Ahead;
        const bool Calling = View == PondView::Calling;
        if (Calling)
        {
            LookX = (Call.X - Root.X) * .55;
            LookZ = (Call.Z - Root.Z) * .55;
        }
        for (const auto& Place : Flowers)
        {
            LookX += (Place.X - Root.X) / Flowers.size() * .5;
            LookZ += (Place.Z - Root.Z) / Flowers.size() * .5;
        }
        Lean.X = Damp(Lean.X, LookX, 3.2);
        Lean.Z = Damp(Lean.Z, LookZ, 3.2);
        const double Share = View == PondView::Season ? .8 - .4 * std::clamp(Aspect - .6, 0., 1.) : (Playing ? .94 : 1.);
        Focus.X = Damp(Focus.X, (Root.X + Lean.X) * Share, 7);
        Focus.Y = Damp(Focus.Y, Height, 3);
        Focus.Z = Damp(Focus.Z, (Root.Z + Lean.Z) * Share, 7);
        const double Rate = Calling ? 2.6 * 1.5 : 2.6;
        Range = Damp(Range, Distance, Rate);
        Pitch = Damp(Pitch, Elevation, Rate);
        Yaw = Damp(Yaw, Turn, 2.6);
        Field = Damp(Field, Fov, Rate);
        Aside = Damp(Aside, Title && Aspect > 1.2 ? .26 : 0., 2.6);
        Ready = true;
    }

    // Normalized device coordinates for GameApp.placeLabel. The same pose
    // and roll used to draw this frame, without a one-frame camera lag.
    Point3 Project(Point3 Point, Point3 At, Point3 Target, double Roll, double Aspect) const
    {
        const Point3 Back{At.X - Target.X, At.Y - Target.Y, At.Z - Target.Z};
        const double Flat = std::hypot(Back.X, Back.Z);
        const Point3 D{Point.X - At.X, Point.Y - At.Y, Point.Z - At.Z};
        const double Along = (D.X * Back.X + D.Z * Back.Z) / Flat;
        const double X = (D.X * Back.Z - D.Z * Back.X) / Flat;
        const double Y = (D.Y * Flat - Along * Back.Y) / Back.Size();
        const double Depth = -(Along * Flat + D.Y * Back.Y) / Back.Size();
        const double Scale = Depth * std::tan(Field * exact::Pi / 360);
        const double S = std::sin(Roll), C = std::cos(Roll);
        return {(X * C + Y * S) / (Aspect * Scale) + Aside, (Y * C - X * S) / Scale, Depth};
    }

    Point3 Eye() const
    {
        const double Flat = Range * std::cos(Pitch);
        return {Focus.X + std::sin(Yaw) * Flat, Focus.Y + std::sin(Pitch) * Range, Focus.Z + std::cos(Yaw) * Flat};
    }
};
}
