#include "PondDisplay.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondDisplay Stage;
    int Formation;
    double Dt, Facing, Camera, X, Z;
    std::cout << std::setprecision(17);
    while (std::cin >> Dt >> Facing >> Camera >> X >> Z >> Formation)
    {
        Stage.Advance(Dt, Facing, Camera, static_cast<hk::SwordFan::Layout>(Formation));
        for (int I = 0; I < 2; ++I)
        {
            bool Home;
            hk::Point3 At, Axis;
            if (!(std::cin >> Home >> At.X >> At.Y >> At.Z >> Axis.X >> Axis.Y >> Axis.Z)) return 1;
            const auto View = Stage.Show(I, Home, Dt, X, Z, At, Axis);
            hk::Point3 Eye, Edge;
            double Sway;
            if (!(std::cin >> Eye.X >> Eye.Y >> Eye.Z >> Edge.X >> Edge.Y >> Edge.Z >> Sway)) return 2;
            std::cout << Stage.Settle(View, Edge, Eye, Sway, Dt) << ' ' << Stage.Yaw << ' ' << Stage.Lean << ' ' << View.Scale << ' '
                      << View.Place.X << ' ' << View.Place.Y << ' ' << View.Place.Z << ' '
                      << View.Axis.X << ' ' << View.Axis.Y << ' ' << View.Axis.Z << '\n';
        }
    }
}
