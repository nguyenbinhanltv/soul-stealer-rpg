#pragma once

#include "CoreMinimal.h"
#include "PondLens.h"
#include "PondRoninMotion.h"
#include "PondTouch.h"
#include "Sim/SpringRun.h"
#include "Sim/PondFeeling.h"
#include "Sim/PondDisplay.h"
#include "Sim/TitleFan.h"

class FPondPose;
class UStaticMeshComponent;

struct FPondActorView
{
    FVector Previous, Shown;
    double Facing = 0, LastAge = 0;
    double Loop = 0, Gait = 0;
    double LeanX = 0, LeanZ = 0;
    int32 Id = 0;
    FPondBlend Motion;
};

struct FPondSignal
{
    hk::PondEvent Event;
    int32 Tick;
    int32 Batch;
    FVector At;
    double Facing, Duration;
    hk::BladeKind Family = hk::BladeKind::Slash;
    bool BindBlade(const hk::PondVolley& Fan);
};

class FPondMatch
{
public:
    hk::SpringRun Session{12345};
    hk::PondRound& Round = Session.Combat;
    hk::PondFeeling Feeling;
    bool FirstWave = false;
    int32 WaveLimit = 1;
    bool bFinishOrdeal = false;
#if !UE_BUILD_SHIPPING
    TArray<hk::Input> Tape;
#endif
    FPondLens Lens;
    int32 Quality = 2;
    double ShakeScale = 1;
    bool Looks = true;
    bool Patterned = false, YellowWarnings = false;
    double DisplayAspect = 16.0 / 9.0;
    hk::CombatClock Clock;
    FPondTouch Touch;
    hk::PondInput Keys;
    hk::Stick Axis;
    uint16 Held = 0;
    TArray<FPondSignal> Cues;

    // PracticeStats observes the input and player *before* each simulation step,
    // even when several steps catch up in one render frame.
    struct FPracticeStep
    {
        int32 Tick;
        hk::Action Action;
        hk::PondRound::Forecast Threat;
        bool Dash, Slash;
    };
    bool bRehearsing = false;
    double PracticeFrameMs = 0;
    TArray<FPracticeStep, TInlineAllocator<hk::CombatClock::MaxSteps>> PracticeSteps;

    FPondPose* Hero = nullptr;
    TArray<FPondPose*> Foes;
    TFunction<FPondPose*(bool)> MoreFoes;
    static constexpr int32 Capacity = hk::PondDisplay::Capacity;
    UStaticMeshComponent* Blades[Capacity] = {};
    TFunction<bool(int32, UStaticMeshComponent*, const hk::PondBlade&)> Wear;
    TArray<FPondActorView> Views;
    TSharedPtr<class FPondRibbons> Ribbons;
    TSharedPtr<class FPondPieces> Pieces;
    FPondRoninMotion Motion;
    FVector ActorLocation = FVector::ZeroVector;
    bool Paused = false, Precise = false, Intro = false;
    double EndSeconds = 0;
    hk::Frame Frame;
    enum class ELocalMode { Title, Spring };
    bool StartLocal(ELocalMode Mode, bool Automatic, const hk::SpringRun::Practice* Setup = nullptr);
    bool Start(bool Automatic, const hk::SpringRun::Practice* Setup = nullptr);
    bool ShowTitle(double Dt);
    std::span<const hk::PondBlade> DrawnBlades() const;
    double TitleElapsed = 0;
    double Glare = 1;
    double BladeVeil(int32 Slot) const { return Flight[Slot].Thin; }
    double TitleAge() const { return Title ? Title->Time : 0; }
    bool Advance(double Dt, double NowMs, bool Demo);
    void ResetInput();

private:
    hk::PondDisplay FanView;
    std::optional<hk::TitleFan> Title;
    double TitleRemainder = 0;
    struct FFlight
    {
        int32 Id = 0;
        double Roll = 0;
        FQuat Rotation = FQuat::Identity;
        double Thin = 0;
    } Flight[Capacity];
    FVector Prior = FVector::ZeroVector;
    double Facing = 0, ActionAge = 0, LastAlpha = 0;
    void AdvanceStep(hk::Input Command, int32 Batch);
    bool DrawHero(double Dt);
    bool BindFoes();
    bool DrawFoes();
    bool DrawBlades(double Dt);
};
