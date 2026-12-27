#pragma once

#include "ArenaGeometry.h"
#include "RunRandom.h"
#include <vector>

namespace hk
{
// Intermission warnings run on the foe clock. A tracked circle can outlive
// a stray, so keep the order in which each warning was created.
struct SpringOrdeal
{
    enum class Stage { Clear, Gathers, Falls, Passes };
    struct Mark
    {
        int Id;
        double X, Z, Radius, Notice, Time;
        bool Follows;
    };
    struct Outcome { double Wounds; bool Touched, Caught; };
    int Caught = 0;
    bool Touched = false;
    Stage Phase = Stage::Clear;
    int Rank = 0, Owner = 0, Bolts = 0, Sent = 0, Wave = 0;
    double Time = 0, Left = 0, Wounds = 0;
    std::vector<Mark> Circles;
    std::vector<bool> Struck;

    void BeginStep()
    {
        for (auto& M : Circles) M.Time = std::min(M.Notice, M.Time + TickSeconds);
    }

    bool Threatens(const Body& Hero, double Within) const
    {
        for (const auto& M : Circles)
            if (M.Notice - M.Time < Within && Length(Hero.X - M.X, Hero.Z - M.Z) <= M.Radius + .15) return true;
        return false;
    }

    void Enter(Stage Next)
    {
        Phase = Next;
        Time = 0;
    }

    void Begin(int& Trial, int Number, int& LastId)
    {
        *this = {};
        Rank = Trial;
        Trial = 0;
        Wave = Number;
        Owner = ++LastId;
        Bolts = std::min(9, Rank + 2);
        Enter(Stage::Gathers);
    }

    void Paint(int& LastId, double X, double Z, double Radius, double Notice, bool Follows)
    {
        const double Fit = std::min(1.0, (PondRadius - 0.5) / std::max(1e-6, Length(X, Z)));
        Circles.push_back({++LastId, X * Fit, Z * Fit, Radius, Notice, 0, Follows});
    }

    void Send(const Body& P, RunRandom& Rng, int& LastId)
    {
        const double Degree = std::clamp((Rank - 1) / 6.0, 0.0, 1.0);
        const double Notice = 1.3 + (1.05 - 1.3) * Degree;
        const bool Great = ++Sent == Bolts;
        Paint(LastId, P.X, P.Z, Great ? 4.8 : 1.9, Great ? 1.9 : Notice, true);
        Left = Sent == Bolts - 1 ? Notice + 0.7 : 1.75 + (1.05 - 1.75) * Degree;
        if (Great) return;
        const int Count = static_cast<int>(exact::Round(3 * Degree));
        // Even a rank with zero strays consumes the starting angle.
        const double Start = Rng.Range(0, 2 * exact::Pi);
        for (int I = 0; I < Count; ++I)
        {
            const double Way = Start + (static_cast<double>(I) / Count) * (2 * exact::Pi) + Rng.Range(-0.4, 0.4);
            const double Away = Rng.Range(3.4, 6);
            Paint(LastId, P.X + exact::Sin(Way) * Away, P.Z + exact::Cos(Way) * Away, 1.9, Notice + 0.12, false);
        }
    }

    template<class Resolve, class Complete>
    void Advance(const Body& P, RunRandom& Rng, int& LastId, Resolve Hit, Complete Finish)
    {
        if (Phase == Stage::Clear) return;
        Time += TickSeconds;
        if (Phase == Stage::Gathers)
        {
            if (Time >= 2.4) Enter(Stage::Falls);
            return;
        }
        if (Phase == Stage::Passes)
        {
            if (Time >= 2.2) *this = {};
            return;
        }
        for (auto& M : Circles)
        {
            if (!M.Follows || M.Notice - M.Time <= 0.42) continue;
            const double DX = P.X - M.X, DZ = P.Z - M.Z;
            const double Part = std::min(1.0, 9 * TickSeconds / std::max(1e-6, Length(DX, DZ)));
            M.X += DX * Part;
            M.Z += DZ * Part;
        }
        std::erase_if(Circles, [&](const Mark& M) {
            if (M.Time < M.Notice - Epsilon) return false;
            const bool Great = M.Follows && static_cast<int>(Struck.size()) == Bolts - 1;
            const auto Result = Hit(M, (Great ? 16 : 9) * exact::Pow(1.14, Wave - 1), Great);
            Wounds += Result.Wounds;
            Touched |= Result.Touched;
            if (M.Follows)
            {
                Struck.push_back(Result.Touched);
                if (Result.Caught) ++Caught;
            }
            return true;
        });
        if (static_cast<int>(Struck.size()) == Bolts)
        {
            Circles.clear();
            Enter(Stage::Passes);
            Finish(Wounds);
            return;
        }
        Left -= TickSeconds;
        if (Left <= 0 && Sent < Bolts) Send(P, Rng, LastId);
    }
};
}
