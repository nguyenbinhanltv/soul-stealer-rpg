#pragma once

#include "PondBlend.h"

struct FPondAct
{
    FName Clip = TEXT("idle");
    FName Legs;
    double Progress = 0, Duration = 0;
    double Vx = 0, Vz = 0, Gaze = 0;
    bool Again = false, Steady = true, Prowl = false;
};

// Inputs follow src/render/actors/roninMotion.ts (seconds, metres, radians).
class FPondRoninMotion
{
public:
    bool Setup(FPondPose& InBody);
    bool Update(double Dt, const FPondAct& Act, double Facing, double Moved);
    void Settle();

private:
    FPondBlend Blend;
    FPondPose* Rig = nullptr;
    FName Legs, Torso;
    double Rest = 0, Cycle = 0, LegYaw = 0, Gaze = 0;
    double UsedX = 0, UsedZ = 0, LeanX = 0, LeanZ = 0;
    bool Running = false, Backwards = false;
    int32 Hips = -1, Spine = -1, Head = -1, Neck = -1;
    int32 Feet[2] = {};
    double Height[2] = {};

    double FootHeight(int32 Index) const;
    void Turn(int32 Index, const FQuat& Rotation);
    void Lean(double Dt, const FPondAct& Act, double Facing);
};
