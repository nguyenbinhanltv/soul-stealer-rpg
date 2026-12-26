#pragma once

#include <cmath>
#include <limits>

// Keep the evaluation order of src/game/exact.ts, including the fdlibm polynomials.
// Use strict FP and disable contraction for every translation unit using these routines.
namespace hk::exact
{
static_assert(std::numeric_limits<double>::is_iec559 && std::numeric_limits<double>::digits == 53);
inline constexpr double Pi = 3.141592653589793;
inline constexpr double Ln2High = 0.6931471803691238;
inline constexpr double Ln2Low = 1.9082149292705877e-10;

inline double Round(double X)
{
    // ECMAScript breaks ties towards positive infinity and retains negative zero.
    const double Whole = std::trunc(X);
    const double Tail = X - Whole;
    return Tail >= 0.5 ? Whole + 1 : Tail < -0.5 ? Whole - 1 : Whole;
}

inline double SmallSin(double X)
{
    const double Z = X * X;
    return X + X * Z * (-0.16666666666666632 + Z * (0.00833333333332249 +
        Z * (-0.0001984126982985795 + Z * (2.7557313707070068e-6 +
        Z * (-2.5050760253406863e-8 + Z * 1.58969099521155e-10)))));
}

inline double SmallCos(double X)
{
    const double Z = X * X;
    return 1 - Z / 2 + Z * Z * (0.0416666666666666 + Z * (-0.001388888888887411 +
        Z * (0.00002480158728947673 + Z * (-2.7557314351390663e-7 +
        Z * (2.087572321298175e-9 + Z * -1.1359647557788195e-11)))));
}

inline double Wave(double X, int Quarters)
{
    if (!std::isfinite(X)) return std::numeric_limits<double>::quiet_NaN();
    const double Turns = Round(X * 0.6366197723675814);
    const double Rest = X - Turns * 1.5707963267341256 - Turns * 6.077100506303966e-11
        - Turns * 2.0222662487959506e-21;
    const int Quarter = static_cast<int>(std::fmod(Turns + Quarters, 4.0)) & 3;
    const double Size = Quarter & 1 ? SmallCos(Rest) : SmallSin(Rest);
    return Quarter & 2 ? -Size : Size;
}

inline double Sin(double X) { return Wave(X, 0); }
inline double Cos(double X) { return Wave(X, 1); }

inline double SmallAtan(double X)
{
    double Base = 0, T = X;
    if (X >= 2.4375) { Base = Pi / 2; T = -1 / X; }
    else if (X >= 1.1875) { Base = 0.982793723247329; T = (X - 1.5) / (1 + 1.5 * X); }
    else if (X >= 0.6875) { Base = Pi / 4; T = (X - 1) / (X + 1); }
    else if (X >= 0.4375) { Base = 0.4636476090008061; T = (2 * X - 1) / (2 + X); }
    const double Z = T * T;
    const double W = Z * Z;
    const double Odd = Z * (0.3333333333333293 + W * (0.14285714272503466 +
        W * (0.09090887133436507 + W * (0.06661073137387531 +
        W * (0.049768779946159324 + W * 0.016285820115365782)))));
    const double Even = W * (-0.19999999999876483 + W * (-0.11111110405462356 +
        W * (-0.0769187620504483 + W * (-0.058335701337905735 + W * -0.036531572744216916))));
    return Base + (T - T * (Odd + Even));
}

inline double Atan2(double Y, double X)
{
    if (Y == 0) return X < 0 ? Pi : 0;
    if (X == 0) return Y > 0 ? Pi / 2 : -Pi / 2;
    const double Angle = SmallAtan(std::abs(Y / X));
    const double Upper = X > 0 ? Angle : Pi - Angle;
    return Y > 0 ? Upper : -Upper;
}

inline double Asin(double X) { return Atan2(X, std::sqrt((1 - X) * (1 + X))); }
inline double Acos(double X) { return Atan2(std::sqrt((1 - X) * (1 + X)), X); }

inline double WholePower(double Base, int Exponent)
{
    double Result = 1;
    double Square = Base;
    for (int Left = std::abs(Exponent); Left > 0; Left /= 2)
    {
        if (Left % 2 == 1) Result *= Square;
        Square *= Square;
    }
    return Exponent < 0 ? 1 / Result : Result;
}

inline double Exp(double X)
{
    if (!(X > -745)) return std::isnan(X) ? X : 0;
    if (X > 709.78) return std::numeric_limits<double>::infinity();
    const double Doublings = Round(X * 1.4426950408889634);
    const double High = X - Doublings * Ln2High;
    const double Low = Doublings * Ln2Low;
    const double Rest = High - Low;
    const double Z = Rest * Rest;
    const double C = Rest - Z * (0.16666666666666602 + Z * (-0.0027777777777015593 +
        Z * (0.00006613756321437934 + Z * (-0.0000016533902205465252 + Z * 4.1381367970572385e-8))));
    return (1 - (Low - (Rest * C) / (2 - C) - High)) * WholePower(2, static_cast<int>(Doublings));
}

inline double LogPositive(double X)
{
    if (!(X > 0) || !std::isfinite(X)) return std::numeric_limits<double>::quiet_NaN();
    int Doublings = 0;
    double F = X;
    for (; F > 1.4142135623730951; ++Doublings) F /= 2;
    for (; F < 0.7071067811865476; --Doublings) F *= 2;
    F -= 1;
    const double S = F / (2 + F);
    const double Z = S * S;
    const double R = Z * (0.6666666666666735 + Z * (0.3999999999940942 +
        Z * (0.2857142874366239 + Z * (0.22222198432149784 + Z * (0.1818357216161805 +
        Z * (0.15313837699209373 + Z * 0.14798198605116586))))));
    const double Half = F * F / 2;
    return Doublings * Ln2High - (Half - (S * (Half + R) + Doublings * Ln2Low) - F);
}

inline double Pow(double Base, double Exponent)
{
    if (Exponent == std::floor(Exponent) && std::abs(Exponent) <= 1024)
        return WholePower(Base, static_cast<int>(Exponent));
    if (Base == 0) return Exponent > 0 ? 0 : std::numeric_limits<double>::infinity();
    return Exp(Exponent * LogPositive(Base));
}
}
