#include "RunRandom.h"
#include "RunTape.h"
#include <fstream>
#include <iostream>
#include <iterator>

using namespace hk;
using Bytes = std::vector<std::uint8_t>;

static TapeResult Read(const Bytes& Data, std::uint32_t Budget = 3600)
{
    TapeReader Reader(Data, Budget);
    Input State;
    TapeResult Result;
    do Result = Reader.Next(State, [](int) {}); while (Result == TapeResult::Step);
    return Result;
}

static bool Boundaries()
{
    for (const Bytes& Data : std::vector<Bytes>{
        {}, {9, 0, 0}, {0, 2, 0}, {0, 0, 9}, {0, 0, 0, 1, 255, 255, 1},
        {0, 0, 0, 2, 4, 1}, {0, 0, 0, 255, 255, 255, 255}, {0, 0, 0, 0, 128},
        {128}, {128, 0, 0}, {128, 9, 0, 0}, {129, 0, 0, 0}, {255, 0, 0, 0}, {127, 0, 0, 0}})
        if (Read(Data) != TapeResult::Invalid) return false;
    if (Read({0, 1, 0, 0, 0, 0, 1}, 1) != TapeResult::End ||
        Read({128, 0, 1, 0, 0, 0, 0, 1}, 1) != TapeResult::End ||
        Read({0, 1, 0, 0, 2}, 1) != TapeResult::TooLong) return false;
    const auto Live = Input::Live(-1.1, 0.5, Slash | PreciseDash);
    if (Live.X != -99 || Live.Z != 49 || Live.Down(PreciseDash) || !Live.Down(Slash)) return false;
    TapeWriter Writer({0, false, 4});
    if (Writer.Record({0, 0, PreciseDash}) || Writer.Record({100, 0, 0}) || Writer.Turn(4)) return false;
    RunRandom Random(0);
    const double Empty[] = {0, 0};
    const double One[] = {0, 1, 0};
    if (Random.Weighted(Empty) != -1 || Random.Draws != 0 || Random.Weighted(One) != 1 || Random.Draws != 1) return false;
    return true;
}

int main(int Argc, char** Argv)
{
    if (Argc != 2 || !Boundaries()) return 1;
    std::ifstream File(Argv[1], std::ios::binary);
    const Bytes Data(std::istreambuf_iterator<char>{File}, {});
    std::uint32_t Seed, Ticks;
    int Season, Arms;
    bool Auto;
    if (!(std::cin >> Seed >> Ticks >> Season >> Auto >> Arms)) return 2;
    TapeReader Reader(Data, Ticks);
    const auto* Start = Reader.Start();
    if (!Start || Season != Start->Biome || Auto != Start->AutoSlash || Arms != Start->Arms) return 3;
    TapeWriter Writer(*Start);
    RunRandom Random(Seed);
    Input Step;
    for (std::uint32_t Tick = 1; Tick <= Ticks; ++Tick)
    {
        int X, Z, Keys, ExpectedSeason;
        std::uint32_t State, Draws;
        if (!(std::cin >> X >> Z >> Keys >> ExpectedSeason >> State >> Draws)) return 4;
        auto Bookmark = Reader;
        if (Reader.Next(Step, [&](int Next){ Season = Next; Writer.Turn(Next); }) != TapeResult::Step) return 5;
        Input Again;
        if (Bookmark.Next(Again, [](int) {}) != TapeResult::Step || Step != Again) return 6;
        if (Step.X != X || Step.Z != Z || Step.Keys != Keys || Season != ExpectedSeason ||
            Step.MoveX() != double(X) / 99 || Step.MoveZ() != double(Z) / 99 || !Writer.Record(Step))
        {
            std::cerr << "First input difference at tick " << Tick << '\n';
            return 7;
        }
        // The web run supplies the number of draws. This only tests the generator.
        while (Random.Draws < Draws)
        {
            std::uint32_t Value;
            if (!(std::cin >> Value) || Random.Next() != double(Value) / 4294967296.0) return 8;
        }
        if (Random.Draws != Draws || Random.State != State)
        {
            std::cerr << "First RNG difference at tick " << Tick << '\n';
            return 9;
        }
    }
    // What is written names the calling, whether the one that was read did or not.
    Bytes Expected = Data;
    if (Expected.front() < TapeOptions::Called) Expected.insert(Expected.begin(), TapeOptions::Called);
    if (Reader.Next(Step, [](int) {}) != TapeResult::End || Writer.Finish() != Expected) return 10;
    std::cout << Ticks << " ticks, " << Random.Draws << " draws, " << Data.size() << " bytes\n";
}
