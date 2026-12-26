#pragma once

#include "RunTape.h"
#include "SpringRun.h"
#include "PondFeeling.h"

namespace hk
{
// Development diagnostic for the locked U01 ordinary tape. The reader borrows
// its bytes for the lifetime of this replay. No online score or save mutation.
struct SpringReplay
{
    static constexpr int Length = 3600;
    SpringRun Run{12345};
    TapeReader Reader;
    CombatClock Clock;
    PondFeeling Feeling;
    bool Valid;

    explicit SpringReplay(std::span<const std::uint8_t> Bytes) : Reader(Bytes, Length)
    {
        const auto* Options = Reader.Start();
        Valid = Options && Options->AutoSlash && !Options->Biome && !Options->Arms;
    }

    bool Done() const { return Valid && Run.Combat.Tick == Length; }

    Frame Advance(double Delta)
    {
        if (!Valid || Done() || !std::isfinite(Delta) || Delta < 0)
        {
            Valid = false;
            return {};
        }
        auto& C = Run.Combat;
        return Clock.Advance(std::min(Delta, (Length - C.Tick) / 60.0), C.FoeTime, [&] {
            Input Command;
            if (Reader.Next(Command, [&](int) { Valid = false; }) != TapeResult::Step || !Valid)
                return Valid = false;
            Run.Step(Command);
            Feeling.Advance(Clock, C.Events);
            if (C.State != RoundState::Playing) return Valid = false;
            if (C.Tick < Length) return true;
            Valid = Reader.Next(Command, [](int) {}) == TapeResult::End;
            return false;
        });
    }
};
}
