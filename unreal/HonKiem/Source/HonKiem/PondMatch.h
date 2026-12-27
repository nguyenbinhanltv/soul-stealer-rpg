#pragma once

#include "CoreMinimal.h"
#include "PondLens.h"
#include "PondRoninMotion.h"
#include "PondTouch.h"
#include "Sim/PondRound.h"
#include "Sim/PondDisplay.h"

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
};

class FPondMatch
{
public:
    hk::PondRound Round;
    FPondLens Lens;
    double DisplayAspect = 16.0 / 9.0;
    hk::CombatClock Clock;
    FPondTouch Touch;
    hk::PondInput Keys;
    hk::Stick Axis;
    uint16 Held = 0;
    TArray<FPondSignal> Cues;

    FPondPose* Hero = nullptr;
    TArray<FPondPose*> Foes;
    TFunction<FPondPose*()> MoreHusks;
    UStaticMeshComponent* Blades[2] = {};
    TArray<FPondActorView> Views;
    FPondRoninMotion Motion;
    FVector ActorLocation = FVector::ZeroVector;
    bool Paused = false, Precise = false, Intro = false;
    double EndSeconds = 0;
    hk::Frame Frame;
    bool Start(bool Automatic);
    bool Advance(double Dt, double NowMs, bool Demo);
    void ResetInput();

private:
    hk::PondDisplay FanView;
    double LastRoll[2] = {};
    FQuat Rotation[2] = {FQuat::Identity, FQuat::Identity};
    FVector Prior = FVector::ZeroVector;
    double Facing = 0, ActionAge = 0, LastAlpha = 0;
    void AdvanceStep(hk::Input Command, int32 Batch);
    bool DrawHero(double Dt);
    bool BindHusks();
    bool DrawHusks();
    void DrawBlades(double Dt);
};
