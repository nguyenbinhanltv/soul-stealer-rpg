#include "PondDisplay.h"
#include <iomanip>
#include <iostream>

int main()
{
    hk::PondDisplay Stage;
    int Formation;
    double Thin[2]{};
    double Dt, Facing, Camera, X, Z;
    std::cout << std::setprecision(17);
    while (std::cin >> Dt >> Facing >> Camera >> X >> Z >> Formation)
    {
        hk::PondDisplay::CameraAxes Axes;
        hk::Point3 Feet;
        double Height, Radius;
        const auto Read = [](hk::Point3& P) { return bool(std::cin >> P.X >> P.Y >> P.Z); };
        if (!Read(Axes.Right) || !Read(Axes.Up) || !Read(Axes.Ahead) ||
            !Read(Feet) || !(std::cin >> Height >> Radius)) return 3;
        Stage.Advance(Dt, Facing, Camera, static_cast<hk::SwordFan::Layout>(Formation));
        for (int I = 0; I < 2; ++I)
        {
            bool Home, Aim;
            hk::Point3 At, Axis;
            if (!(std::cin >> Home >> Aim >> At.X >> At.Y >> At.Z >> Axis.X >> Axis.Y >> Axis.Z)) return 1;
            const auto View = Stage.Show(I, Home, Dt, X, Z, At, Axis);
            const bool Hides = (Home || Aim) && Axes.Covers(View, Feet, Height, Radius);
            Thin[I] = Stage.Thin(Thin[I], Hides, Home || Aim, Dt);
            hk::Point3 Eye, Edge;
            double Sway;
            if (!(std::cin >> Eye.X >> Eye.Y >> Eye.Z >> Edge.X >> Edge.Y >> Edge.Z >> Sway)) return 2;
            std::cout << Stage.Settle(View, Edge, Eye, Sway, Dt) << ' ' << Stage.Yaw << ' ' << Stage.Lean << ' ' << View.Scale << ' '
                      << View.Place.X << ' ' << View.Place.Y << ' ' << View.Place.Z << ' '
                      << View.Axis.X << ' ' << View.Axis.Y << ' ' << View.Axis.Z << ' ' << Thin[I] << '\n';
        }
    }
}
