#pragma once

#include "SpringArsenal.h"
#include "SpringOffer.h"
#include "SpringGrove.h"
#include "SpringOrdeal.h"
#include "SpringBell.h"
#include "SpringMyriad.h"
#include "SpringCrescent.h"
#include "PondSoul.h"

namespace hk
{
enum class PondCue
{
    Cut, Dash, Guard, Parry, Windup, Claw, Hit, Killed, PlayerHit, Dodged,
    Still, Collected, Died, Won, Tossed, Landed, Collision, Sheathe, Lock,
    VolleyLaunch, BladeLaunch, BladeImpact, RecallStart, BladeReturn, Counter, AutoSlash, Sheathed, RunStart, WaveStart, Spawn, GaugeFull, EdgeFull, BladeGained, BladeMerged, GroundImpact, RecallCleave, Crescent, WheelReady, WheelForm, WheelTurn, WheelRelease,
    WaveClear, Offer, Blessing, BambooRise, BoltWindup, BoltAttack, Shoot, BoltEnd, Turned, ReturnEnd, RankUp, IntentReady, RideStart, RideEnd,
    Ordeal, Skyfall, Heal, OrdealPassed, Toll, TollReady, BambooCut, BambooFall, BambooSpring, Thunder,
    FormationChanged, BellRing, BellReady, Assigned, Loosed, MarkStruck,
    MyriadStart, MyriadRise, MyriadGather, MyriadFall, BoltCaught
};

enum class HitSource { Katana, Parry, Hurl, Slash, Pierce, Recall, Crush, Cleave, Crescent, WheelCut, Deflect, Ride, Bamboo, Gale, Thunder, BellHit, SwordRain, Levin };

struct PondEvent
{
    PondCue Type;
    int Foe = 0;
    double Value = 0;
    bool Critical = false;
    HitSource Source = HitSource::Katana;

    int CutIndex = 0;
    bool Strong = false;
    bool Wisp = false, Climax = false, Full = false;
    int Contacts = 0;
    bool Broken = false, Hostile = false, Connected = false;
    double X = 0, Y = 0, Z = 0;
    double DirX = 0, DirZ = 0, Radius = 0;
    double FromX = 0, FromY = 0, FromZ = 0;

    int BladeId = 0;
    double Facing = 0;

    bool FromBlade() const { return (Source >= HitSource::Slash && Source <= HitSource::Cleave) || Source == HitSource::WheelCut; }
};

enum class RoundState { Playing, Victory, Defeat };

// A local, unranked two-Husk encounter. Events are valid until the next Step.
// Only this class owns the order of turns, IDs, reward collection and restart.
struct PondRing { int Id; double X, Z, Radius, Limit; };

struct PondRound
{
    RunRandom Random;
    int ParrySide = 0, Laden = 0;
    Ronin Hero;
    FoeClock FoeTime;
    PondLock Target;
    std::optional<PondVolley> Pair;
    std::vector<PondHusk> Foes;
    std::vector<Mark> Targets;
    std::vector<int> DashStruck;
    bool Training = true, Safe = false;
    int Points = 0, Tempered = 0, Rank = 0, Trial = 0;
    double Intent = 0;
    double MaxHealth = 120;
    SpringOffer Gifts;
    SpringOrdeal Storm;
    SpringGrove Grove;
    SpringShots Shots;
    SpringBell Chime;
    SpringMyriad Call;
    SpringArsenal Arsenal;
    bool WheelReady = false;
    std::vector<PondSoul> Souls;
    std::vector<PondRing> Rings;
    std::vector<SpringCrescent> Crescents;
    std::vector<PondEvent> Events;
    std::vector<Burst> Released;
    int LastId = 0, Tick = 0, Kills = 0, Collected = 0;
    double Health = 120, Fervor = 0, DamageDealt = 0, DamageTaken = 0;
    RoundState State = RoundState::Playing;

    explicit PondRound(std::uint32_t Seed = 12345) : Random(Seed)
    {
        Targets.reserve(2);
        Foes.reserve(2);
        Souls.reserve(2);
        Released.reserve(2);
        Events.reserve(24);
        Restart(Seed);
    }

    void Restart(std::uint32_t Seed, Direction A = {-1.8, 5}, Direction B = {2.4, 6.5}, bool Automatic = true,
                 bool WithPair = true)
    {
        Reset(Seed, Automatic, WithPair);
        for (auto Spot : {A, B})
            Foes.push_back(PondHusk::Spawn(++LastId, Spot.X, Spot.Z, Hero, Random));
    }

    void Reset(std::uint32_t Seed, bool Automatic, bool WithPair, bool Practice = true)
    {
        Training = Practice;
        Safe = false;
        Arsenal = {};
        WheelReady = false;
        Random = RunRandom(Seed);
        Hero = {};
        Hero.AutoSlash = Automatic;
        FoeTime = {};
        Target = {};
        Laden = ParrySide = LastId = Tick = Kills = Collected = 0;
        Pair.reset();
        if (WithPair)
        {
            Pair.emplace().Reset(Hero);
            LastId = 2;
        }
        MaxHealth = Health = 120;
        Points = Tempered = Rank = Trial = 0;
        Intent = 0;
        Call = {};
        Gifts = {};
        Storm = {};
        Grove = {};
        Shots = {};
        Chime = {};
        DamageDealt = DamageTaken = Fervor = 0;
        State = RoundState::Playing;
        Watched = {};
        Foes.clear();
        Souls.clear();
        Rings.clear();
        Crescents.clear();
        DashStruck.clear();
        Events.clear();
        Released.clear();
    }

    static int Threshold(int Index)
    {
        constexpr int Steps[] = {0, 500, 1150, 2550, 6600, 11700};
        return Steps[std::min(Index, 5)] + std::max(0, Index - 5) * 3000;
    }

    void AddPoints(int Value)
    {
        Points += Value;
        while (Points >= Threshold(Rank + 1))
        {
            ++Rank;
            MaxHealth += 10;
            if (State != RoundState::Defeat) Health += 10;
            if (Rank <= 5 || (Rank - 5) % 3 == 0) Trial = Rank;
            Events.push_back({PondCue::RankUp, 0, double(Rank)});
        }
    }

    void GatherIntent()
    {
        if (Intent == 1 || Call.Active) return;
        double Gain = 0;
        for (const auto& Event : Events)
        {
            switch (Event.Type)
            {
            case PondCue::Still: Gain += 0.15; break;
            case PondCue::BellRing: Gain += 0.1; break;
            case PondCue::Turned: Gain += 0.05; break;
            case PondCue::Parry: Gain += 0.06; break;
            case PondCue::Counter: Gain += Event.Climax ? 0.05 : 0.02; break;
            case PondCue::Crescent: Gain += 0.05; break;
            case PondCue::RecallCleave: Gain += 0.035; break;
            case PondCue::Collected: Gain += Event.Value * 0.003; break;
            default: break;
            }
        }
        Intent = std::min(1.0, Intent + Gain);
        if (Intent < 1 - Epsilon) return;
        Intent = 1;
        Events.push_back({PondCue::IntentReady});
    }

    double Power() const { return (1 + Fervor * 0.6) * ((1 + Rank * 0.06) * (1 + Tempered * 0.03)); }
    double DashCooldown() const { return 0.85 * (1 - 0.12 * Gifts.Levels[SpringOffer::Gale]); }
    BladeStrength Flying() const { return {Power(), Gifts.Levels[SpringOffer::Swords]}; }
    double KatanaPower() const { return Power() * (Pair ? Arsenal.Resonance(*Pair) : 1); }
    double SwordPower() const { return KatanaPower() * (Hero.AutoSlash ? 1 : 1.3); }

    struct Forecast
    {
        int Id = 0;
        double In = 0;
    };

    Forecast Watched;

    Forecast ComingBlow(double Horizon) const
    {
        Forecast Result;
        for (const auto& Foe : Foes)
        {
            const auto& W = Foe.Warning;
            if (!W.Id || Foe.Struck || !Foe.Target().Hittable) continue;
            const double Left = W.Duration - W.Age;
            if (Left >= Horizon) continue;
            const double X = Hero.Pose.X - W.X, Z = Hero.Pose.Z - W.Z;
            const double D = Length(X, Z);
            if (D > W.Radius + 0.15) continue;
            if (D >= Ronin::Radius && X * exact::Sin(W.Facing) + Z * exact::Cos(W.Facing) <
                D * exact::Cos(W.HalfAngle)) continue;
            Horizon = Left;
            Result = {Foe.Id, Left};
        }
        return Result;
    }

    int Threat(double Horizon) const { return ComingBlow(Horizon).Id; }

    // watchBlades in game/parry.ts. A sky bolt wins only if strictly earlier.
    Forecast WatchBlades() const
    {
        if (State != RoundState::Playing) return {};
        Forecast Next = ComingBlow(.5);
        for (const auto& M : Storm.Circles)
        {
            const double Left = M.Notice - M.Time;
            if (Left < (Next.Id ? Next.In : .5) && Length(Hero.Pose.X - M.X, Hero.Pose.Z - M.Z) <= M.Radius + .15)
                Next = {-1, Left};
        }
        return Next;
    }

    void Hit(PondHusk& Foe, Strike Blow, HitSource Source = HitSource::Katana, bool Strong = false)
    {
        const bool Wound = Strong && Foe.Wounds < (Foe.Wisp ? 3 : 1);
        const bool Caught = Strong && Foe.Wisp && Foe.Anim == Gait::Windup;
        if (Wound)
        {
            ++Foe.Wounds;
            if (!Foe.Wisp) ++Foe.Life.Souls;
        }
        const int Before = Foe.Life.HP;
        const double Air = Foe.Thrown;
        Released.clear();
        const int Damage = Foe.Receive(Blow, Random, Released, Strong);
        if (!Damage) return;
        DamageDealt += Before - Foe.Life.HP;
        Events.push_back({PondCue::Hit, Foe.Id, double(Damage), Blow.Critical, Source, 0, Strong});
        auto& Impact = Events.back();
        Impact.X = Foe.Pose.X - Blow.DirX * Foe.Radius * 0.6;
        Impact.Y = Foe.Y + (Foe.Wisp ? 1.9 : 1.6) * 0.55;
        Impact.Z = Foe.Pose.Z - Blow.DirZ * Foe.Radius * 0.6;
        Impact.DirX = Blow.DirX;
        Impact.DirZ = Blow.DirZ;
        if (Wound || (Caught && Foe.Alive()))
        {
            Events.push_back({PondCue::Counter, Foe.Id});
            Events.back().Wisp = Foe.Wisp;
            Events.back().Climax = Caught && Foe.Alive() && Foe.Anim != Gait::Spawn;
        }
        if (Air == 0 && Foe.Thrown > 0) Events.push_back({PondCue::Tossed, Foe.Id});
        if (Foe.Alive()) return;
        ++Kills;
        Events.push_back({PondCue::Killed, Foe.Id, 0, false, Source});
        Events.back().Wisp = Foe.Wisp;
        for (auto Flight : Released)
            Souls.push_back({++LastId, Foe.Pose.X, Foe.Y + (Foe.Wisp ? 0.95 : 0.8), Foe.Pose.Z, Flight});
        if (!Training) AddPoints(Foe.Wisp ? 15 : 10);
    }

    void Parry(PondHusk& Foe)
    {
        const double X = Foe.Pose.X - Hero.Pose.X, Z = Foe.Pose.Z - Hero.Pose.Z;
        const double Gap = std::max(1e-6, Length(X, Z));
        Hero.Sword.Facing = exact::Atan2(X, Z);
        Hero.Push = {(-X / Gap) * 2.6, (-Z / Gap) * 2.6};
        Hero.SetAction(Action::Parry, 0.34);
        Hero.Restless = 0;
        Hero.Sword.NextCombo = 2;
        Hero.ComboLeft = 0.34 + 0.5;
        ParrySide = 1 - ParrySide;
        Events.push_back({PondCue::Parry, Foe.Id, double(ParrySide)});
        auto& Contact = Events.back();
        const double Reach = std::min(.95, Gap);
        Contact.X = Hero.Pose.X + (X / Gap) * Reach;
        Contact.Y = 1.28;
        Contact.Z = Hero.Pose.Z + (Z / Gap) * Reach;
        Contact.Facing = Hero.Sword.Facing;
        const double PowerAtStart = SwordPower();
        Fervor = std::min(1.0, Fervor + 0.05);
        const double Size = Length(X, Z);
        Hit(Foe, {Foe.Id, Size > 0 ? X / Size : 0, Size > 0 ? Z / Size : 1,
                  15 * 2 * 1.2 * PowerAtStart, 5, 1.15, true, false}, HitSource::Parry);
        if (Foe.Alive() && Foe.Anim != Gait::Stagger) Foe.Interrupt(Gait::Stagger, 1.15);
    }

    void Claw(PondHusk& Foe)
    {
        if (Hero.DodgeLeft <= 0 && (Hero.Act == Action::Guard || (Hero.Act == Action::Parry && Hero.Age < 0.32)))
            return Parry(Foe);
        Harm(Foe.Harm, Hero.Pose.X - Foe.Pose.X, Hero.Pose.Z - Foe.Pose.Z);
    }

    void Harm(double Damage, double X, double Z, bool Spare = false)
    {
        if (State != RoundState::Playing) return;
        if (Hero.DodgeLeft > 0)
        {
            Events.push_back({PondCue::Dodged});
            Fervor = std::min(1.0, Fervor + 0.06);
            if (Hero.DodgeLeft >= 0.3 - 0.18 - Epsilon && FoeTime.RestLeft <= 0)
            {
                FoeTime.Left = 1.7 + 0.6 * Gifts.Levels[SpringOffer::Mirror];
                FoeTime.RestLeft = 6 - 1.3 * Gifts.Levels[SpringOffer::Mirror];
                Hero.DashLeft = 0;
                Events.push_back({PondCue::Still});
            }
            return;
        }
        if (Safe || Hero.Invulnerable > 0) return;
        const double Gap = Length(X, Z);
        if (Pair && Pair->Ringed() && Pair->Fan.Rest <= 0)
        {
            Pair->Fan.Rest = 12;
            Pair->Fan.Spent = true;
            Hero.Invulnerable = std::max(Hero.Invulnerable, 0.35);
            Pair->Blocked = Gap > 0 ? Direction{X / Gap, Z / Gap} :
                                      Direction{-exact::Sin(Hero.Facing), -exact::Cos(Hero.Facing)};
            return;
        }
        const double Taken = std::min(Spare ? std::max(0.0, Health - 1) : Health, std::max(1.0, exact::Round(Damage * (1 - 0.05 * Gifts.Levels[SpringOffer::Bones]))));
        Health -= Taken;
        DamageTaken += Taken;
        Hero.Invulnerable = 0.7;
        Hero.Push = {(Gap > 0 ? X / Gap : -exact::Sin(Hero.Facing)) * 7,
                     (Gap > 0 ? Z / Gap : -exact::Cos(Hero.Facing)) * 7};
        Events.push_back({PondCue::PlayerHit, 0, Taken});
        auto& Impact = Events.back();
        Impact.X = Hero.Pose.X;
        Impact.Y = 1;
        Impact.Z = Hero.Pose.Z;
        Impact.DirX = Hero.Push.X / 7;
        Impact.DirZ = Hero.Push.Z / 7;
        if (Health > 0) return Hero.SetAction(Action::Hurt, 0.3);
        Hero.Invulnerable = FoeTime.Left = 0;
        Call.Active = false;
        Hero.SetAction(Action::Dead);
        State = RoundState::Defeat;
        Events.push_back({PondCue::Died});
    }

    // Each body can carry a surge in the same tick. All carriers share its hit list.
    void Carry(PondHusk& Foe)
    {
        auto Wave = Foe.Surging;
        if (!Wave) return;
        const double Speed = Foe.PushSpeed();
        PondHusk* Next = nullptr;
        double Nearest = 0;
        if (Speed > 1.5 && Wave->Left > 0)
        {
            for (auto& Other : Foes)
            {
                if (!Other.Target().Hittable || Other.Thrown > 0 ||
                    std::find(Wave->Struck.begin(), Wave->Struck.end(), Other.Id) != Wave->Struck.end()) continue;
                const double DX = Other.Pose.X - Foe.Pose.X, DZ = Other.Pose.Z - Foe.Pose.Z;
                const double Gap = Length(DX, DZ);
                if (Gap > Foe.Radius + Other.Radius + 0.3 || (Next && Gap >= Nearest) ||
                    DX * Foe.Life.Push.X + DZ * Foe.Life.Push.Z <= 0.2 * Gap * Speed) continue;
                Next = &Other;
                Nearest = Gap;
            }
        }
        if (Next)
        {
            auto& Other = *Next;
            const double Gap = std::max(1e-6, Nearest);
            const double X = (Other.Pose.X - Foe.Pose.X) / Gap, Z = (Other.Pose.Z - Foe.Pose.Z) / Gap;
            const double Size = Length(X, Z);
            const int Count = 4 - Wave->Left;
            const double Damage = 28 * (1 + 0.4 * (Count - 1)) * Power();
            --Wave->Left;
            Wave->Struck[Count] = Other.Id;
            Events.push_back({PondCue::Collision, Foe.Id, double(Other.Id)});
            Events.back().Contacts = Count;
            Hit(Other, {Other.Id, X / Size, Z / Size, Damage, Speed * 0.95, 0.6, false, false}, HitSource::Hurl);
            Other.KnockOver(0.6);
            Other.Surging = Other.PushSpeed() > 1.5 ? Wave : nullptr;
            Foe.Life.Push.X *= 0.5;
            Foe.Life.Push.Z *= 0.5;
            if (Foe.Alive()) Hit(Foe, {Foe.Id, -X / Size, -Z / Size, Damage * 0.5, 0, 0.6, false, false}, HitSource::Hurl);
            Foe.KnockOver(0.6);
        }
        if (!Wave->Left || Foe.PushSpeed() <= 1.5) Foe.Surging.reset();
    }

    void Smash(PondHusk& Foe, Direction Normal)
    {
        if (!Foe.Surging || Foe.Life.Push.X * Normal.X + Foe.Life.Push.Z * Normal.Z < 1.5) return;
        Foe.Surging.reset();
        if (Length(Bell.X - Foe.Pose.X, Bell.Z - Foe.Pose.Z) <= Bell.Radius + (Foe.Radius + 0.3) && Chime.Ring(false))
        {
            Events.push_back({PondCue::Toll});
            Events.back().Full = true;
            Events.back().DirX = Normal.X;
            Events.back().DirZ = Normal.Z;
        }
        Foe.Life.Push = {};
        Events.push_back({PondCue::Collision, Foe.Id});
        Events.back().Contacts = 1;
        const double Size = Length(Normal.X, Normal.Z);
        if (Foe.Alive())
            Hit(Foe, {Foe.Id, -Normal.X / Size, -Normal.Z / Size, 28 * 1.5 * Power(), 1.6, 1.1, false, false}, HitSource::Hurl);
        Foe.KnockOver(1.1);
    }

    void MoveFoes()
    {
        for (auto& Foe : Foes)
        {
            const Gait Before = Foe.Anim;
            const bool Airborne = Foe.Thrown > 0;
            Foe.Think(Hero, Foes, Random, LastId, false, [&](PondHusk& Source) { Claw(Source); });
            if (Before != Foe.Anim && Foe.Anim == Gait::Windup)
                Events.push_back({Foe.Wisp ? PondCue::BoltWindup : PondCue::Windup, Foe.Id});
            if (Before != Foe.Anim && Foe.Anim == Gait::Attack)
            {
                Events.push_back({Foe.Wisp ? PondCue::BoltAttack : PondCue::Claw, Foe.Id});
                if (Foe.Wisp)
                {
                    Shots.Shoot(Foe, ++LastId);
                    Events.push_back({PondCue::Shoot});
                    Events.back().X = Shots.Out.back().X;
                    Events.back().Z = Shots.Out.back().Z;
                }
            }
            Foe.Soar();
            if (Foe.Wisp && Pair) Foe.Hover(Pair->Time);
            if (Airborne && Foe.Thrown == 0) Events.push_back({PondCue::Landed, Foe.Id});
        }
        for (auto& Foe : Foes) Carry(Foe);
        PondHusk::Separate(Foes);
        for (auto& Foe : Foes)
            if (auto Normal = Foe.Move(Hero.Pose)) Smash(Foe, *Normal);
        std::erase_if(Foes, [](const PondHusk& Foe) { return Foe.Gone(); });
    }

    void DrainFervor()
    {
        Fervor = std::max(0.0, Fervor - 0.11 * (0.25 + 0.75 * Fervor) *
                          (1 - 0.2 * Gifts.Levels[SpringOffer::Ember]) * TickSeconds);
    }

    void AdvanceSouls()
    {
        std::size_t Kept = 0;
        for (auto& Soul : Souls)
        {
            if (!Soul.Advance(Hero))
            {
                Souls[Kept++] = Soul;
                continue;
            }
            const int Value = Soul.Flight.Value;
            Events.push_back({PondCue::Collected, 0, double(Value)});
            Collected += Value;
            Fervor = std::min(1.0, Fervor + Value * 0.04 * (1 + Gifts.Levels[SpringOffer::Ember] * 0.18));
            Health = std::min(MaxHealth, Health + Value * (0.5 + 0.5 * Gifts.Levels[SpringOffer::Lotus]));
            if (!Training)
            {
                const int Before = Arsenal.Edge;
                Arsenal.Edge = std::min(12, Before + Value);
                if (Arsenal.Edge == 12 && Before < 12) Events.push_back({PondCue::EdgeFull});
                if (Arsenal.Feed(Value)) Events.push_back({PondCue::GaugeFull});
            }
        }
        Souls.resize(Kept);
        if (!Training && Pair)
        {
            auto& A = Arsenal;
            if (A.ManifestLeft > 0) A.ManifestLeft = CountDown(A.ManifestLeft);
            if (A.ManifestLeft == 0 && Pair->Blades.size() < 6)
            {
                A.Gain(*Pair, Hero, Random, ++LastId);
                Events.push_back({PondCue::BladeGained, LastId});
                A.ManifestLeft = -1;
                A.Gauge = 0;
                A.Need = 6 + 5 * ++A.Gained;
                const int Extra = A.Surplus;
                A.Surplus = 0;
                if (Extra > 0 && A.Feed(Extra)) Events.push_back({PondCue::GaugeFull});
            }
            if (const int Id = A.Merge(*Pair)) Events.push_back({PondCue::BladeMerged, Id});
        }
        if (Training) DrainFervor();
        if (Training && Foes.empty() && Souls.empty() && Kills == 2)
        {
            State = RoundState::Victory;
            Events.push_back({PondCue::Won});
        }
    }

    using Stem = SpringGrove::Stem;

    void StalkEvent(PondCue Cue, const Stem& S)
    {
        Events.push_back({Cue, S.Id});
        auto& E = Events.back();
        E.X = S.X;
        E.Z = S.Z;
        E.Y = S.Notch;
        E.Broken = S.Broken;
        E.Hostile = S.Hostile;
        E.DirX = exact::Sin(S.Heading);
        E.DirZ = exact::Cos(S.Heading);
        E.Radius = S.Height - S.Notch;
    }

    void Fell(Stem& S, double Heading, bool Hostile)
    {
        S.Cut = 0;
        S.Heading = Heading;
        S.Hostile = S.Broken = Hostile;
        if (Hostile) S.Strip = ++LastId;
        StalkEvent(PondCue::BambooCut, S);
    }

    void LandStem(Stem& S, int Number)
    {
        const double X = exact::Sin(S.Heading), Z = exact::Cos(S.Heading);
        const double Size = Length(X, Z), Reach = S.Height - S.Notch;
        int Count = 0;
        if (State == RoundState::Playing) for (auto& Foe : Foes)
        {
            const double DX = Foe.Pose.X - S.X, DZ = Foe.Pose.Z - S.Z, Ahead = DX * X + DZ * Z;
            if (!Foe.Target().Hittable || Ahead < 0.2 - Foe.Radius || Ahead > Reach + Foe.Radius ||
                std::abs(DX * Z - DZ * X) > 0.45 + Foe.Radius) continue;
            Hit(Foe, {Foe.Id, X / Size, Z / Size, 45 * exact::Pow(1.2, Number - 1), 2.2, 0.75, false, false}, HitSource::Bamboo);
            ++Count;
        }
        if (S.Strip)
        {
            const double DX = Hero.Pose.X - S.X, DZ = Hero.Pose.Z - S.Z, Ahead = DX * X + DZ * Z;
            if (Ahead >= -0.15 && Ahead <= Reach + 0.15 && std::abs(DX * Z - DZ * X) <= 0.45 + 0.15)
                Harm(12 * exact::Pow(1.14, Number - 1), X, Z);
            S.Strip = 0;
        }
        StalkEvent(PondCue::BambooFall, S);
        Events.back().Contacts = Count;
    }

    std::optional<double> SteelAt(const Stem& S, std::size_t Index) const
    {
        for (const auto& C : Crescents)
        {
            const double X = S.X - C.X, Z = S.Z - C.Z, Ahead = X * C.DX + Z * C.DZ, Aside = X * C.DZ - Z * C.DX;
            if (Ahead <= 0.1 && Ahead >= -Length(C.X - C.PreviousX, C.Z - C.PreviousZ) - 0.1 && std::abs(Aside) <= 1.9)
                return exact::Atan2(C.DX, C.DZ) + Aside * 0.45;
        }
        if (!Pair) return {};
        for (const auto& B : Pair->Blades)
        {
            if (B.Phase != BladePhase::Flight && B.Phase != BladePhase::Recall && B.Phase != BladePhase::Dart) continue;
            if (B.DistanceToPath(S.X, S.Z) <= 0.12 + 0.1)
                return exact::Atan2(B.Pose.Place.X - B.Previous.Place.X, B.Pose.Place.Z - B.Previous.Place.Z) +
                    (int(Index % 3) - 1) * 0.45;
        }
        const auto& Hub = Pair->Hub;
        if (Hub.Presence > 0.6 && Length(S.X - Hub.X, S.Z - Hub.Z) <= 3.5 * Hub.Presence)
            return exact::Atan2(S.X - Hub.X, S.Z - Hub.Z) + 0.6;
        const double X = S.X - Hero.Pose.X, Z = S.Z - Hero.Pose.Z;
        if (Hero.Act == Action::Ride && Length(X, Z) <= 0.75)
        {
            const auto& Head = Pair->Ride.Head;
            return exact::Atan2(Head.X, Head.Z) + (X * Head.Z - Z * Head.X < 0 ? -1.05 : 1.05);
        }
        return {};
    }

    void AdvanceGrove(bool FoesMove, int Number)
    {
        if (Grove.Stalks.empty()) return;
        Grove.Grow(FoesMove, [&](const Stem& S) { StalkEvent(PondCue::BambooRise, S); },
                   [&](Stem& S) { LandStem(S, Number); });
        if (Hero.Act == Action::Dash && Hero.DashLeft > 0)
        {
            for (auto& S : Grove.Stalks)
            {
                if (S.Rest > 0 || !S.Standing() || Length(S.X - Hero.Pose.X, S.Z - Hero.Pose.Z) > 0.85) continue;
                S.Rest = 5;
                Hero.DashLeft = 0;
                StalkEvent(PondCue::BambooSpring, S);
                Events.back().DirX = Hero.DashWay.X;
                Events.back().DirZ = Hero.DashWay.Z;
                break;
            }
        }
        // Snapshot the end and copy the event. A fall can append to this same list.
        for (std::size_t I = 0, End = Events.size(); I < End; ++I)
        {
            const auto E = Events[I];
            if (E.Type != PondCue::GroundImpact && E.Type != PondCue::Skyfall && E.Type != PondCue::RecallCleave) continue;
            for (auto& S : Grove.Stalks)
                if (S.Standing() && Length(S.X - E.X, S.Z - E.Z) <= E.Radius)
                    Fell(S, exact::Atan2(S.X - E.X, S.Z - E.Z), E.Type == PondCue::Skyfall);
        }
        for (std::size_t I = 0; I < Grove.Stalks.size(); ++I)
        {
            auto& S = Grove.Stalks[I];
            if (!S.Standing()) continue;
            if (const auto Heading = SteelAt(S, I)) Fell(S, *Heading, false);
            else for (const auto& Foe : Foes)
            {
                if (!Foe.Surging || Foe.PushSpeed() <= 1.5 ||
                    Length(S.X - Foe.Pose.X, S.Z - Foe.Pose.Z) > Foe.Radius + 0.12) continue;
                Fell(S, exact::Atan2(Foe.Life.Push.X, Foe.Life.Push.Z), false);
                S.Broken = Events.back().Broken = true;
                break;
            }
        }
    }

    // Only the original flying hits may discharge. The thunder generated here
    // cannot trigger more thunder or invalidate the event being inspected.
    void Discharge(double Multiplier)
    {
        const auto End = Events.size();
        for (std::size_t I = 0; I < End && Laden > 0; ++I)
        {
            const auto Blow = Events[I];
            if (Blow.Type != PondCue::Hit || Blow.Source < HitSource::Slash || Blow.Source > HitSource::Crush) continue;
            PondHusk* To = nullptr;
            for (auto& F : Foes) if (F.Id == Blow.Foe) { To = &F; break; }
            if (!To) continue;
            --Laden;
            const double Damage = 15 * 2 * Multiplier * .55;
            double X = To->Pose.X, Y = Blow.Y + 1.4, Z = To->Pose.Z;
            int Used[3] = {};
            for (int Leap = 0; Leap <= 2 && To; ++Leap)
            {
                Used[Leap] = To->Id;
                Events.push_back({PondCue::Thunder});
                auto& Arc = Events.back();
                Arc.FromX = X;
                Arc.FromY = Y;
                Arc.FromZ = Z;
                const double DX = To->Pose.X - X, DZ = To->Pose.Z - Z, D = Length(DX, DZ);
                Arc.X = X = To->Pose.X;
                Arc.Y = Y = To->Y + (To->Wisp ? 1.9 : 1.6) * .55;
                Arc.Z = Z = To->Pose.Z;
                if (To->Target().Hittable)
                    Hit(*To, {To->Id, D > 0 ? DX / D : 0, D > 0 ? DZ / D : 1,
                              Damage, 3, .25, false, false}, HitSource::Levin);
                To = nullptr;
                double Nearest = 4.5;
                for (auto& F : Foes)
                {
                    if (!F.Target().Hittable || std::find(Used, Used + Leap + 1, F.Id) != Used + Leap + 1) continue;
                    const auto Gap = Length(F.Pose.X - X, F.Pose.Z - Z) - F.Radius;
                    if (Gap >= Nearest) continue;
                    Nearest = Gap;
                    To = &F;
                }
            }
        }
    }

    void Lightning(std::vector<PondHusk*>& Opened, double Multiplier)
    {
        const auto Initial = Opened.size();
        for (std::size_t I = 0; I < Initial; ++I)
        {
            const auto* From = Opened[I];
            for (int Leap = 0; Leap < Gifts.Levels[SpringOffer::Thunder]; ++Leap)
            {
                PondHusk* Next = nullptr;
                double Nearest = 5;
                for (auto& Foe : Foes)
                {
                    if (!Foe.Target().Hittable || std::find(Opened.begin(), Opened.end(), &Foe) != Opened.end()) continue;
                    const double Gap = Length(Foe.Pose.X - From->Pose.X, Foe.Pose.Z - From->Pose.Z) - Foe.Radius;
                    if (Gap >= Nearest) continue;
                    Next = &Foe;
                    Nearest = Gap;
                }
                if (!Next) break;
                Opened.push_back(Next);
                Events.push_back({PondCue::Thunder});
                auto& ArcEvent = Events.back();
                ArcEvent.X = Next->Pose.X;
                ArcEvent.Y = Next->Y + (Next->Wisp ? 1.9 : 1.6) * 0.55;
                ArcEvent.Z = Next->Pose.Z;
                ArcEvent.FromX = From->Pose.X;
                ArcEvent.FromY = From->Y + (From->Wisp ? 1.9 : 1.6) * 0.55;
                ArcEvent.FromZ = From->Pose.Z;
                const double X = ArcEvent.X - ArcEvent.FromX, Z = ArcEvent.Z - ArcEvent.FromZ, Size = Length(X, Z);
                Hit(*Next, {Next->Id, Size > 0 ? X / Size : 0, Size > 0 ? Z / Size : 1,
                            15 * 2 * Multiplier, 1.5, 0.25, false, false}, HitSource::Thunder);
                From = Next;
            }
        }
    }

    void Gale(const Body& Origin, double Multiplier)
    {
        const auto Way = Hero.DashWay;
        for (auto& Foe : Foes)
        {
            const double X = Foe.Pose.X - Origin.X, Z = Foe.Pose.Z - Origin.Z;
            if (!Foe.Target().Hittable || Length(X, Z) - Foe.Radius > 1 ||
                std::find(DashStruck.begin(), DashStruck.end(), Foe.Id) != DashStruck.end()) continue;
            const double Side = X * Way.Z - Z * Way.X < 0 ? -1 : 1;
            const double DX = Way.X * 0.4 + Way.Z * Side, DZ = Way.Z * 0.4 - Way.X * Side, Size = Length(DX, DZ);
            Hit(Foe, {Foe.Id, Size > 0 ? DX / Size : 0, Size > 0 ? DZ / Size : 1,
                      60 * Gifts.Levels[SpringOffer::Gale] * Multiplier, 4.5, 0.3, false, false}, HitSource::Gale);
            DashStruck.push_back(Foe.Id);
        }
    }

    void UpdateFan(PondVolley& V)
    {
        V.Fan.Advance(Hero);
        if (V.Fan.Close(V.Ringed())) Events.push_back({PondCue::BellReady});
        if (!V.Blocked) return;
        const auto Dir = *V.Blocked;
        V.Blocked.reset();
        Events.push_back({PondCue::BellRing, V.Swell(Hero.Pose, Dir)});
        auto& E = Events.back();
        E.X = Hero.Pose.X;
        E.Z = Hero.Pose.Z;
        E.DirX = Dir.X;
        E.DirZ = Dir.Z;
        E.Radius = 3.2;
        const double Damage = 24 * Power();
        for (auto& Foe : Foes)
        {
            const double X = Foe.Pose.X - Hero.Pose.X, Z = Foe.Pose.Z - Hero.Pose.Z, Size = Length(X, Z);
            if (!Foe.Target().Hittable || Size - Foe.Radius > 3.2) continue;
            Hit(Foe, {Foe.Id, Size > 0 ? X / Size : 0, Size > 0 ? Z / Size : 1,
                      Damage, 10, 0.6, false, false}, HitSource::BellHit);
        }
    }

    void Step(const Input& Command, bool Fighting = true, int Number = 1)
    {
        Events.clear();
        if (State != RoundState::Playing) return;
        const bool Advance = FoeTime.Advance(false, false, Call.Awed());
        ++Tick;
        if (Pair) Pair->BeginStep(Command);
        if (Advance)
        {
            for (auto& Foe : Foes) Foe.BeginStep();
            Storm.BeginStep();
        }

        Targets.resize(Foes.size());
        const int Danger = Threat(0.28);
        const auto Incoming = Shots.Coming(Hero.Pose);
        Modifiers Stats{1 + Fervor * 0.55, KatanaPower(), DashCooldown(), FoeTime.Left > 0};
        Stats.Thunder = Gifts.Levels[SpringOffer::Thunder];
        Stats.UnderTrial = Storm.Phase != SpringOrdeal::Stage::Clear;
        Stats.UnderBolt = Storm.Threatens(Hero.Pose, .28);
        const double Way = Length(Command.MoveX(), Command.MoveZ()) > 0.1 ?
            exact::Atan2(Command.MoveX(), Command.MoveZ()) : Hero.Facing;
        const auto Bamboo = Grove.NearCut(Hero.Pose, Way);
        if (Bamboo) Stats.Bamboo = &*Bamboo;
        if (Incoming) Stats.Incoming = &*Incoming;
        for (std::size_t I = 0; I < Foes.size(); ++I)
        {
            Targets[I] = Foes[I].Target();
            if (Targets[I].Id == Danger) Stats.Threat = &Targets[I];
            if (Targets[I].Id == Target.Id) Stats.Locked = &Targets[I];
            if (Pair && Targets[I].Id == Pair->LookId) Stats.Selected = &Targets[I];
        }
        if (Command.Down(ToggleAuto)) Events.push_back({PondCue::AutoSlash, 0, double(!Hero.AutoSlash)});
        if (Pair && Command.Down(Formation))
        {
            Pair->Fan.Change();
            Events.push_back({PondCue::FormationChanged, 0, double(Pair->Fan.Current)});
        }
        if (Pair && Pair->Fan.Current == SwordFan::Layout::Geese) Stats.RunSpeed = 1.1;
        Stats.CastMyriad = Pair && Call.Heed(Command, Hero, Intent);
        Stats.LockedByCall = Call.Calling();
        if (Stats.CastMyriad)
        {
            Events.push_back({PondCue::MyriadStart});
            Events.back().X = Hero.Pose.X;
            Events.back().Z = Hero.Pose.Z;
        }
        const auto Origin = Hero.Pose;
        const bool Winding = Hero.Act == Action::Slash && !Hero.Sword.Landed;
        const bool Charged = Arsenal.Edge == 12 && Hero.Act == Action::Slash &&
            !Hero.Sword.Landed && Hero.Sword.Combo == 2;
        auto RideHit = [&](PondHusk& Foe, Strike Blow, bool Strong) { Hit(Foe, Blow, HitSource::Ride, Strong); };
        std::vector<PondHusk*> Opened;
        Hero.Step(Command, Targets, Stats, Random, [&](Strike Blow) {
            for (auto& Foe : Foes) if (Foe.Id == Blow.Id)
            {
                Hit(Foe, Blow);
                if (Stats.Thunder && Blow.Critical) Opened.push_back(&Foe);
            }
        }, [&] {
            if (!Pair || Pair->Phase == PairPhase::Turning || !Pair->Ride.StepOn(Hero, Pair->Blades)) return false;
            Events.push_back({PondCue::RideStart, Pair->Ride.Id});
            return true;
        }, [&] {
            Hero.DashLeft = Stats.DashCooldown;
            const bool Called = Pair->Phase == PairPhase::Ready &&
                (Pair->Buffer > 0 || (Pair->Hub.Buffer > 0 && WheelReady));
            const int Id = Pair->Ride.Id;
            if (!Pair->Ride.Move(Hero, Command, Pair->Blades, Foes, Flying(), Called, RideHit))
            {
                Events.push_back({PondCue::RideEnd, Id});
                Events.back().Connected = !Called && std::any_of(Pair->Blades.begin(), Pair->Blades.end(),
                    [Id](const auto& B) { return B.Id == Id && B.Phase == BladePhase::Dart; });
            }
        });
        // updatePlayer watches after movement, before the hostile step.
        Watched = WatchBlades();
        const double CutPower = Stats.Power * (Hero.AutoSlash ? 1 : 1.3);
        if (!Opened.empty()) Lightning(Opened, CutPower);
        if (Charged && Hero.Sword.Landed)
        {
            Arsenal.Edge = 0;
            Crescents.emplace_back(++LastId, Origin, Hero.Sword.Facing, CutPower);
            Events.push_back({PondCue::Crescent});
            Events.back().X = Crescents.back().X;
            Events.back().Z = Crescents.back().Z;
            const int Moons = Gifts.Levels[SpringOffer::Moons];
            if (Moons > 0) for (int Side : {-1, 1})
            {
                Crescents.emplace_back(++LastId, Origin, Hero.Sword.Facing + Side * 0.42, CutPower);
                Crescents.back().Damage *= 0.5 + 0.25 * (Moons - 1);
            }
        }
        const bool ChargedBell = Chime.Charge >= 1;
        if (Winding && Hero.Sword.Landed && Chime.Blade(Origin, Hero.Sword))
        {
            Events.push_back({PondCue::Toll});
            Events.back().Full = ChargedBell;
        }
        if (Winding && Hero.Sword.Landed)
            Grove.Slash(Origin, Hero.Sword.Facing, Hero.Sword.Spec().Shape,
                        [&](Stem& S, double Heading, bool Hostile) { Fell(S, Heading, Hostile); });
        Direction Center;
        if (Hero.Act == Action::Slash && Hero.Sword.Landed &&
            Hero.Age < Hero.Sword.LandsAt(Hero.Duration) + 0.12 &&
            Shots.Turn(Origin, Hero.Sword, CutPower, Foes, LastId, Center))
        {
            Events.push_back({PondCue::Turned});
            Events.back().X = Center.X;
            Events.back().Z = Center.Z;
        }
        if (Hero.JustSheathed) Events.push_back({PondCue::Sheathed});
        if (Hero.Age == 0)
        {
            if (Hero.Act == Action::Slash)
            {
                const auto& K = Hero.Sword;
                const int Cut = K.Drawn ? 6 : K.Combo == 2 ? 2 + int(K.Style) : K.Combo;
                Events.push_back({PondCue::Cut, K.Target, double(K.Combo), false, HitSource::Katana, Cut});
            }
            if (Hero.Act == Action::Dash)
            {
                DashStruck.clear();
                Events.push_back({PondCue::Dash});
            }
            if (Hero.Act == Action::Guard) Events.push_back({PondCue::Guard, Danger ? Danger : -1});
            if (Hero.Act == Action::Sheathe) Events.push_back({PondCue::Sheathe});
        }
        if (Hero.Act == Action::Dash && Gifts.Levels[SpringOffer::Gale]) Gale(Origin, CutPower);
        if (Advance)
        {
            MoveFoes();
            std::erase_if(Shots.Out, [&](WispShot& B) {
                B.Fly();
                if (!B.Expired())
                {
                    if (B.Spent || State != RoundState::Playing ||
                        Length(Hero.Pose.X - B.X, Hero.Pose.Z - B.Z) > B.Radius + Ronin::Radius * 0.8) return false;
                    B.Spent = Hero.DodgeLeft > 0;
                    Harm(B.Damage, B.VX, B.VZ);
                    if (B.Spent) return false;
                }
                Events.push_back({PondCue::BoltEnd});
                return true;
            });
            for (auto& Ring : Rings) Ring.Radius = std::min(Ring.Limit, Ring.Radius + 13 * TickSeconds);
            std::erase_if(Rings, [](const auto& Ring) { return Ring.Radius >= Ring.Limit; });
            Storm.Advance(Hero.Pose, Random, LastId, [&](const SpringOrdeal::Mark& M, double HarmAt, bool Great) {
                const double Before = Health, DX = Hero.Pose.X - M.X, DZ = Hero.Pose.Z - M.Z;
                const bool Under = Length(DX, DZ) <= M.Radius + .15;
                if (Under && (Hero.Act == Action::Guard || Hero.Act == Action::Bear ||
                              (Hero.Act == Action::Parry && Hero.Age < .32)))
                {
                    Laden = std::min(32, Laden + (Great ? 8 : 4));
                    Hero.SetAction(Action::Bear, .62);
                    Hero.Invulnerable = std::max(Hero.Invulnerable, .62);
                    Hero.Restless = 0;
                    Fervor = std::min(1., Fervor + .12);
                    Events.push_back({PondCue::BoltCaught});
                    Events.back().Full = Great;
                    Events.back().X = Hero.Pose.X;
                    Events.back().Z = Hero.Pose.Z;
                    return SpringOrdeal::Outcome{0, false, true};
                }
                Events.push_back({PondCue::Skyfall});
                Events.back().X = M.X;
                Events.back().Z = M.Z;
                Events.back().Radius = M.Radius;
                if (Under) Harm(HarmAt, DX, DZ, true);
                return SpringOrdeal::Outcome{Before - Health, Events.back().Type == PondCue::PlayerHit, false};
            }, [&](double Wounds) {
                if (!Storm.Touched)
                {
                    ++Tempered;
                    MaxHealth += 3;
                    Health += 3;
                }
                const double Amount = std::min(Wounds * 0.75, MaxHealth - Health);
                Health += Amount;
                if (Amount >= 5) Events.push_back({PondCue::Heal, 0, Amount});
                Events.push_back({PondCue::OrdealPassed});
                Events.back().Full = !Storm.Touched;
                Events.back().Contacts = Storm.Caught;
            });
        }
        if (State != RoundState::Playing) return;
        const auto EndBolt = [&] { Events.push_back({PondCue::BoltEnd}); };
        for (auto& Wave : Crescents)
        {
            Wave.Advance(Foes, [&](PondHusk& Foe, Strike Blow) { Hit(Foe, Blow, HitSource::Crescent); });
            Shots.Shatter(Wave.X, Wave.Z, 1.9 * 0.75, EndBolt);
        }
        std::erase_if(Crescents, [](const auto& Wave) { return Wave.Flown >= Wave.Range; });
        Shots.Home(Foes, [&](PondHusk& Foe, Strike Blow) { Hit(Foe, Blow, HitSource::Deflect); },
                   [&](const WispShot& B, bool Connected) {
                       Events.push_back({PondCue::ReturnEnd});
                       Events.back().X = B.X;
                       Events.back().Z = B.Z;
                       Events.back().Connected = Connected;
                   });
        if (Target.Update(Hero, Foes, Command.Down(CycleTarget))) Events.push_back({PondCue::Lock, Target.Id});
        bool HeavyAtBell = false;
        if (Pair)
        {
            Pair->Ride.Watch(Hero, Pair->Blades);
            UpdateFan(*Pair);
            auto& Hub = Pair->Hub;
            bool ReleaseNow = false;
            if (Pair->Phase == PairPhase::Ready && Hero.Act != Action::Dash && Hero.Act != Action::Calling)
            {
                const bool Form = Hub.Buffer > 0 && WheelReady;
                if (Form || Pair->Buffer > 0)
                    if (const int Id = Arsenal.Finish(*Pair)) Events.push_back({PondCue::BladeMerged, Id});
                if (Form)
                {
                    Hero.SetAction(Action::Cast, 0.45);
                    Pair->Phase = PairPhase::Turning;
                    Hub.Form(Hero.Pose, Pair->Fan.Yaw);
                    WheelReady = false;
                    for (auto& Foe : Foes) Foe.Spared = 0;
                    for (auto& B : Pair->Blades) if (B.Phase == BladePhase::Orbit) Pair->Mount(B);
                    Events.push_back({PondCue::WheelForm});
                }
            }
            else if (Pair->Phase == PairPhase::Turning)
            {
                Fervor = std::max(0.0, Fervor - 0.22 * TickSeconds);
                Pair->Drive(Foes, Flying(), [&](PondHusk& Foe, Strike Blow) { Hit(Foe, Blow, HitSource::WheelCut); });
                Shots.Shatter(Hub.X, Hub.Z, 3.5, EndBolt);
                if (Hub.HalfTurns() != Hub.Heard)
                {
                    Hub.Heard = Hub.HalfTurns();
                    Events.push_back({PondCue::WheelTurn});
                }
                ReleaseNow = Fervor <= 0.02 || Hub.Age >= 7 ||
                    (Hub.Age >= 0.7 && (Pair->Buffer > 0 || Hub.Buffer > 0));
                if (ReleaseNow) Events.push_back({PondCue::WheelRelease});
            }
            Pair->Advance(Hero, Target, Foes, Flying(), Random, ReleaseNow, [&](PairEvent Cue, int Id, int BladeId = 0, int Value = 0) {
                if (Cue == PairEvent::Assigned || Cue == PairEvent::Loosed || Cue == PairEvent::Spent)
                {
                    const auto Kind = Cue == PairEvent::Assigned ? PondCue::Assigned :
                        Cue == PairEvent::Loosed ? PondCue::Loosed : PondCue::MarkStruck;
                    Events.push_back({Kind, Id, double(Value)});
                    Events.back().BladeId = BladeId;
                    return;
                }
                if (Cue == PairEvent::Ground)
                {
                    const auto& B = Pair->Blades[Id];
                    Events.push_back({PondCue::GroundImpact});
                    Events.back().X = B.Aim.X;
                    Events.back().Z = B.Aim.Z;
                    Events.back().Radius = 2.6 * B.Scale();
                    if (Length(Bell.X - B.Aim.X, Bell.Z - B.Aim.Z) <= Bell.Radius + 2.6 * B.Scale())
                        HeavyAtBell = true;
                    Rings.push_back({++LastId, B.Aim.X, B.Aim.Z, 0.4, 2.6 * B.Scale() * 1.25});
                    return;
                }
                if (Cue == PairEvent::Cleave)
                {
                    Events.push_back({PondCue::RecallCleave});
                    Events.back().X = Hero.Pose.X;
                    Events.back().Z = Hero.Pose.Z;
                    Events.back().Radius = 3.8;
                    const double Damage = 26 * std::sqrt(Pair->ReturnPower / Pair->ReturningCount) * Power();
                    for (auto& Foe : Foes)
                    {
                        const double X = Foe.Pose.X - Hero.Pose.X, Z = Foe.Pose.Z - Hero.Pose.Z;
                        const double D = Length(X, Z);
                        if (Foe.Target().Hittable && D - Foe.Radius <= 3.8)
                            Hit(Foe, {Foe.Id, D > 0 ? X / D : 0, D > 0 ? Z / D : 1,
                                      Damage, 6, 0.25, false, false}, HitSource::Cleave);
                    }
                    return;
                }
                constexpr PondCue Cues[] = {PondCue::VolleyLaunch, PondCue::BladeLaunch, PondCue::BladeImpact,
                                           PondCue::RecallStart, PondCue::BladeReturn};
                Events.push_back({Cues[static_cast<int>(Cue)], Id});
            }, [&](PondHusk& Foe, Strike Blow, bool Strong, BladeKind Kind, bool Returning) {
                const auto Source = Returning ? HitSource::Recall : Kind == BladeKind::Pierce ? HitSource::Pierce :
                    Kind == BladeKind::Crush ? HitSource::Crush : HitSource::Slash;
                Hit(Foe, Blow, Source, Strong);
            }, RideHit);
            Call.Advance(Hero, Pair->Blades, Foes, Flying(),
                [&](PondHusk& Foe, Strike Blow) { Hit(Foe, Blow, HitSource::SwordRain); },
                [&](SpringMyriad::Stage Stage, double X, double Z) {
                    const auto Cue = Stage == SpringMyriad::Stage::Rise ? PondCue::MyriadRise :
                        Stage == SpringMyriad::Stage::Gather ? PondCue::MyriadGather : PondCue::MyriadFall;
                    Events.push_back({Cue});
                    Events.back().X = X;
                    Events.back().Z = Z;
                    Events.back().Radius = Stage == SpringMyriad::Stage::Rise ? 0 : 4.6;
                });
        }
        if (Laden > 0) Discharge(CutPower);
        if (Chime.DashInto(Hero) || (HeavyAtBell && Chime.Ring(false)))
        {
            Events.push_back({PondCue::Toll});
            Events.back().Full = true;
        }
        if (Chime.Advance(Foes, Shots, Fighting, EndBolt))
            Events.push_back({PondCue::TollReady});
        AdvanceGrove(Advance, Number);
        AdvanceSouls();
    }
};
}
