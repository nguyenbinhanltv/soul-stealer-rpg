#pragma once

namespace hk
{
// enemyView.ts uses the same impact pulse for the face and the rim.
// A picture changes the displayed share only, never the impact timer.
struct PondFlinch
{
    double Since = 0.3, Freshness = 0, Previous = 0;

    void Update(double Flash, double Seconds)
    {
        Since += Seconds;
        if (Flash > Previous)
        {
            Freshness = Since < 0.3 ? 0.4 : 1.0;
            Since = 0;
        }
        Previous = Flash;
    }

    double Strength(bool Picture) const
    {
        return Previous * Previous * Freshness * (Picture ? 0.2 : 1.0);
    }
};
}
