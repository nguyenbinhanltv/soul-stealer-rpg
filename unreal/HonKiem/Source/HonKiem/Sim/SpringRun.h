#pragma once

#include "PondRound.h"
#include "SpringDirector.h"

namespace hk
{
// Local, unranked replay probe. Do not submit the result of a partial run.
struct SpringRun
{
    PondRound Combat;
    SpringDirector Director;
    double Timer = 1.8;
    bool Fighting = false;
    static constexpr int TitleCount = 5;

    explicit SpringRun(std::uint32_t Seed)
    {
        Combat.Reset(Seed, true, true, false);
        // createSim first creates the five swords on the title page.
        Combat.LastId += TitleCount;
        Combat.Pair->Reset(Combat.Hero, TitleCount + 1);
        Combat.Foes.reserve(24);
        Combat.Targets.reserve(24);
    }

    void Step(const Input& Command)
    {
        auto& C = Combat;
        C.Step(Command);
        if (C.Tick == 1) C.Events.insert(C.Events.begin(), PondEvent{PondCue::RunStart});
        const bool WasReady = C.WheelReady;
        C.WheelReady = C.Pair->Phase != PairPhase::Turning && C.Fervor >= (WasReady ? 0.3 : 0.5);
        if (C.WheelReady && !WasReady) C.Events.push_back({PondCue::WheelReady});
        if (!Fighting)
        {
            Timer = CountDown(Timer);
            if (Timer == 0)
            {
                Fighting = Director.Begin(1, C.Random);
                C.Events.push_back({PondCue::WaveStart, 0, 1});
            }
            return;
        }
        int Alive = 0;
        for (const auto& Foe : C.Foes) if (Foe.Alive()) ++Alive;
        Director.Advance(Alive, C.Hero.Pose, C.Random, [&](SpringDirector::Recruit, double X, double Z) {
            C.Foes.push_back(PondHusk::Spawn(++C.LastId, X, Z, C.Hero, C.Random));
            C.Events.push_back({PondCue::Spawn, C.LastId});
        });
    }
};
}
