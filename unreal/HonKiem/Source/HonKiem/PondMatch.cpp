#include "PondMatch.h"
#include "PondRibbons.h"
#include "PondPieces.h"
#include "PondPose.h"

#include "Components/PoseableMeshComponent.h"
#include "Components/StaticMeshComponent.h"

namespace
{
FVector Position(const hk::Body& B, double Height = 0) { return FVector(B.X, B.Z, Height) * 100; }
FVector ComponentVector(const hk::Point3& V) { return FVector(V.X, V.Z, V.Y); }
double DrawnAge(double Age, double Alpha) { return FMath::Max(0.0, Age - (1 - Alpha) * hk::TickSeconds); }
double Heading(double From, double To, double Rate, double Dt)
{
    return From + FMath::UnwindRadians(To - From) * (1 - FMath::Exp(-Rate * Dt));
}

FName HeroClip(const hk::Ronin& P, int32 Side)
{
    using hk::Action;
    if (P.Act == Action::Dead) return TEXT("death");
    if (P.Act == Action::Parry) return Side ? TEXT("parry_2") : TEXT("parry_1");
    if (P.Act == Action::Slash)
    {
        if (P.Sword.Drawn) return TEXT("draw");
        if (P.Sword.Combo == 0) return TEXT("slash_1");
        if (P.Sword.Combo == 1) return TEXT("slash_2");
        static const FName Finisher[] = {TEXT("slash_3"), TEXT("thrust"), TEXT("whirl"), TEXT("rise")};
        return Finisher[static_cast<int32>(P.Sword.Style)];
    }
    if (P.Act == Action::Pointing) return P.Home ? TEXT("point_home") : TEXT("point");
    if (P.Home) return TEXT("poised");
    switch (P.Act)
    {
    case Action::Run: return TEXT("run");
    case Action::Sheathe: return TEXT("sheathe");
    case Action::Recall: return TEXT("recall");
    case Action::Dash: return TEXT("dash");
    case Action::Hurt: return TEXT("hurt");
    case Action::Cast: return TEXT("cast");
    case Action::Calling: return TEXT("myriad");
    case Action::Guard: return TEXT("guard");
    case Action::Bear: return TEXT("bear");
    case Action::Ride: return TEXT("ride");
    default: return TEXT("idle");
    }
}

void ApplyPause(hk::CombatClock& Clock, const hk::PondEvent& Event)
{
    using hk::PondCue;
    switch (Event.Type)
    {
    case PondCue::Hit: if (Event.Critical) Clock.Freeze(0.045, 0); break;
    case PondCue::Killed: if (!Event.FromBlade()) Clock.Freeze(0.03 + 0.022, 1); break;
    case PondCue::Parry:
    case PondCue::Still: Clock.Freeze(0.1, 2); break;
    case PondCue::PlayerHit: Clock.Freeze(0.07, 1); break;
    case PondCue::Died: Clock.Freeze(0.25, 2); Clock.Crawl(1.1); break;
    default: break;
    }
}
}

void FPondMatch::ResetInput()
{
    Axis = {};
    Held = 0;
    Keys.Release();
    Touch.Clear();
}

bool FPondMatch::StartLocal(ELocalMode Mode, bool Automatic, const hk::SpringRun::Practice* Setup)
{
    FirstWave = Mode == ELocalMode::Spring;
    // The playable slice includes the ordeal after the second wave. Stop before
    // the next group can request a Kasa or Brute outside this roster.
    WaveLimit = FirstWave ? 2 : 1;
    bFinishOrdeal = FirstWave;
    return Start(Automatic, Setup);
}

bool FPondMatch::Start(bool Automatic, const hk::SpringRun::Practice* Setup)
{
    Intro = false;
    bRehearsing = Setup != nullptr;
    Title.reset();
    if (Ribbons) Ribbons->Clear();
    if (Pieces) Pieces->Clear();
    TitleRemainder = TitleElapsed = 0;
    if (FirstWave)
    {
        Session = hk::SpringRun(Setup ? Setup->Seed : 12345);
        Round.Hero.AutoSlash = Automatic;
        if (Setup && !Session.Rehearse(*Setup)) return false;
    }
    else Round.Restart(12345, {-1.8, 5}, {2.4, 6.5}, Automatic);
    Feeling = {};
    const auto LastView = Lens.Shot;
    const auto ClockTime = Lens.DisplayTime;
    Lens = {};
    Lens.Shot = LastView;
    Lens.DisplayTime = ClockTime;
    Frame = {};
    const auto Scale = Clock.ImpactScale;
    const bool Slow = Clock.SlowFinish;
    Clock = {};
    Clock.ImpactScale = Scale;
    Clock.SlowFinish = Slow;
    Cues.Reset();
    Paused = false;
    EndSeconds = LastAlpha = ActionAge = 0;
    ResetInput();
    Prior = ActorLocation = Position(Round.Hero.Pose);
    Facing = Round.Hero.Facing;
    if (!Hero || !Motion.Setup(*Hero)) return false;
    for (auto& Item : Flight) Item = {};
    for (auto& View : Views) View.Id = 0;
    FanView = {};
    if (!DrawBlades(0)) return false;
    // GameApp evaluates the title pose before the first update. Its 0.45 s
    // transition is visible even in a fresh offline run with no menu delay.
    FPondAct Opening;
    Opening.Clip = TEXT("title");
    Hero->Mesh->SetRelativeLocationAndRotation(ActorLocation, FQuat(FVector::UpVector, -Facing));
    return Motion.Update(0, Opening, Facing, 0) && DrawFoes();
}

bool FPondSignal::BindBlade(const hk::PondVolley& Fan)
{
    // These two events carry a blade ID, independent of its slot or family.
    for (const auto& Blade : Fan.Blades)
    {
        if (Blade.Id != Event.Foe) continue;
        Family = Blade.Kind;
        const auto& P = Blade.Pose.Place;
        At = FVector(P.X, P.Z, P.Y) * 100;
        return true;
    }
    return false;
}

void FPondMatch::AdvanceStep(hk::Input Command, int32 Batch)
{
    if (bRehearsing)
        PracticeSteps.Add({Round.Tick, Round.Hero.Act, Round.Watched, Command.Down(hk::Dash), Command.Down(hk::Slash)});
    Prior = Position(Round.Hero.Pose);
    const bool MoveFoes = Round.FoeTime.Since + 1 >= Round.FoeTime.Span;
    if (MoveFoes)
        for (auto& View : Views)
            for (const auto& Foe : Round.Foes)
                if (Foe.Id == View.Id) View.Previous = Position(Foe.Pose, Foe.Y);
    if (FirstWave)
    {
        Session.Step(Command);
        Feeling.Advance(Clock, Round.Events);
        if (Round.State == hk::RoundState::Playing && Session.Wave > WaveLimit &&
            (!bFinishOrdeal || Round.Storm.Phase == hk::SpringOrdeal::Stage::Clear))
            Round.State = hk::RoundState::Victory;
    }
    else Round.Step(Command);
    for (const auto& Event : Round.Events)
    {
        FVector At = Position(Round.Hero.Pose);
        double Direction = Round.Hero.Sword.Facing;
        for (const auto& Foe : Round.Foes)
        {
            if (Event.Foe != Foe.Id) continue;
            At = Position(Foe.Pose, Foe.Y);
            if (Event.Type == hk::PondCue::Claw) Direction = Foe.Facing;
        }
        FPondSignal Signal{Event, Round.Tick, Batch, At, Direction, Round.Hero.Duration};
        if (Event.Type == hk::PondCue::BladeLaunch || Event.Type == hk::PondCue::BladeImpact)
            if (!Round.Pair || !Signal.BindBlade(*Round.Pair)) continue;
        Cues.Add(Signal);
    }
}

bool FPondMatch::Advance(double Dt, double NowMs, bool Demo)
{
    Cues.Reset();
    PracticeSteps.Reset();
    PracticeFrameMs = 0;
    if (Paused) return true;
    if (Round.State != hk::RoundState::Playing)
    {
        EndSeconds += Dt;
        if (Round.State == hk::RoundState::Defeat && EndSeconds <= Hero->Duration(TEXT("death")) + 0.25 + Dt)
            return DrawHero(Dt);
        return true;
    }
    if (bRehearsing) PracticeFrameMs = NowMs;
    int32 Batch = 0;
    Frame = Clock.Advance(Dt, Round.FoeTime, [&]() {
        const int32 Next = Round.Tick + 1;
        if (Demo && (Next == 42 || Next == 49)) Keys.Press(hk::Volley, {}, NowMs);
        auto Command = Keys.Sample(Axis, Held, NowMs);
#if !UE_BUILD_SHIPPING
        if (FirstWave && Tape.IsValidIndex(Round.Tick)) Command = Tape[Round.Tick];
#endif
        AdvanceStep(Command, Batch++);
        return Round.State == hk::RoundState::Playing;
    });
    if (!FirstWave)
        for (const auto& Cue : Cues) ApplyPause(Clock, Cue.Event);
    const double DrawDt = FMath::Max(0.0, Frame.SimDt() + (Frame.Alpha - LastAlpha) * hk::TickSeconds);
    LastAlpha = Frame.Alpha;
    return DrawBlades(DrawDt) && DrawHero(DrawDt) && DrawFoes();
}

bool FPondMatch::DrawHero(double Dt)
{
    const auto& P = Round.Hero;
    const FVector At = FMath::Lerp(Prior, Position(P.Pose), Frame.Alpha);
    const double Moved = FVector::Dist(ActorLocation, At) * 0.01;
    ActorLocation = At;
    Facing = Heading(Facing, P.Facing, 24, Dt);
    Hero->Mesh->SetRelativeLocationAndRotation(At, FQuat(FVector::UpVector, -Facing));
    FPondAct Act;
    Act.Clip = HeroClip(P, Round.ParrySide);
    Act.Vx = P.Pose.VX;
    Act.Vz = P.Pose.VZ;
    if (P.Home && P.Act == hk::Action::Dash) Act.Legs = TEXT("dash");
    if (P.Home && P.Act == hk::Action::Ride) Act.Legs = TEXT("ride");
    if (P.Act == hk::Action::Slash && P.Sword.Combo == 2 && !P.Sword.Drawn)
    {
        const double Stride = P.Sword.Style == hk::Form::Thrust ? 0.6 : P.Sword.Style == hk::Form::Whirl ? 0.56 : 0;
        if (P.Age < P.Duration * Stride) Act.Legs = Act.Clip;
    }
    const bool Dead = P.Act == hk::Action::Dead;
    Act.Duration = Dead ? Hero->Duration(TEXT("death")) : P.Duration;
    const double Age = Dead ? FMath::Max(0.0, EndSeconds - 0.25) : DrawnAge(P.Age, Frame.Alpha);
    Act.Progress = Act.Duration > 0 ? FMath::Min(1.0, Age / Act.Duration) : 0;
    Act.Again = P.Duration > 0 && P.Age < ActionAge;
    ActionAge = P.Age;
    Act.Gaze = FMath::UnwindRadians(P.Facing - Facing);
    for (const auto& Foe : Round.Foes)
    {
        if (Foe.Id != Round.Target.Id) continue;
        const double Yaw = FMath::Atan2(Foe.Pose.X - At.X * 0.01, Foe.Pose.Z - At.Y * 0.01);
        const double Aside = FMath::UnwindRadians(Yaw - Facing);
        if (FMath::Abs(Aside) < 2.2) Act.Gaze = Aside * 0.7;
    }
    return Motion.Update(Dt, Act, Facing, Moved);
}

bool FPondMatch::ShowTitle(double Dt)
{
    // The title runs its own blade display and idle pose. Leave the prepared
    // match at tick zero, with the same actor IDs, RNG and attack clock.
    if (!Intro || !Paused || Round.Tick != 0) return false;
    if (!Title)
    {
        Title.emplace(Round.Hero);
        if (Pieces) Pieces->Clear();
        for (auto& Item : Flight) Item = {};
        FanView = {};
        for (auto* Foe : Foes) Foe->Mesh->SetVisibility(false, true);
    }
    TitleElapsed = FMath::Clamp(Dt, 0.0, 0.1);
    TitleRemainder += TitleElapsed;
    while (TitleRemainder >= hk::TickSeconds)
    {
        TitleRemainder -= hk::TickSeconds;
        Title->Step(Round.Hero);
    }
    FPondAct Opening;
    Opening.Clip = TEXT("title");
    return Motion.Update(TitleElapsed, Opening, Facing, 0) && DrawBlades(TitleElapsed);
}

std::span<const hk::PondBlade> FPondMatch::DrawnBlades() const
{
    if (Intro && Title) return Title->Blades;
    return Round.Pair->Blades;
}

bool FPondMatch::DrawBlades(double Dt)
{
    const auto Display = DrawnBlades();
    const double Alpha = Intro && Title ? TitleRemainder / hk::TickSeconds : Frame.Alpha;
    if (Display.size() > Capacity) return false;
    const int32 Count = static_cast<int32>(Display.size());
    // Surviving blades compact toward the front after merges. Carry their
    // roll and easing with the blade ID, not the index in the new fan.
    for (const auto& Blade : Display)
    {
        const int32 Slot = Blade.Slot;
        if (Slot < 0 || Slot >= Count || !Wear(Slot, Blades[Slot], Blade)) return false;
        Blades[Slot]->SetVisibility(true, true);
        if (Flight[Slot].Id == Blade.Id) continue;
        int32 Found = Slot + 1;
        while (Found < Capacity && Flight[Found].Id != Blade.Id) ++Found;
        Flight[Slot] = Found < Capacity ? Flight[Found] : FFlight{Blade.Id, Blade.Previous.Roll};
        FanView.Share[Slot] = Found < Capacity ? FanView.Share[Found] : -1;
    }
    for (int32 I = Count; I < Capacity; ++I)
    {
        Flight[I] = {};
        Blades[I]->SetVisibility(false, true);
    }
    // The web actor pass uses the previous camera, then advances the lens.
    FVector Eye, Look;
    double Bank;
    float Fov;
    Lens.Frame(DisplayAspect, Eye, Look, Bank, Fov);
    const auto Source = [](const FVector& V) { return hk::Point3{V.X, V.Z, V.Y}; };
    // Stage and BladeView see the preceding camera. The web title shot
    // has not snapped to the play shot yet on the first update.
    auto Camera = Source(Eye * 0.01);
    if (!Lens.Shot.Ready)
    {
        const double Flat = 8.2 * FMath::Cos(0.075);
        constexpr double Yaw = 0.42;
        Camera = {Flat * FMath::Sin(Yaw), 1.62 + 8.2 * FMath::Sin(0.075), Flat * FMath::Cos(Yaw)};
    }
    const FVector Bearer = FMath::Lerp(Prior, Position(Round.Hero.Pose), Alpha) * 0.01;
    FVector Right, Up, Ahead;
    Lens.Axes(DisplayAspect, Right, Up, Ahead);
    const hk::PondDisplay::CameraAxes Axes{Source(Right), Source(Up), Source(Ahead)};
    const auto Formation = Intro ? hk::SwordFan::Layout::Peacock : Round.Pair->Fan.Current;
    FanView.Advance(Dt, Round.Hero.Facing, FMath::Atan2(Camera.X - Bearer.X, Camera.Z - Bearer.Y), Formation);
    for (const auto& Blade : Display)
    {
        const auto& A = Blade.Previous;
        const auto& B = Blade.Pose;
        auto* Part = Blades[Blade.Slot];
        const FVector At = FMath::Lerp(ComponentVector(A.Place), ComponentVector(B.Place), Alpha);
        const FVector RawAxis = FMath::Lerp(ComponentVector(A.Axis), ComponentVector(B.Axis), Alpha)
            .GetSafeNormal(UE_DOUBLE_SMALL_NUMBER, FVector::UpVector);
        const bool Home = Blade.Phase == hk::BladePhase::Orbit;
        const auto Shown = FanView.Show(Blade.Slot, Home, Dt, Bearer.X, Bearer.Y, Source(At), Source(RawAxis));
        const FVector Axis = ComponentVector(Shown.Axis);
        auto& State = Flight[Blade.Slot];
        const bool MayHide = Home || Blade.Phase == hk::BladePhase::Aim;
        const bool Hides = !Intro && MayHide && std::any_of(Round.Foes.begin(), Round.Foes.end(),
            [&](const auto& Foe) {
                return Foe.Anim == hk::Gait::Windup &&
                       Axes.Covers(Shown, {Foe.Pose.X, Foe.Y, Foe.Pose.Z}, Foe.Wisp ? 1.9 : 1.6, Foe.Radius);
            });
        State.Thin = hk::PondDisplay::Thin(State.Thin, Hides, MayHide, Dt);
        auto& From = State.Rotation;
        const auto Turn = FQuat::FindBetweenNormals(From.RotateVector(FVector::UpVector), Axis);
        const double Roll = FMath::Lerp(A.Roll, B.Roll, Alpha);
        const double Change = Roll - State.Roll;
        State.Roll = Roll;
        From = (FQuat(Axis, -Change) * Turn * From).GetNormalized();
        if (Home)
        {
            const auto Edge = Source(From.RotateVector(FVector::ForwardVector));
            const double Correction = FanView.Settle(Shown, Edge, Camera, Roll, Dt);
            From = (FQuat(Axis, -Correction) * From).GetNormalized();
        }
        Part->SetRelativeTransform(FTransform(From, ComponentVector(Shown.Place) * 100, FVector(Shown.Scale * Blade.Scale())));
    }
    if (Pieces) Pieces->Show(*this, Dt);
    if (Ribbons) Ribbons->Show(*this, Camera, Dt, FanView.Yaw);
    return true;
}

bool FPondMatch::BindFoes()
{
    // A death pose owns its slot until the simulation removes the body.
    // Reuse the component, never the previous enemy's gait or blend history.
    for (int32 I = 0; I < Views.Num(); ++I)
    {
        auto& View = Views[I];
        if (!View.Id || !hk::PondLock{View.Id}.Find(Round.Foes))
        {
            View.Id = 0;
            Foes[I]->Mesh->SetVisibility(false, true);
        }
    }
    for (const auto& Foe : Round.Foes)
    {
        if (Views.ContainsByPredicate([&](const FPondActorView& V) { return V.Id == Foe.Id; })) continue;
        int32 I = 0;
        while (I < Views.Num() && (Views[I].Id != 0 || Foes[I]->IsWisp() != Foe.Wisp)) ++I;
        if (I == Views.Num()) I = INDEX_NONE;
        if (I == INDEX_NONE)
        {
            auto* Next = MoreFoes ? MoreFoes(Foe.Wisp) : nullptr;
            if (!Next) return false;
            I = Foes.Add(Next);
            Views.AddDefaulted();
        }
        auto& View = Views[I];
        View = {};
        View.Shown = View.Previous = Position(Foe.Pose, Foe.Y);
        View.Id = Foe.Id;
        View.Facing = Foe.Facing;
        View.Loop = FMath::Fmod(Foe.Id * 0.618, 1.0) * 10;
        View.Gait = FMath::Fmod(Foe.Id * 0.382, 1.0);
        if (!View.Motion.Setup(*Foes[I], false)) return false;
    }
    return true;
}

bool FPondMatch::DrawFoes()
{
    static const FName Names[] = {TEXT("spawn"), TEXT("idle"), TEXT("move"), TEXT("claw_windup"),
        TEXT("claw"), TEXT("idle"), TEXT("hurt"), TEXT("stagger"), TEXT("death")};
    static constexpr double Fades[] = {0, 0.2, 0.2, 0.1, 0.04, 0, 0.04, 0.07, 0.06};
    if (!BindFoes()) return false;
    const double Dt = Frame.FoeDt, Alpha = Frame.FoeAlpha;
    for (int32 I = 0; I < Views.Num(); ++I)
    {
        auto& View = Views[I];
        if (!View.Id) continue;
        auto& Body = *Foes[I];
        const auto* Foe = hk::PondLock{View.Id}.Find(Round.Foes);
        Body.Mesh->SetVisibility(Foe != nullptr, true);
        if (!Foe) continue;
        auto At = FMath::Lerp(View.Previous, Position(Foe->Pose, Foe->Y), Alpha);
        const double Moved = FVector::Dist2D(View.Shown, At) * 0.01;
        View.Shown = At;
        View.Loop += Dt;
        const double Pace = Foe->Wisp ? 2.4 : 3.9;
        View.Gait = FMath::Fmod(View.Gait + Moved / (Pace * Body.Duration(TEXT("move"))), 1.0);
        View.Facing = Heading(View.Facing, Foe->Facing, 14, Dt);
        const double S = FMath::Sin(View.Facing), C = FMath::Cos(View.Facing);
        const double Share = Foe->Thrown > 0 ? FMath::Min(1.0, DrawnAge(Foe->Thrown, Alpha) / 0.62) : 0;
        const double Smooth = Share * Share * Share * (Share * (Share * 6 - 15) + 10);
        const double Tumble = -2 * UE_DOUBLE_PI * FMath::Lerp(Share, Smooth, 0.4);
        const double Ahead = -80 * FMath::Sin(Tumble);
        At += FVector(S * Ahead, C * Ahead, 80 * (1 - FMath::Cos(Tumble)));
        const double Lean = Foe->Surging ? 0.55 / FMath::Max(6.0, Foe->PushSpeed()) : 0;
        const double Ease = 1 - FMath::Exp(-(Foe->Surging ? 26.0 : 9.0) * Dt);
        View.LeanX += (Foe->Life.Push.X * Lean - View.LeanX) * Ease;
        View.LeanZ += (Foe->Life.Push.Z * Lean - View.LeanZ) * Ease;
        const auto Q = FQuat(FVector::UpVector, -View.Facing) *
            FQuat(FVector::ForwardVector, -Tumble - View.LeanX * S - View.LeanZ * C) *
            FQuat(FVector::RightVector, View.LeanX * C - View.LeanZ * S);
        if (Body.IsWisp()) Body.Placement = FTransform(Q, At);
        else Body.Mesh->SetRelativeLocationAndRotation(At, Q);

        const auto Kind = static_cast<int32>(Foe->Anim);
        const FName Clip = Foe->Wisp && Foe->Anim == hk::Gait::Windup ? FName(TEXT("bolt_windup")) :
            Foe->Wisp && Foe->Anim == hk::Gait::Attack ? FName(TEXT("bolt")) : Names[Kind];
        const bool Loop = Clip == TEXT("idle") || Clip == TEXT("move");
        const double Duration = Body.Duration(Clip);
        const double Progress = Foe->Duration > 0 ? FMath::Min(1.0, DrawnAge(Foe->Age, Alpha) / Foe->Duration) : 0;
        const double Time = Clip == TEXT("idle") ? FMath::Fmod(View.Loop, Duration) :
            Clip == TEXT("move") ? View.Gait * Duration : Progress * Duration;
        const double Fade = Foe->Anim == hk::Gait::Recover ? Foe->Duration * 0.9 : Fades[Kind];
        if (!View.Motion.Layer(0, Clip, Time, Dt, Fade, 0, !Loop && Foe->Age < View.LastAge)) return false;
        View.LastAge = Foe->Age;
        View.Motion.Finish(Dt);
        if (!Body.Display(View.Motion.Local)) return false;
    }
    return true;
}
