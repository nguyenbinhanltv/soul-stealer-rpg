#pragma once

#include <algorithm>
#include <cmath>

namespace hk
{
// src/render/vfx/lockon.ts. Use the displayed target in arena metres and the
// interpolated VFX clock. A hit stop must freeze the turn and the ring's travel.
struct PondReticle
{
    int Target = 0;
    double X = 0, Z = 0, Radius = 1, Turn = 0;
    double Presence = 0, Arriving = 0, Tight = 0, Flash = 0;

    void Advance(double Dt, int Id, double Ex, double Ez, double Size, bool Launch, bool Flying)
    {
        if (Launch) Flash = 1;
        if (Id)
        {
            const double Want = Size * 1.3 + 0.32;
            if (Id != Target)
            {
                Arriving = 1;
                if (!Target || Presence < 0.05)
                {
                    X = Ex;
                    Z = Ez;
                    Radius = Want;
                }
            }
            const double Follow = Arriving > 0.02 ? 1 - std::exp(-16 * Dt) : 1;
            X += (Ex - X) * Follow;
            Z += (Ez - Z) * Follow;
            Radius += (Want - Radius) * (1 - std::exp(-14 * Dt));
        }
        Target = Id;
        Presence = std::clamp(Presence + (Id ? Dt / 0.12 : -Dt / 0.18), 0.0, 1.0);
        Arriving *= std::exp(-9 * Dt);
        const bool Launched = Flying || Flash > 0.4;
        Tight += ((Launched ? 1 : 0) - Tight) * (1 - std::exp(-(Launched ? 22 : 5) * Dt));
        Flash *= std::exp(-7 * Dt);
        Turn += Dt * (0.7 + 1.7 * Tight);
    }

    double Extent() const { return Radius * (1 + 0.55 * Arriving - 0.17 * Tight); }
    double Opacity() const { return Presence * (1 - 0.35 * Arriving); }
};
}
