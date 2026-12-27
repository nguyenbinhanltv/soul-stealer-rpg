#include "SpringReplay.h"
#include <fstream>
#include <iomanip>
#include <iostream>
#include <vector>

using namespace hk;

struct Stop
{
    double Seconds;
    int Weight;
};

struct Signals
{
    double Still;
    double Slow;
    std::vector<Stop> Stops;
};

static bool Boundaries()
{
    CombatClock Calm;
    Calm.ImpactScale = 0;
    Calm.SlowFinish = false;
    Calm.Freeze(0.25, 2);
    Calm.Crawl(1.1);
    if (Calm.Rest || Calm.Hitstop || Calm.SlowLeft) return false;
    Calm.ImpactScale = 0.4;
    Calm.Freeze(0.25, 2);
    if (Calm.Hitstop != 0.1) return false;
    FoeClock Foes;
    CombatClock Clock;
    const auto Step = [&] { Foes.Advance(); return true; };
    const Frame Hitch = Clock.Advance(0.15, Foes, Step);
    if (Hitch.Steps != 5 || Hitch.Alpha || Hitch.Dt != 0.1 || Hitch.CueDelay(4) != 0.032) return false;
    Clock.Freeze(0.04, 1);
    Clock.Freeze(0.12, 1);
    if (Clock.Hitstop != 0.04) return false;
    Clock.Freeze(0.12, 2, 0.5);
    if (Clock.Advance(0.1, Foes, Step).Steps != 0 || Clock.Hitstop != 0) return false;
    if (Clock.Advance(TickSeconds / 2, Foes, Step).Alpha != 0.5) return false;
    if (Clock.Advance(0.1, Foes, Step, true).Alpha != 0.5) return false;
    if (Clock.Advance(0.1, Foes, Step, false, true).Alpha != 0) return false;
    if (Clock.Advance(0.1, Foes, [] { return false; }).Steps != 1) return false;
    if (Foes.Advance(true) || !Foes.Advance(false, true) || Foes.Span != 4) return false;
    return true;
}

static int Replay(const char* File)
{
    std::ifstream Stream(File, std::ios::binary);
    std::vector<std::uint8_t> Bytes(std::istreambuf_iterator<char>(Stream), {});
    SpringReplay Test(Bytes);
    std::cout << std::setprecision(17);
    const auto& Combat = Test.Run.Combat;
    double Dt;
    while (Test.Valid && !Test.Done() && std::cin >> Dt)
    {
        const int Before = Combat.Tick;
        const auto Frame = Test.Advance(Dt);
        std::cout << Frame.Dt << ' ' << Before << ' ' << Combat.Tick << ' ' << Test.Clock.Hitstop << ' '
                  << Frame.Alpha << ' ' << Frame.FoeAlpha << '\n';
    }
    return Test.Done() && Combat.Random.Draws == 1405 && Combat.Random.State == 664569306 &&
        Combat.Kills == 77 && Combat.Points == 885 && Combat.Health == 130 ? 0 : 6;
}

int main(int Argc, char** Argv)
{
    if (Argc == 2) return Replay(Argv[1]);
    if (!Boundaries()) return 1;
    int Length;
    if (!(std::cin >> Length) || Length <= 0 || Length > 3600) return 2;
    std::vector<Signals> Trace(Length);
    for (auto& Tick : Trace)
    {
        int Size;
        if (!(std::cin >> Tick.Still >> Tick.Slow >> Size) || Size < 0 || Size > 100) return 3;
        Tick.Stops.resize(Size);
        for (auto& StopRequest : Tick.Stops)
            if (!(std::cin >> StopRequest.Seconds >> StopRequest.Weight)) return 4;
    }

    CombatClock Clock;
    FoeClock Foes;
    std::cout << std::setprecision(17);
    int Tick = 0;
    double Delta;
    while (Tick < Length && std::cin >> Delta)
    {
        const int First = Tick;
        // As in the browser capture, never advance past the last tape tick.
        const auto Result = Clock.Advance(std::min(Delta, (Length - Tick) / 60.0), Foes, [&] {
            Foes.Advance();
            const auto& Event = Trace[Tick++];
            if (Event.Still > 0) Foes.Left = Event.Still;
            return Tick < Length;
        });
        for (int I = First; I < Tick; ++I)
        {
            Clock.Crawl(Trace[I].Slow);
            for (const auto& Request : Trace[I].Stops) Clock.Freeze(Request.Seconds, Request.Weight);
        }
        std::cout << Result.Dt << ' ' << First << ' ' << Tick << ' ' << Clock.Hitstop << ' '
                  << Result.Alpha << ' ' << Result.FoeAlpha << '\n';
    }
    return Tick == Length ? 0 : 5;
}
