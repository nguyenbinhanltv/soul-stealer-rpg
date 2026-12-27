#include "PondMenuPad.h"
#include <iomanip>
#include <iostream>

int main()
{
    using Pad = hk::PondMenuPad;
    Pad State;
    std::cout << std::setprecision(17);
    double Dt;
    int Buttons;
    while (std::cin >> Dt >> State.Move.X >> State.Move.Z >> State.Look.X >> State.Look.Z >> Buttons)
    {
        State.Left = (Buttons & (1 << 14)) != 0;
        State.Right = (Buttons & (1 << 15)) != 0;
        State.Up = (Buttons & (1 << 12)) != 0;
        State.Down = (Buttons & (1 << 13)) != 0;
        State.Further = (Buttons & (1 << 6)) != 0;
        State.Nearer = (Buttons & (1 << 7)) != 0;
        const auto Way = State.Walk(Dt);
        const auto M = State.Camera(Dt);
        std::cout << int(Way) << ' ' << M.Yaw << ' ' << M.Pitch << ' ' << M.Zoom << '\n';
    }
    State = {};
    if (State.Ready() || State.Camera(0.1).Zoom != 1 || State.Walk(0) != Pad::Step::Still) return 1;
    for (int I = 0; I < 4; ++I) State.Walk(0.1);
    for (int I = 0; I < 100; ++I)
    {
        State.Down = true;
        if (State.Walk(0) != Pad::Step::Down || State.Walk(0) != Pad::Step::Still) return 2;
        State.Down = false;
        if (State.Walk(0) != Pad::Step::Still) return 3;
    }
}
