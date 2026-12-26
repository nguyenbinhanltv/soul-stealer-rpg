#pragma once

#include "CoreMinimal.h"

class FPondPose;

// Same local-space transition as src/render/actors/motion.ts.
// Velocities are displacements over a fade. All distances here are centimetres.
class FPondBlend
{
public:
    bool Setup(FPondPose& Body, bool bSplit);
    bool Layer(int32 Slot, FName Name, double Seconds, double Dt,
               double Fade, double Pace, bool Again);
    void Finish(double Dt);
    TArray<FTransform> Local;

private:
    struct FJoint
    {
        FTransform Previous, Shown, From;
        FVector Way, Growth, Drift, Landing, Turn, Swing, Arrival;
        void Start(const FTransform& Goal, const FTransform& Near, bool Action, double Before, double After);
        void Interpolate(FTransform& Bone, bool Action, double U) const;
    };
    struct FLayer
    {
        TArray<int32> Indices;
        FName Playing;
        double Age = 0, Fade = 0;
        bool Action = false;
    };

    // Resolve the shortest arc at the tip, then the remaining roll around the blade.
    struct FLead
    {
        int32 Hand = INDEX_NONE;
        TArray<int32> Chain;
        FQuat Previous = FQuat::Identity, Shown = FQuat::Identity, From;
        FVector Along, Arc, Swing, Arrival;
        double Roll = 0;

        FQuat Above(const TArray<FTransform>& Pose) const;
        FQuat Read(const TArray<FTransform>& Pose) const;
        void Start(const TArray<FTransform>& Goal, const TArray<FTransform>& Near, double Before, double After);
        void Interpolate(TArray<FTransform>& Pose, double U) const;
    } Lead;

    bool Sample(int32 Slot, FName Name, double Time, TArray<FTransform>& Result);
    FLayer Layers[2];
    FPondPose* Rig = nullptr;
    TArray<FJoint> Joints;
    TArray<FTransform> Scratch, Goal;
    int32 Hips = INDEX_NONE, Spine = INDEX_NONE;
    double Last = 0;
};
