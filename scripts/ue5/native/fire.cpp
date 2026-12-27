#include "PondFire.h"
#include "RunTape.h"
#include "SpringRun.h"
#include <fstream>
#include <iomanip>
#include <iostream>
#include <iterator>

int main()
{
    using namespace hk;
    std::ifstream File("docs/ue5/ordinary-12345.tape", std::ios::binary);
    std::vector<std::uint8_t> Data((std::istreambuf_iterator<char>(File)), {});
    TapeReader Tape(Data, 3600);
    if (!Tape.Start()) return 1;
    SpringRun Run(12345);
    std::cout << std::setprecision(17);
    for (int Tick = 1; Tick <= 3600; ++Tick)
    {
        Input Command;
        if (Tape.Next(Command, [](int) {}) != TapeResult::Step) return 2;
        Run.Step(Command);
        const auto& Shots = Run.Combat.Shots;
        for (const auto* Group : {&Shots.Out, &Shots.Returned})
            for (const auto& B : *Group)
            {
                const PondFire F(B, Group == &Shots.Returned, .73, .18);
                const auto P = F.Project(B.VX, -.8 * B.VZ, -.6 * B.VZ);
                std::cout << Tick << ' ' << F.X << ' ' << F.Height << ' ' << F.Z << ' ' << F.Radius
                          << ' ' << B.VX << " 0 " << B.VZ << ' ' << F.Seed << ' ' << F.Age << ' '
                          << F.Growth << ' ' << F.Side << ' ' << P.U << ' ' << P.V << ' ' << P.Tail << '\n';
            }
    }
    return Tape.Exhausted() ? 0 : 3;
}
