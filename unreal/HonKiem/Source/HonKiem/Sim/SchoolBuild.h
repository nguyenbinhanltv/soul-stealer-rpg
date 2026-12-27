#pragma once

#include <algorithm>
#include <array>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace hk::school
{
inline constexpr int MaxXp = 10'000'000;
inline constexpr bool Ranked = false;
inline constexpr std::array<std::string_view, 6> SkillNames{
    "pursuit", "flow", "anchor", "bulwark", "focus", "riposte"
};

struct Build
{
    std::vector<std::string> Skills;
    std::string Augment = "plain";
    std::string Weapon = "reed";
    std::string Charm = "cord";

    bool Has(std::string_view Id) const
    {
        return std::find(Skills.begin(), Skills.end(), Id) != Skills.end();
    }
    bool operator==(const Build&) const = default;
};

struct Stats
{
    double Power, Tempo, Health, Poise;
    std::string_view Resonance;
};

inline int Mastery(int Xp)
{
    return std::min(4, Xp / 25);
}

// Preserve the order of selections. A prerequisite can occur later in the list.
inline bool Valid(const Build& B, int Xp)
{
    if (Xp < 0 || Xp > MaxXp || B.Skills.size() > static_cast<std::size_t>(2 + Mastery(Xp))) return false;
    for (const auto& Id : B.Skills)
    {
        if (std::find(SkillNames.begin(), SkillNames.end(), Id) == SkillNames.end() ||
            std::count(B.Skills.begin(), B.Skills.end(), Id) != 1) return false;
    }
    if ((B.Has("flow") && !B.Has("pursuit")) || (B.Has("bulwark") && !B.Has("anchor")) ||
        (B.Has("riposte") && !B.Has("focus"))) return false;
    if (B.Augment != "plain" && (!B.Has("pursuit") ||
        (B.Augment != "cyclone" && B.Augment != "lunge"))) return false;
    const bool Advanced = Mastery(Xp) >= 1;
    return (B.Weapon == "reed" || B.Weapon == "sun" || (Advanced && B.Weapon == "mist")) &&
           (B.Charm == "cord" || B.Charm == "pearl" || (Advanced && B.Charm == "coal"));
}

inline double Stat(double Base, double Flat, double Percent, double Soft, double Cap)
{
    const double Raw = (Base + Flat) * (1 + Percent / 100);
    return std::clamp(Raw <= Soft ? Raw : Soft + (Raw - Soft) * 0.5, 0.0, Cap);
}

// Recompute from closed IDs. Imported data never provides resolved stats.
inline std::optional<Stats> Resolve(const Build& B, int Xp)
{
    if (!Valid(B, Xp)) return std::nullopt;
    const bool Dawn = B.Weapon == "sun" && B.Charm == "coal";
    const bool Mist = B.Weapon == "mist" && B.Charm == "pearl";
    const bool Anchor = B.Has("anchor");
    return Stats{
        Stat(100, B.Weapon == "sun" ? 8 : 0, (B.Charm == "coal" ? 6 : 0) + (Dawn ? 10 : 0), 115, 125),
        Stat(100, B.Weapon == "mist" ? 8 : 0, Mist ? 8 : 0, 110, 120),
        Stat(0, (Anchor ? 6 : 0) + (B.Charm == "pearl" ? 14 : 0), 0, 16, 24),
        Stat(30, Anchor ? 12 : 0, Mist ? 10 : 0, 42, 50),
        Dawn ? "Dawn" : Mist ? "Mist" : ""
    };
}
}
