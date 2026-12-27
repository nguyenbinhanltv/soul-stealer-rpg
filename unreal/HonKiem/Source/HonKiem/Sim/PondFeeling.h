#pragma once

#include "PondRound.h"

namespace hk
{
// Derive pauses from ordinary combat events, without reading a web timing trace.
struct PondFeeling
{
    int Struck = 0;
    double Time = 0, Last = -1;
    std::vector<double> Falls;

    void Advance(CombatClock& Clock, std::span<const PondEvent> Events)
    {
        Time += TickSeconds;
        for (const auto& E : Events)
        {
            switch (E.Type)
            {
            case PondCue::Hit:
                Struck = E.Foe;
                if (E.Critical) Clock.Freeze(0.045, 0);
                break;
            case PondCue::Killed:
            {
                Last = Time;
                Falls.push_back(Time);
                std::erase_if(Falls, [&](double At) { return At < Time - 0.25; });
                const auto By = E.Source;
                if (Falls.size() >= 3)
                {
                    Falls.clear();
                    Clock.Freeze(0.095, 1);
                }
                else if (Struck == E.Foe && (By == HitSource::Katana || By == HitSource::Parry ||
                    By == HitSource::Hurl || By == HitSource::Deflect || By == HitSource::Crescent))
                    Clock.Freeze(0.03 + 0.022 * (E.Wisp ? 0.8 : 1.0), 1);
                break;
            }
            case PondCue::Counter: if (E.Climax) Clock.Freeze(0.06, 0); break;
            case PondCue::Collision: if (E.Contacts > 1) Clock.Freeze(0.04, 0); break;
            case PondCue::Toll: if (E.Full) Clock.Freeze(0.07, 0); break;
            case PondCue::GroundImpact: // immediately follows the crushing blade impact
            case PondCue::Crescent:
            case PondCue::WheelRelease: Clock.Freeze(0.05, 0); break;
            case PondCue::MyriadFall: Clock.Freeze(0.13, 2); break;
            case PondCue::Skyfall: Clock.Freeze(0.04, 0); break;
            case PondCue::BoltCaught: Clock.Freeze(E.Full ? .13 : .09, 2); break;
            case PondCue::Turned:
            case PondCue::RecallCleave: Clock.Freeze(0.06, 0); break;
            case PondCue::Parry:
            case PondCue::Still: Clock.Freeze(0.1, 2); break;
            case PondCue::PlayerHit: Clock.Freeze(0.07, 1); break;
            case PondCue::Died: Clock.Freeze(0.25, 2); Clock.Crawl(1.1); break;
            case PondCue::WaveClear: if (Time - Last < 0.1) Clock.Crawl(0.72); break;
            default: break;
            }
        }
    }
};
}
