#pragma once

#include "CombatClock.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <span>
#include <vector>

namespace hk
{
// Match telegraphs.ts, including its stable slots for an interrupted attack's last few frames.
class PondWarnings
{
public:
    struct Mark
    {
        int Id = 0, Owner = 0;
        double X = 0, Z = 0, Facing = 0, Radius = 0, Duration = 0, Age = 0;
        bool Circle = false;
    };
    struct Drawn
    {
        Mark Shape;
        double Time = 0, Fill = 0, Snap = 0, Presence = 0, Seed = 0;
        int Pattern = 0;
    };

private:
    struct Slot
    {
        Drawn View;
        double Ended = -1;
        bool Landed = false, Seen = false;
    };
    std::array<Slot, 28> Slots{};

public:
    void Clear() { Slots.fill(Slot{}); }

    template<class Paint>
    void Show(std::span<const Mark> List, double Now, double Blended, double Elapsed, bool Patterns,
              int Focus, double X, double Z, Paint Draw)
    {
        std::vector<Mark> Sorted;
        if (List.size() > Slots.size())
        {
            Sorted.assign(List.begin(), List.end());
            const auto Cost = [&](const Mark& M) {
                if (Focus && Focus == M.Owner) return -100.;
                return std::max(0., std::hypot(M.X - X, M.Z - Z) - M.Radius) + std::max(0., M.Duration - M.Age) * 4;
            };
            std::sort(Sorted.begin(), Sorted.end(), [&](const Mark& A, const Mark& B) {
                const double L = Cost(A), R = Cost(B);
                return L != R ? L < R : A.Id < B.Id;
            });
            List = std::span<const Mark>(Sorted).first(Slots.size());
        }
        for (auto& S : Slots) S.Seen = false;
        for (const auto& M : List)
        {
            Slot* Selected = nullptr;
            for (auto& S : Slots)
            {
                if (S.View.Shape.Id == M.Id) { Selected = &S; break; }
                if (!Selected && !S.View.Shape.Id) Selected = &S;
            }
            if (!Selected)
                for (auto& S : Slots)
                    if (!S.Seen && std::none_of(List.begin(), List.end(), [&](const Mark& A) {
                            return A.Id == S.View.Shape.Id;
                        })) { Selected = &S; break; }
            if (!Selected) continue;
            auto& S = *Selected;
            S.Seen = true;
            S.Ended = -1;
            auto& V = S.View;
            V.Shape = M;
            V.Time = std::max(0., M.Age - TickSeconds * (1 - Blended));
            V.Fill = std::clamp(V.Time / M.Duration, 0., 1.);
            V.Pattern = !Patterns ? 0 : M.Owner > 0 && Focus == M.Owner ? 3 : M.Circle ? 2 : 1;
            const double Seed = std::sin(M.Id * 127.1 + 11.7) * 43758.5453;
            V.Seed = Seed - std::floor(Seed);
        }
        for (auto& S : Slots)
        {
            auto& V = S.View;
            if (!V.Shape.Id) continue;
            V.Presence = std::min(1., V.Time / .14);
            V.Snap = 0;
            if (!S.Seen)
            {
                if (S.Ended < 0)
                {
                    S.Ended = Now;
                    S.Landed = V.Shape.Duration - V.Shape.Age <= Elapsed + TickSeconds * .5;
                }
                const double Since = Now - S.Ended;
                if (Since >= (S.Landed ? .17 : .16)) { S = {}; continue; }
                if (S.Landed)
                {
                    V.Fill = 1;
                    V.Snap = std::max(.001, Since / .17);
                }
                else V.Presence *= 1 - Since / .16;
            }
            Draw(V);
        }
    }
};
}
