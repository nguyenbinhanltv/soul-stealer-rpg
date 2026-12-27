#pragma once

#include "CoreMinimal.h"
#include "InputCoreTypes.h"
#include "Sim/PondInput.h"

// Both the canvas and pointer routing use viewport pixels, with no independent
// DPI or safe-area scaling on the input path.
struct FPondTouch
{
    struct FCircle
    {
        hk::Key Button;
        FVector2D At;
        double Radius;
        bool Contains(FVector2D P) const { return FVector2D::DistSquared(P, At) <= Radius * Radius; }
    };
    bool Visible = PLATFORM_ANDROID || PLATFORM_IOS;
    bool Ready = false;
    double Unit = 1, Scale = 1, Middle = 0, Top = 0, Bottom = 0;
    double Left = 0, Right = 0, MenuTop = 0;
    TArray<FCircle> Buttons;
    TMap<FTouchId, hk::Key> Held;
    TOptional<FTouchId> Thumb;
    FVector2D Base = FVector2D::ZeroVector, Knob = FVector2D::ZeroVector;
    hk::Stick Axis;

    void Arrange(double Width, double Height, double L, double T, double R, double B)
    {
        const double W = Width - L - R, H = Height - T - B;
        Ready = W > 0 && H > 0;
        if (!Ready) return;
        Scale = FMath::Min(W / 720, H / 405);
        Unit = FMath::Min(W / 1100, H / 720);
        Left = FMath::Max(L, 32 * Unit);
        Right = Width - FMath::Max(R, 32 * Unit);
        Top = FMath::Max(T, 32 * Unit);
        Bottom = Height - FMath::Max(B, 32 * Unit);
        Middle = (Left + Right) * 0.5;
        MenuTop = Top + (Bottom - Top) * 0.24;
        Buttons.Reset(4);
        for (int32 I = 0; I < 4; ++I)
        {
            constexpr hk::Key Actions[] = {hk::Slash, hk::CycleTarget, hk::Dash, hk::Volley};
            const double X = Right - (38 + (I % 2) * 86) * Scale;
            const double Y = Bottom - (38 + (1 - I / 2) * 86) * Scale;
            Buttons.Add({Actions[I], {X, Y}, 38 * Scale});
        }
    }

    bool Box(FVector2D P, double X, double Y, double W, double H) const
    {
        return Ready && FMath::Abs(P.X - X) <= W * Unit && FMath::Abs(P.Y - Y) <= H * Unit;
    }

    double MenuX(bool Intro) const
    {
        return Intro ? Left + FMath::Max(232 * Unit, (Right - Left) * 0.20) : Middle;
    }

    bool MainButton(FVector2D P, bool Playing, bool Intro) const
    {
        return Box(P, MenuX(Intro), MenuTop + (Playing ? 336 : 246) * Unit, 152, 43);
    }

    void Clear()
    {
        Held.Reset();
        Thumb.Reset();
        Knob = FVector2D::ZeroVector;
        Axis = {};
    }

    // src/ui/touch/stick.ts. When the finger crosses the rim the base follows.
    void Move(FVector2D P)
    {
        const double Reach = 52 * Scale;
        const FVector2D Delta = P - Base;
        const double Length = Delta.Size();
        Knob = Delta * (Length > Reach ? Reach / Length : 1);
        Base = P - Knob;
        const double Magnitude = Knob.Size() / Reach;
        const double Part = Magnitude <= 0.14 ? 0 : (Magnitude - 0.14) / 0.86 / (Magnitude * Reach);
        Axis = {Knob.X * Part, Knob.Y * Part};
    }
};
