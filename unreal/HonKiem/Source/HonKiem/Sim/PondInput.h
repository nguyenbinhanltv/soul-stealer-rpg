#pragma once

#include "RunInput.h"
#include <array>

namespace hk
{
// Screen right and toward the viewer. Keyboard and touch share these axes.
struct Stick
{
    double X = 0, Z = 0;

    static Stick Pad(double X, double Z)
    {
        const double Length = std::hypot(X, Z);
        if (Length <= 0.2) return {};
        const double Share = std::min(1.0, (Length - 0.2) / (0.94 - 0.2)) / Length;
        return {X * Share, Z * Share};
    }

    Stick Direction() const
    {
        const double Length = std::hypot(X, Z);
        return Length > 1 ? Stick{X / Length, Z / Length} : *this;
    }
};

// Device events may arrive during a freeze or between simulation steps.
// Use monotonic wall milliseconds. Sampling is tied to steps, never to rendering.
class PondInput
{
    struct Edge
    {
        Key Button = Slash;
        Stick AtPress;
        double Ms = 0;
    };
    static constexpr int Capacity = 16;
    std::array<Edge, Capacity> Queue{};
    int Head = 0, Size = 0;
    std::uint16_t Pressed = 0;
    bool LastSlash = false, Precise = false;

    void Drop()
    {
        Head = (Head + 1) % Capacity;
        --Size;
    }

public:
    void Release()
    {
        Head = Size = Pressed = 0;
        LastSlash = false;
    }

    void SetPrecise(bool Value)
    {
        if (Value != Precise) Release();
        Precise = Value;
    }

    void Press(Key Button, Stick Axis, double NowMs)
    {
        if (Button == DashHeld || Button == VolleyHeld || Button == PreciseDash) return;
        if (!Precise)
        {
            Pressed |= Button;
            return;
        }
        if (Size == Capacity) Drop();
        Queue[(Head + Size) % Capacity] = {Button, Axis.Direction(), NowMs};
        ++Size;
    }

    // Held contains logical slash, dash and volley, after combining all devices.
    Input Sample(Stick Axis, std::uint16_t Held, double NowMs)
    {
        Stick Move = Axis.Direction();
        std::uint16_t Buttons = Pressed;
        Pressed = 0;
        bool Gap = false;
        if (Precise)
        {
            while (Size && NowMs - Queue[Head].Ms > 200) Drop();
            Gap = Size && Queue[Head].Button == Slash && LastSlash;
            LastSlash = false;
            if (!Gap && Size)
            {
                const auto& Next = Queue[Head];
                Buttons |= Next.Button;
                LastSlash = Next.Button == Slash;
                if (Next.Button == Dash)
                {
                    Move = Next.AtPress;
                    Buttons |= PreciseDash;
                }
                Drop();
            }
        }
        if (!Gap && (Held & Slash)) Buttons |= Slash;
        if (Held & Dash) Buttons |= DashHeld;
        if (Held & Volley) Buttons |= VolleyHeld;
        return Input::Live(Move.X, Move.Z, Buttons);
    }
};
}
