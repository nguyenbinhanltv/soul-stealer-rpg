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
    std::uint32_t RunSeed;
    int Wave = 1;
    double Timer = 1.8;
    bool Fighting = false;
    static constexpr int TitleCount = 5;

    explicit SpringRun(std::uint32_t Seed) : RunSeed(Seed)
    {
        Combat.Reset(Seed, true, true, false);
        // createSim first creates the five swords on the title page.
        Combat.LastId += TitleCount;
        Combat.Call.Before = TitleCount;
        Combat.Pair->Reset(Combat.Hero, TitleCount + 1);
        Combat.Foes.reserve(24);
        Combat.Targets.reserve(24);
    }

    struct Practice
    {
        bool Safe = true;
        bool HoldDash = false;
        SwordFan::Layout Layout = SwordFan::Layout::Peacock;
        std::uint32_t Seed = 321;
    };

    // Like rehearse() in engine/practice.ts, enter the first wave immediately.
    // Never feed this path to an ordinary replay or a ranked result.
    bool Rehearse(Practice Setup)
    {
        if (Combat.Tick || Fighting || Wave != 1 || Setup.Seed != RunSeed || !RunSeed || RunSeed > 65535) return false;
        Timer = 0;
        Fighting = Director.Begin(Wave, Combat.Random);
        Combat.Grove.Plant(RunSeed, Wave, Combat.LastId);
        Combat.Safe = Setup.Safe;
        Combat.Hero.HoldDashDirection = Setup.HoldDash;
        Combat.Pair->Fan.Current = Setup.Layout;
        return Fighting;
    }

    void Step(const Input& Command)
    {
        auto& C = Combat;
        if (C.State != RoundState::Playing) return;
        C.Step(Command, Fighting, Wave);
        // play() enters beginVigil immediately on death. The wave clock and
        // end-of-tick progression no longer advance, even on the lethal tick.
        if (C.State == RoundState::Defeat)
        {
            C.Target.Id = 0;
            C.WheelReady = false;
            auto& Pair = *C.Pair;
            Pair.Ride.Id = 0;
            Pair.Ride.Lean = 0;
            Pair.Hub.Presence = 0;
            Pair.Phase = PairPhase::Ready;
            Pair.Cooldown = 0;
            for (auto& Blade : Pair.Blades)
            {
                Blade.PartnerId = Blade.MarkId = 0;
                Blade.Begin(BladePhase::Hold);
            }
            return;
        }
        if (C.Tick == 1)
        {
            if (Fighting) C.Events.insert(C.Events.begin(), PondEvent{PondCue::WaveStart, 0, double(Wave)});
            C.Events.insert(C.Events.begin(), PondEvent{PondCue::RunStart});
        }
        Waves();
        C.DrainFervor();
        const bool WasReady = C.WheelReady;
        C.WheelReady = C.Pair->Phase != PairPhase::Turning && C.Fervor >= (WasReady ? 0.3 : 0.5);
        if (C.WheelReady && !WasReady) C.Events.push_back({PondCue::WheelReady});
        C.GatherIntent();
    }

    void Waves()
    {
        auto& C = Combat;
        if (!Fighting)
        {
            if (C.Storm.Phase != SpringOrdeal::Stage::Clear) return;
            if (C.Gifts.Open)
            {
                const auto Gift = C.Gifts.Advance(C.Hero.Pose, Timer);
                if (Gift == SpringOffer::Bones)
                {
                    C.MaxHealth += 20;
                    C.Health += 20;
                    C.Events.push_back({PondCue::Heal, 0, 20});
                }
                if (Gift != SpringOffer::Count) C.Events.push_back({PondCue::Blessing});
                return;
            }
            Timer = CountDown(Timer);
            if (Timer == 0)
            {
                C.Grove.Plant(RunSeed, Wave, C.LastId);
                Fighting = Director.Begin(Wave, C.Random);
                C.Events.push_back({PondCue::WaveStart, 0, double(Wave)});
            }
            return;
        }
        int Alive = 0;
        for (const auto& Foe : C.Foes) if (Foe.Alive()) ++Alive;
        Director.Advance(Alive, C.Hero.Pose, C.Random, [&](SpringDirector::Recruit Who, double X, double Z) {
            const bool Wisp = Who.Type == SpringDirector::Kind::Wisp;
            C.Foes.push_back(PondHusk::Spawn(++C.LastId, X, Z, C.Hero, C.Random, Wisp));
            auto& Foe = C.Foes.back();
            Foe.MaxHealth = Foe.Life.HP = static_cast<int>(exact::Round((Wisp ? 50 : 66) * exact::Pow(1.2, Wave - 1)));
            Foe.Harm = (Wisp ? 9 : 10) * exact::Pow(1.14, Wave - 1);
            C.Events.push_back({PondCue::Spawn, C.LastId});
        });
        if (Director.Remaining != 0) return;
        C.Events.push_back({PondCue::WaveClear, 0, double(Wave)});
        C.AddPoints(25 * Wave);
        ++C.Tempered;
        C.MaxHealth += 3;
        C.Health += 3;
        ++Wave;
        Fighting = false;
        Timer = 3;
        if (C.Trial)
        {
            C.Storm.Begin(C.Trial, Wave, C.LastId);
            C.Events.push_back({PondCue::Ordeal});
        }
        else if (Wave == 2)
        {
            C.Gifts.First(C.Hero.Pose, C.Random);
            C.Events.push_back({PondCue::Offer});
        }
    }
};
}
