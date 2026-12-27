#pragma once

#include "PondShot.h"
#include <numbers>

namespace hk
{
// A copy of the paused lens. The simulation, spring and camera kick stay
// untouched when the player reframes a picture and steps back into the menu.
struct PondRoam
{
    PondShot At, To;

    explicit PondRoam(const PondShot& Source) : At(Source), To(Source)
    {
        At.Aside = To.Aside = 0;
    }

    void Turn(double Yaw, double Pitch)
    {
        To.Yaw += Yaw;
        To.Pitch += Pitch;
    }

    void Approach(double Factor)
    {
        To.Range = std::clamp(To.Range * Factor, 1.5, 24.);
    }

    void Drift(double Right, double Up)
    {
        const double Size = 2 * To.Range * std::tan(To.Field * std::numbers::pi / 360);
        const double Steep = std::sin(std::max(0., To.Pitch));
        const double S = std::sin(To.Yaw), C = std::cos(To.Yaw);
        auto& P = To.Focus;
        P.X += (C * Right - S * Up * Steep) * Size;
        P.Z += (-S * Right - C * Up * Steep) * Size;
        P.Y = std::clamp(P.Y + Up * std::cos(To.Pitch) * Size, .15, 5.);
        const double Away = std::hypot(P.X, P.Z);
        if (Away > 12)
        {
            P.X *= 12 / Away;
            P.Z *= 12 / Away;
        }
    }

    void Update(double Dt)
    {
        const double Bottom = std::asin(std::clamp((.3 - To.Focus.Y) / To.Range, -1., 1.));
        To.Pitch = std::clamp(To.Pitch, Bottom, 1.5);
        const double Ease = 1 - std::exp(-12 * Dt);
        const auto Follow = [Ease](double& A, double B) { A += (B - A) * Ease; };
        Follow(At.Yaw, To.Yaw);
        Follow(At.Pitch, To.Pitch);
        Follow(At.Range, To.Range);
        Follow(At.Focus.X, To.Focus.X);
        Follow(At.Focus.Y, To.Focus.Y);
        Follow(At.Focus.Z, To.Focus.Z);
    }

    Point3 Eye() const
    {
        auto P = At.Eye();
        P.Y = std::max(.3, P.Y);
        return P;
    }
};
}
