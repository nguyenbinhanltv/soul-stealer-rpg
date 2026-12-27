#include "SpringRun.h"
#include "PondClear.h"
#include "RunTape.h"
#include <fstream>
#include <iterator>
#include <iomanip>
#include <string_view>
#include <iostream>

using namespace hk;

template<class... T>
static void Fields(T... Values)
{
    ((std::cout << ' ' << Values), ...);
}

static void Snapshot(const PondRound& R)
{
    const auto& P = R.Hero;
    const auto& K = P.Sword;
    const auto& C = R.FoeTime;
    std::cout << R.Tick;
    Fields(R.Random.State, R.LastId, int(R.State), R.Health, R.DamageDealt, R.DamageTaken, R.Kills,
           R.Collected, R.Fervor, C.Left, C.RestLeft, C.Clock, C.Since, C.Span,
           P.Pose.X, P.Pose.Z, P.Pose.VX, P.Pose.VZ, P.Push.X, P.Push.Z, P.Facing,
           int(P.Act), P.Age, P.Duration, P.Home, P.Calm, P.AutoSlash, P.SlashBuffer, P.DashBuffer,
           P.SlashHeld, P.Restless, P.Invulnerable, P.DodgeLeft, P.DashLeft, P.ComboLeft,
           R.ParrySide, K.Drawn, K.Landed, K.Combo, K.NextCombo, K.Target, K.Facing, int(K.Style));
    Fields(R.Target.Id, R.Target.Manual, R.Foes.size());
    for (const auto& E : R.Foes)
        Fields(E.Id, E.Pose.X, E.Y, E.Pose.Z, E.Pose.VX, E.Pose.VZ, E.Facing, E.Life.HP,
               E.Life.Push.X, E.Life.Push.Z, E.Life.SteadyLeft, int(E.Anim), E.Age, E.Duration,
               E.Thrown, E.Grounded, E.Surging ? E.Surging->Left : -1,
               E.Surging ? E.Surging->Struck[0] : 0, E.Surging ? E.Surging->Struck[1] : 0,
               E.Surging ? E.Surging->Struck[2] : 0, E.Surging ? E.Surging->Struck[3] : 0, E.Warning.Id, E.Warning.Age);
    Fields(R.Souls.size());
    for (const auto& O : R.Souls)
        Fields(O.Id, int(O.Phase), O.X, O.Y, O.Z, O.Flight.VX, O.Flight.VY, O.Flight.VZ,
               O.Flight.Value, O.Age, O.PhaseAge, O.Flight.Hover, O.HomeFor, O.Flight.Bend);
    Fields(R.Crescents.size());
    for (const auto& Wave : R.Crescents)
    {
        Fields(Wave.Id, Wave.X, Wave.Z, Wave.DX, Wave.DZ, Wave.Flown, Wave.Range, Wave.Damage, Wave.Struck.size());
        for (const auto Id : Wave.Struck) Fields(Id);
    }
    Fields(R.Rings.size());
    for (const auto& Ring : R.Rings) Fields(Ring.Id, Ring.X, Ring.Z, Ring.Radius, Ring.Limit);
    if (R.Pair)
    {
        const auto& V = *R.Pair;
        Fields(V.Time, int(V.Phase), V.Buffer, V.Age, V.Wanted, V.Cooldown, V.Fan.Yaw, V.Fan.Rate, V.Fan.Fold,
               int(V.Fan.Current), int(V.Fan.Before), V.Fan.Elapsed, V.Fan.Turn, V.Fan.Rest, V.Fan.Spent,
               int(V.Outbound), V.Holds, V.Pointed, V.MarkLeft, V.Marks, V.LookId, V.Blades.size());
        for (const auto& B : V.Blades)
        {
            const auto& Place = B.Pose.Place;
            const auto& D = B.Pose.Axis;
            Fields(B.Id, int(B.Kind), B.Tier, B.PartnerId, B.SettleLeft, int(B.Phase), B.PhaseTime, B.Delay, B.TargetId, B.MarkId, B.Side, B.Lane, B.Head.X, B.Head.Z,
                   B.Aim.X, B.Aim.Z, B.Span, B.Duration, B.Flown, B.Beyond, B.Landed,
                   Place.X, Place.Y, Place.Z, D.X, D.Y, D.Z, B.V.X, B.V.Y, B.V.Z,
                   B.Spin, B.Pose.Roll, B.Struck.size());
            for (const auto Id : B.Struck) Fields(Id);
        }
    }
    Fields(R.Events.size());
    for (const auto& E : R.Events)
    {
        Fields(int(E.Type), E.Foe, E.Value, E.Critical, E.Type == PondCue::Hit ? int(E.Source) : 0, E.Strong, E.CutIndex, E.BladeId);
        if (E.Type == PondCue::Parry) Fields(E.X, E.Z, E.Facing);
    }
    std::cout << '\n';
}

static bool Edges()
{
    PondLock Lock;
    Ronin Hero;
    std::array<PondHusk, 2> Foes;
    auto& A = Foes[0];
    auto& B = Foes[1];
    A.Id = 1;
    B.Id = 2;
    A.Set(Gait::Idle);
    B.Set(Gait::Idle);
    A.Pose.Z = 13;
    B.Pose.Z = 14;
    if (Lock.Update(Hero, Foes, false) || Lock.Id != 0) return false;
    if (!Lock.Update(Hero, Foes, true) || Lock.Id != 1 || !Lock.Manual) return false;
    A.Pose.Z = 14.5;
    B.Pose.Z = 8;
    if (Lock.Update(Hero, Foes, false) || Lock.Id != 1) return false;
    A.Pose.Z += 0.001;
    if (!Lock.Update(Hero, Foes, false) || Lock.Id != 2 || Lock.Manual) return false;
    A.Pose.Z = B.Pose.Z - 1.2;
    if (Lock.Update(Hero, Foes, false) || Lock.Id != 2) return false;
    A.Pose.Z -= 0.001;
    if (!Lock.Update(Hero, Foes, false) || Lock.Id != 1) return false;
    A.Set(Gait::Death);
    B.Set(Gait::Death);
    return !Lock.Update(Hero, Foes, true) && !Lock.Manual && Lock.Id == 0;
}

static int Replay(const char* File, bool Alter, bool Complete = false, int Choice = -1, bool Exercise = false,
                  bool Practice = false)
{
    std::ifstream Stream(File, std::ios::binary);
    std::vector<std::uint8_t> Bytes(std::istreambuf_iterator<char>(Stream), {});
    TapeReader Reader(Bytes, 3600);
    const auto* Opt = Reader.Start();
    if (!Opt || Opt->Biome != 0 || !Opt->AutoSlash || Opt->Arms != 0) return 4;
    int Limit;
    if (!(std::cin >> Limit) || Limit <= 0 || Limit > 3600) return 5;
    if (!Exercise && !Complete && Choice < 0 && !Practice && Limit != 3600) return 5;
    SpringRun::Practice Setup;
    if (Practice)
    {
        int Formation;
        if (!(std::cin >> Setup.Seed >> Setup.Safe >> Setup.HoldDash >> Formation) ||
            Formation < 0 || Formation > 2) return 12;
        Setup.Layout = SwordFan::Layout(Formation);
    }
    SpringRun Run(Practice ? Setup.Seed : 12345);
    if (Practice && (!Run.Rehearse(Setup) || Run.Rehearse(Setup))) return 12;
    std::cout << std::setprecision(17);
    for (int I = 0; I < Limit; ++I)
    {
        Input Command;
        bool Change = false;
        if (Reader.Next(Command, [&](int) { Change = true; }) != TapeResult::Step || Change) return 6;
        if (Alter && I == 254) Command.Keys |= Dash;
        if (I == 1059 && Choice >= 0)
        {
            auto& Gifts = Run.Combat.Gifts;
            if (!Gifts.Open) return 11;
            auto& First = Gifts.Flowers[0].Kind;
            for (auto& Other : Gifts.Flowers)
                if (Other.Kind == Choice) Other.Kind = First;
            First = static_cast<SpringOffer::Gift>(Choice);
        }
        Run.Step(Command);
        if (Complete && (Run.Combat.State == RoundState::Defeat) != (I + 1 == Limit)) return 10;
        const auto& A = Run.Combat.Arsenal;
        Fields(Command.X, Command.Z, Command.Keys, Run.Combat.Random.Draws);
        Fields(Run.Timer, Run.Fighting, Run.Director.Remaining, Run.Director.Timer,
               A.Gauge, A.Need, A.Edge, A.Gained, A.Surplus, A.ManifestLeft, A.MergeLeft, A.Merges, Run.Combat.WheelReady);
        const auto& C = Run.Combat;
        Fields(C.Watched.Id, C.Watched.In, int(PondClear::Danger(C)));
        Fields(Run.Wave, C.Points, C.Tempered, C.MaxHealth, C.Rank, C.Threshold(C.Rank), C.Threshold(C.Rank + 1),
               C.Trial, C.Laden, C.Intent, C.Intent == 1, C.Gifts.Open);
        Fields(C.Call.Active, C.Call.Time, C.Call.PreyId, C.Call.X, C.Call.Z, C.Call.Buffer);
        for (const auto Level : C.Gifts.Levels) Fields(Level);
        if (C.Gifts.Open)
        {
            Fields(C.Gifts.Time);
            for (const auto& B : C.Gifts.Flowers) Fields(int(B.Kind), B.X, B.Z, B.Held);
        }
        Fields(C.Chime.Charge, C.Chime.Age, C.Chime.Heard.size());
        for (const int Id : C.Chime.Heard) Fields(Id);
        for (const auto& F : C.Foes) Fields(F.Tolled);
        const auto& O = C.Storm;
        Fields(int(O.Phase));
        if (O.Phase != SpringOrdeal::Stage::Clear)
        {
            Fields(O.Rank, O.Owner, O.Bolts, O.Sent, O.Time, O.Left, O.Wounds, O.Touched, O.Caught, O.Struck.size());
            for (bool Struck : O.Struck) Fields(Struck);
            Fields(O.Circles.size());
            for (const auto& M : O.Circles) Fields(M.Id, M.X, M.Z, M.Radius, M.Notice, M.Time, M.Follows);
        }
        Fields(C.Grove.Stalks.size());
        for (const auto& S : C.Grove.Stalks) Fields(S.Id, S.X, S.Z, S.Height, S.Notch, S.Age, S.Cut, S.Heading, S.Rest, S.Strip);
        for (const auto* Shots : {&C.Shots.Out, &C.Shots.Returned})
        {
            Fields(Shots->size());
            for (const auto& S : *Shots) Fields(S.Id, S.Owner, S.X, S.Z, S.VX, S.VZ, S.Age, S.Damage, S.Spent);
        }
        const auto& Hub = Run.Combat.Pair->Hub;
        const auto& Ride = Run.Combat.Pair->Ride;
        Fields(Ride.Id, Ride.Head.X, Ride.Head.Z, Ride.Lean);
        Fields(Hub.X, Hub.Z, Hub.Angle, Hub.Presence, Hub.Age, Hub.Heard, Hub.Buffer);
        for (const auto& F : Run.Combat.Foes) Fields(F.Spared, F.Wisp, F.Radius, F.Speed, F.Wounds, F.Cooldown, F.Circle, F.CircleLeft);
        for (const auto& B : Run.Combat.Pair->Blades) Fields(B.Bearing);
        std::cout << ' ';
        Snapshot(Run.Combat);
        if (Alter && I == 254) return Run.Combat.Hero.Act == Action::Dash ? 0 : 8;
    }
    return Choice >= 0 || Practice || Reader.Exhausted() ? 0 : 7;
}

int main(int Argc, char** Argv)
{
    if (Argc == 3 && std::string_view(Argv[2]) == "--exercise") return Replay(Argv[1], false, false, -1, true);
    if (Argc == 3 && std::string_view(Argv[2]) == "--complete") return Replay(Argv[1], false, true);
    if (Argc == 3)
    {
        const std::string_view Flag(Argv[2]);
        if (Flag == "--practice") return Replay(Argv[1], false, false, -1, false, true);
        if (Flag.size() == 8 && Flag.starts_with("--gift=") && Flag[7] >= '0' && Flag[7] <= '7')
            return Replay(Argv[1], false, false, Flag[7] - '0');
    }
    if (Argc == 2) return Replay(Argv[1], false);
    if (Argc == 3 && std::string_view(Argv[2]) == "--dash-at-contact") return Replay(Argv[1], true);
    if (Argc != 1) return 9;
    if (!Edges()) return 3;
    std::uint32_t Seed;
    Direction A, B;
    bool Auto, WithPair;
    int Mirror, Gale, Thunder;
    if (!(std::cin >> Seed >> A.X >> A.Z >> B.X >> B.Z >> Auto >> WithPair >> Mirror >> Gale >> Thunder)) return 1;
    for (int Level : {Mirror, Gale, Thunder}) if (Level < 0 || Level > 3) return 1;
    std::vector<Input> Commands;
    Input Next;
    while (std::cin >> Next.X >> Next.Z >> Next.Keys) Commands.push_back(Next);
    PondRound Round;
    std::cout << std::setprecision(17);
    for (int Trial = 0; Trial < 2; ++Trial)
    {
        Round.Restart(Seed, A, B, Auto, WithPair);
        Round.Gifts.Levels[SpringOffer::Mirror] = Mirror;
        Round.Gifts.Levels[SpringOffer::Gale] = Gale;
        Round.Gifts.Levels[SpringOffer::Thunder] = Thunder;
        for (const auto& Command : Commands)
        {
            Round.Step(Command);
            Snapshot(Round);
        }
        if (Round.State == RoundState::Playing) continue;
        const int End = Round.Tick, Count = Round.Collected;
        for (int J = 0; J < 100; ++J)
        {
            Round.Step({0, 0, Slash});
            if (Round.Tick != End || Round.Collected != Count || !Round.Events.empty()) return 2;
        }
    }
}
