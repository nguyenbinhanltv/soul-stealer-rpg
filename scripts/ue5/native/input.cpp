#include "PondInput.h"
#include <iostream>
#include <string>

int main()
{
    hk::PondInput Keys;
    std::string Op;
    int Flags;
    double Ms, X, Z;
    while (std::cin >> Op >> Ms >> X >> Z >> Flags)
    {
        if (Op == "mode") Keys.SetPrecise(Flags != 0);
        else if (Op == "clear") Keys.Release();
        else if (Op == "press") Keys.Press(static_cast<hk::Key>(Flags), {X, Z}, Ms);
        else if (Op == "sample" || Op == "pad")
        {
            const auto Axis = Op == "pad" ? hk::Stick::Pad(X, Z) : hk::Stick{X, Z};
            const auto Result = Keys.Sample(Axis, static_cast<std::uint16_t>(Flags), Ms);
            std::cout << Result.X << ' ' << Result.Z << ' ' << Result.Keys << '\n';
        }
        else return 1;
    }
    return std::cin.eof() ? 0 : 2;
}
