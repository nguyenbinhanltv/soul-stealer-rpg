#pragma once

#include "BladeCoils.h"
#include "PondDisplay.h"
#include <array>
#include <cstdint>
#include <span>
#include <vector>

namespace hk
{
// Source coordinates and seconds from the myriad cue. Only the lights use this
// random stream. The target selection and the damage clock remain in SpringMyriad.
struct MyriadRain
{
    static constexpr int Beats = 8, PerBeat = 27, Count = PerBeat * Beats;
    static constexpr double Starts = 1.15, Flight = .22, Turn = .26, Gather = 2.75, Falls = 3.45;
    static constexpr double Tip = 1.46, End = Falls + 1.15 + .6;
    struct Target { int Id; double X, Z, Radius; };
    struct Sword
    {
        int Beat = 0, Ring = 0;
        double Angle = 0, Size = 1, Born = 0, Leaves = 0, Returns = 0;
        Point3 Spot, Start, Bend;
        bool Aimed = false, Struck = false;
    };
    struct Light
    {
        Point3 Grip, Along, Side;
        double Size, Power, Cover, Gone;
        bool Impact;
    };
    struct Great
    {
        Point3 Point;
        double Size = 0, Here = 0, Glow = 0, Flame = 0, Heat = 0, Whirl = 0;
    };
    std::array<Sword, Count> Swords{};
    Point3 Heart, Place;
    std::uint32_t State = 0;

    double Draw()
    {
        State = 1664525u * State + 1013904223u;
        return double(State) / 4294967296.;
    }

    static double Mix(double A, double B, double T) { return A + (B - A) * T; }
    static double Clamp(double A) { return std::clamp(A, 0., 1.); }
    static Point3 Diff(Point3 A, Point3 B) { return BladeCoils::Add(A, B, -1); }
    static Point3 Blend(Point3 A, Point3 B, double T) { return BladeCoils::Add(A, Diff(B, A), T); }
    static Point3 Unit(Point3 P) { return PondDisplay::Unit(P); }

    void Begin(Point3 Origin, std::uint32_t Seed)
    {
        Heart = Place = Origin;
        State = Seed;
        for (int I = 0; I < Count; ++I)
        {
            auto& S = Swords[I];
            S = {};
            const int K = I / Beats;
            S.Beat = I % Beats;
            S.Ring = K % 3;
            const double N = K / 3 + S.Beat * 3. / Count;
            S.Angle = N * (2 * std::numbers::pi) * .618034 * 3 + Draw() * .12;
            S.Size = Mix(.85, 1.15, Draw());
            S.Born = .1 + .55 * Draw();
            S.Leaves = Starts + S.Beat * .2 - Flight + .12 * K * Beats / Count;
            S.Returns = Gather + .17 * BladeCoils::Hash(I * 1.7);
        }
    }

    Point3 Hang(const Sword& S, double T) const
    {
        constexpr double Radius[] = {2.6, 4.3, 6}, Height[] = {5.1, 4.2, 3.2}, Spin[] = {.95, -.7, .5};
        const double Angle = S.Angle + Spin[S.Ring] * T;
        return {Heart.X + std::sin(Angle) * Radius[S.Ring],
                Height[S.Ring] + .12 * std::sin(T * 2.6 + S.Angle * 3),
                Heart.Z + std::cos(Angle) * Radius[S.Ring]};
    }

    void Aim(int Beat, std::span<const Target> Enemies)
    {
        std::vector<const Target*> Prey;
        for (const auto& F : Enemies)
            if ((F.Id + Beat) % 2 == 0 && std::hypot(F.X - Heart.X, F.Z - Heart.Z) - F.Radius < 15)
                Prey.push_back(&F);
        auto Nth = static_cast<std::size_t>(Draw() * double(Prey.size()));
        int K = 0;
        for (int I = Beat; I < Count; I += Beats)
        {
            auto& S = Swords[I];
            const double Angle = Draw() * (2 * std::numbers::pi);
            const auto* Goal = !Prey.empty() && K++ % 4 ? Prey[Nth++ % Prey.size()] : nullptr;
            const double Far = Goal ? Goal->Radius * .6 + 1.1 * std::sqrt(Draw()) : Mix(2.5, 11, Draw());
            S.Spot = {(Goal ? Goal->X : Heart.X) + std::sin(Angle) * Far, 0,
                      (Goal ? Goal->Z : Heart.Z) + std::cos(Angle) * Far};
            S.Aimed = true;
            S.Start = Hang(S, S.Leaves);
            S.Start.Y += .3;
            S.Bend = Blend(S.Start, S.Spot, .72);
            S.Bend.Y = S.Start.Y + .9;
        }
    }

    Point3 Stream(const Sword& S, double Way) const
    {
        const auto D = Diff(S.Spot, Place);
        const double Run = Way * Way * (3 - 2 * Way), R = std::hypot(D.X, D.Z) * std::pow(1 - Run, 1.3);
        const double A = std::atan2(D.X, D.Z) + 2.6 * Run * (S.Beat % 2 ? 1 : -1);
        return {Place.X + std::sin(A) * R, Mix(.4, 5.4 + S.Size * 2, std::pow(Run, .8)), Place.Z + std::cos(A) * R};
    }

    template<class Emit>
    void Frame(double T, Point3 Eye, std::span<const Target> Foes, Emit Show)
    {
        if (T < 0 || T >= Gather + .17 + .42) return;
        for (int Beat = 0; Beat < Beats; ++Beat)
            if (!Swords[Beat].Aimed && T >= Starts + Beat * .2 - Flight - Turn && T < Gather)
                Aim(Beat, Foes);
        for (auto& S : Swords)
        {
            if (T < S.Born) continue;
            double Power = .8, Gone = 0;
            Point3 Grip, Along{0, 1, 0};
            bool Impact = false;
            if (T < S.Leaves)
            {
                Grip = Hang(S, T);
                const double Up = (T - S.Born) / .62;
                if (Up < 1)
                {
                    Grip.Y = Mix(-1.9, Grip.Y, 1 - std::pow(1 - Clamp(Up), 2.4));
                    Power = Mix(1.7, .8, Clamp(Up));
                    Gone = .55 * (1 - BladeCoils::Smooth(0, .6, Up));
                }
                if (S.Aimed)
                {
                    const double F = BladeCoils::Smooth(S.Leaves - Turn, S.Leaves, T);
                    const auto To = Unit(Diff(S.Bend, S.Start));
                    Along = Blend(Along, To, F);
                    if (Along.Size() * Along.Size() < .05) Along = {To.X != 0 ? To.X : 1, 0, To.Z};
                    Along = Unit(Along);
                    Grip = BladeCoils::Add(Grip, Along, -Tip * .5 * S.Size * F);
                    Grip = BladeCoils::Add(Grip, To, -.5 * std::sin(std::numbers::pi * F));
                    Grip.Y += Tip * .5 * S.Size * F * (1 - F);
                    Power = Mix(Power, 1.4, F);
                }
            }
            else if (T < S.Returns)
            {
                const double Flown = (T - S.Leaves) / Flight;
                if (Flown < 1)
                {
                    const double Run = Flown * (.55 + .45 * Flown);
                    const auto Next = Blend(Blend(S.Start, S.Bend, Run), Blend(S.Bend, S.Spot, Run), Run);
                    Along = Unit(Blend(Diff(S.Bend, S.Start), Diff(S.Spot, S.Bend), Run));
                    Grip = BladeCoils::Add(Next, Along, -Tip * S.Size * Mix(.5, 1, Run));
                    Power = 1.7;
                }
                else
                {
                    Along = Unit(Diff(S.Spot, S.Bend));
                    Grip = BladeCoils::Add(S.Spot, Along, .3 - Tip * S.Size);
                    Impact = !S.Struck;
                    S.Struck = true;
                    const double Age = T - S.Leaves - Flight;
                    Along.X += .09 * std::exp(-Age * 9) * std::sin(Age * 70);
                    Along = Unit(Along);
                    Power = .62 + 1.1 * std::exp(-Age * 8);
                }
            }
            else
            {
                const double Way = (T - S.Returns) / .42;
                if (Way >= 1) continue;
                Grip = Stream(S, Way);
                Along = Unit(Diff(Stream(S, std::min(1., Way + .03)), Grip));
                Power = Mix(.9, 1.1, Way);
                Gone = BladeCoils::Smooth(.72, 1, Way);
            }
            const auto Side = Unit(BladeCoils::Cross(Along, Diff(Eye, Grip)));
            Show(Light{Grip, Along, Side, S.Size, Power, .3 * std::min(1., Power), Gone, Impact}, S.Spot);
        }
    }

    Great Raise(double T) const
    {
        constexpr double FormingAt = Falls - .15 - .42 - .06;
        if (T < FormingAt || T > End) return {};
        const double Born = Clamp((T - FormingAt) / .42), Drop = Clamp((T - Falls + .15) / .15);
        const double Left = Clamp((T - Falls - 1.15) / .6), After = std::max(0., T - Falls);
        const double Height = T < Falls ? Mix(2.7 + .9 * BladeCoils::Smooth(.4, 1, Born), -1.05, Drop * Drop)
                                        : -1.05 + .05 * std::exp(-After * 7) * std::sin(After * 60);
        return {{Place.X, Height, Place.Z},
                4.5 * (.72 + .28 * (1 - (1 - Born) * (1 - Born))),
                std::min(std::pow(Born, .7), 1 - Left),
                1.8 + 1.6 * std::exp(-After * 3.4) * (T < Falls ? .5 : 1.),
                T < Falls ? .25 + .4 * Drop : .5 * std::exp(-After * 3),
                1.6 * (1 - BladeCoils::Smooth(.3, .75, Born)) + .3 * (T < Falls ? 0 : std::exp(-After * 9)),
                1 - BladeCoils::Smooth(0, .7, After)};
    }
};
}
