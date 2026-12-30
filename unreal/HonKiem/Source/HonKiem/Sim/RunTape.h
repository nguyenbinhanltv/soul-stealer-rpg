#pragma once

#include "RunInput.h"
#include <span>
#include <vector>

namespace hk
{
struct TapeOptions
{
    int Biome = 0;
    bool AutoSlash = true;
    int Arms = 0;
    // His place in CALLING_ORDER. So far there is only the swordsman.
    int Calling = 0;
    bool Valid() const { return Biome >= 0 && Biome < 4 && Arms >= 0 && Arms < 5 && Calling == 0; }

    // A tape that names the calling begins with it, this much above its place. An older one begins with the season and is the swordsman's.
    static constexpr int Called = 128;
};

enum class TapeResult { Step, End, Invalid, TooLong };

// Non-owning reader. A copy is a bookmark, including any partially consumed run.
class TapeReader
{
    std::span<const std::uint8_t> Bytes;
    std::uint32_t Budget;
    std::uint32_t Left = 0;
    Input Held;
    TapeOptions Options;
    TapeResult Status = TapeResult::Invalid;

    bool Number(std::uint32_t& Result)
    {
        Result = 0;
        for (int Shift = 0; Shift < 28 && !Bytes.empty(); Shift += 7)
        {
            const auto Byte = Bytes.front();
            Bytes = Bytes.subspan(1);
            Result |= (Byte & 127u) << Shift;
            if (Byte < 128) return true;
        }
        return false;
    }

public:
    TapeReader(std::span<const std::uint8_t> Data, std::uint32_t MostTicks)
        : Bytes(Data), Budget(MostTicks)
    {
        int Calling = 0;
        if (!Bytes.empty() && Bytes.front() >= TapeOptions::Called)
        {
            Calling = Bytes.front() - TapeOptions::Called;
            Bytes = Bytes.subspan(1);
        }
        if (Bytes.size() < 3 || Bytes[1] > 1) return;
        Options = {Bytes[0], Bytes[1] == 1, Bytes[2], Calling};
        if (!Options.Valid()) return;
        Bytes = Bytes.subspan(3);
        Status = TapeResult::Step;
    }

    const TapeOptions* Start() const { return Status == TapeResult::Invalid ? nullptr : &Options; }

    // A locked diagnostic may also reject trailing zero-length records.
    bool Exhausted() const { return Bytes.empty() && Left == 0 && Status == TapeResult::Step; }

    template<class SeasonChange>
    TapeResult Next(Input& Out, SeasonChange SetSeason)
    {
        if (Status != TapeResult::Step) return Status;
        while (Left == 0)
        {
            if (Bytes.empty()) return Status = TapeResult::End;
            std::uint32_t Head;
            if (!Number(Head)) return Status = TapeResult::Invalid;
            if (Head & 1)
            {
                if (Bytes.size() < 2 || Bytes[0] > 198 || Bytes[1] > 198) return Status = TapeResult::Invalid;
                Held.X = Bytes[0] - Input::Steps;
                Held.Z = Bytes[1] - Input::Steps;
                Bytes = Bytes.subspan(2);
            }
            int Season = -1;
            if (Head & 2)
            {
                if (Bytes.empty() || Bytes.front() >= 4) return Status = TapeResult::Invalid;
                Season = Bytes.front();
                Bytes = Bytes.subspan(1);
            }
            Held.Keys = static_cast<std::uint16_t>((Head >> 2) & 0x7ffu);
            if (!Number(Left)) return Status = TapeResult::Invalid;
            if (Left > Budget) return Status = TapeResult::TooLong;
            if (Season >= 0) SetSeason(Season);
        }
        --Left;
        --Budget;
        Out = Held;
        return TapeResult::Step;
    }
};

class TapeWriter
{
    std::vector<std::uint8_t> Bytes;
    Input Held;
    int LastX = 0;
    int LastZ = 0;
    int Season = -1;
    std::uint32_t Count = 0;

    void Number(std::uint32_t Value)
    {
        for (; Value > 127; Value >>= 7)
            Bytes.push_back(static_cast<std::uint8_t>((Value & 127) | 128));
        Bytes.push_back(static_cast<std::uint8_t>(Value));
    }

    void Flush()
    {
        if (Count == 0) return;
        const bool Moved = LastX != Held.X || LastZ != Held.Z;
        Number((Held.Keys << 2) | (Season >= 0 ? 2 : 0) | (Moved ? 1 : 0));
        if (Moved)
        {
            Bytes.push_back(static_cast<std::uint8_t>(Held.X + Input::Steps));
            Bytes.push_back(static_cast<std::uint8_t>(Held.Z + Input::Steps));
        }
        if (Season >= 0) Bytes.push_back(static_cast<std::uint8_t>(Season));
        Number(Count);
        LastX = Held.X;
        LastZ = Held.Z;
        Season = -1;
        Count = 0;
    }

public:
    explicit TapeWriter(TapeOptions Options)
    {
        if (Options.Valid())
            Bytes = {static_cast<std::uint8_t>(TapeOptions::Called + Options.Calling), static_cast<std::uint8_t>(Options.Biome),
                     static_cast<std::uint8_t>(Options.AutoSlash), static_cast<std::uint8_t>(Options.Arms)};
    }

    bool Turn(int Biome)
    {
        if (Bytes.empty() || Biome < 0 || Biome >= 4) return false;
        Flush();
        Season = Biome;
        return true;
    }

    bool Record(Input Step)
    {
        if (Bytes.empty() || Step.X < -99 || Step.X > 99 || Step.Z < -99 || Step.Z > 99 ||
            Step.Keys > 0x7ff || (Step.Down(PreciseDash) && !Step.Down(Dash))) return false;
        if (Step != Held || Count == 0xfffffff) Flush();
        Held = Step;
        ++Count;
        return true;
    }

    const std::vector<std::uint8_t>& Finish()
    {
        Flush();
        return Bytes;
    }
};
}
