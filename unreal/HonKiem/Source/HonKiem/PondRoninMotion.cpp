#include "PondRoninMotion.h"
#include "PondPose.h"

namespace
{
struct FMotionStyle
{
    double Fade;
    bool Loop = false;
    bool Layered = false;
    bool Timed = false;
};

const FMotionStyle* RoninStyleFor(FName Clip)
{
    static const TMap<FName, FMotionStyle> List = {
        {TEXT("title"), {0.45, true}}, {TEXT("idle"), {0.26, true}}, {TEXT("run"), {0.15, true}},
        {TEXT("prowl"), {0.20, true}}, {TEXT("ride"), {0.14, true}},
        {TEXT("slash_1"), {0.07, false, true, true}}, {TEXT("slash_2"), {0.07, false, true, true}},
        {TEXT("slash_3"), {0.08, false, true, true}}, {TEXT("thrust"), {0.06, false, true, true}},
        {TEXT("whirl"), {0.06, false, true, true}}, {TEXT("rise"), {0.07, false, true, true}},
        {TEXT("dash"), {0.06, false, false, true}}, {TEXT("cast"), {0.08, false, true, true}},
        {TEXT("point"), {0.12, true, true}}, {TEXT("point_home"), {0.12, true, true}},
        {TEXT("recall"), {0.08, false, true, true}}, {TEXT("hurt"), {0.05, false, true, true}},
        {TEXT("death"), {0.10}}, {TEXT("iai_windup"), {0.12}}, {TEXT("iai"), {0.03, false, false, true}},
        {TEXT("issen"), {0.05, false, false, true}}, {TEXT("myriad"), {0.12, false, false, true}},
        {TEXT("awaken"), {0.12}}, {TEXT("sheathe"), {0.14}}, {TEXT("poised"), {0.14, true, true}},
        {TEXT("draw"), {0.04, false, true, true}}, {TEXT("guard"), {0.03, false, true, true}},
        {TEXT("parry_1"), {0.02, false, true, true}}, {TEXT("parry_2"), {0.02, false, true, true}},
        {TEXT("bear"), {0.03, false, true, true}}
    };
    return List.Find(Clip);
}

double DampHeading(double From, double To, double Rate, double Dt)
{
    return From + FMath::UnwindRadians(To - From) * (1 - FMath::Exp(-Rate * Dt));
}

bool IsGait(FName Clip) { return Clip == TEXT("run") || Clip == TEXT("prowl"); }
}

bool FPondRoninMotion::Setup(FPondPose& InBody)
{
    *this = FPondRoninMotion();
    Rig = &InBody;
    if (!Blend.Setup(InBody, true)) return false;
    for (const auto& Row : Rig->Sequences) if (!RoninStyleFor(Row.Key)) return false;
    Hips = Rig->IndexOf(TEXT("hips"));
    Spine = Rig->IndexOf(TEXT("spine"));
    Neck = Rig->IndexOf(TEXT("neck"));
    Head = Rig->IndexOf(TEXT("head"));
    Feet[0] = Rig->IndexOf(TEXT("toes_L"));
    Feet[1] = Rig->IndexOf(TEXT("toes_R"));
    if (Neck < 0 || Head < 0 || Feet[0] < 0 || Feet[1] < 0) return false;
    for (int32 I = 0; I < 2; ++I) Height[I] = FootHeight(Feet[I]);
    return true;
}

void FPondRoninMotion::Settle()
{
    UsedX = UsedZ = LeanX = LeanZ = LegYaw = Gaze = 0;
}

double FPondRoninMotion::FootHeight(int32 Index) const
{
    FVector P = FVector::ZeroVector;
    for (int32 I = Index; I >= 0; I = Rig->Parent(I))
        P = Blend.Local[I].TransformPositionNoScale(P);
    return P.Z;
}

void FPondRoninMotion::Turn(int32 Index, const FQuat& Rotation)
{
    FQuat Above = FQuat::Identity;
    for (int32 I = Rig->Parent(Index); I >= 0; I = Rig->Parent(I))
        Above = Blend.Local[I].GetRotation() * Above;
    auto& Joint = Blend.Local[Index];
    Joint.SetRotation((Above.Inverse() * Rotation * Above * Joint.GetRotation()).GetNormalized());
}

void FPondRoninMotion::Lean(double Dt, const FPondAct& Act, double Facing)
{
    const double Share = 1 - FMath::Exp(-7 * Dt);
    UsedX += (Act.Vx - UsedX) * Share;
    UsedZ += (Act.Vz - UsedZ) * Share;
    const double X = Act.Vx - UsedX, Z = Act.Vz - UsedZ;
    const bool Fixed = Torso == TEXT("dash") || Torso == TEXT("ride") || Torso == TEXT("iai") ||
        Torso == TEXT("issen") || Torso == TEXT("myriad") || Torso == TEXT("death");
    const double Wanted = Fixed ? 0 : FMath::Min(0.034, 0.24 / FMath::Max(0.001, FMath::Sqrt(X * X + Z * Z)));
    const double Ease = 1 - FMath::Exp(-15 * Dt);
    LeanX += (X * Wanted - LeanX) * Ease;
    LeanZ += (Z * Wanted - LeanZ) * Ease;
    const double Angle = FMath::Sqrt(LeanX * LeanX + LeanZ * LeanZ);
    if (Angle < 0.0001) return;
    const double S = FMath::Sin(Facing), C = FMath::Cos(Facing);
    const FVector Axis(-LeanX * S - LeanZ * C, LeanX * C - LeanZ * S, 0);
    Turn(Spine, FQuat(Axis / Angle, Angle));
}

bool FPondRoninMotion::Update(double Dt, const FPondAct& Act, double Facing, double Moved)
{
    const FMotionStyle* Upper = RoninStyleFor(Act.Clip);
    if (!Rig || !Upper || Dt < 0) return false;
    Running = FMath::Sqrt(Act.Vx * Act.Vx + Act.Vz * Act.Vz) > (Running ? 0.7 : 1.2);
    double Aside = FMath::UnwindRadians(FMath::Atan2(Act.Vx, Act.Vz) - Facing);
    Backwards = Running && FMath::Abs(Aside) > (Backwards ? 1.75 : 2.1);
    if (Backwards) Aside = FMath::UnwindRadians(Aside - UE_DOUBLE_PI);
    LegYaw = DampHeading(LegYaw, Running && IsGait(Legs) ? FMath::Clamp(Aside, -1.2, 1.2) : 0, 16, Dt);
    Rest += Dt;
    // strideOf() on the pinned ronin, two toes at 40 samples per loop.
    const double Stride = Act.Prowl ? 1.8128305602767476 : 3.368284699509372;
    Cycle += (Backwards ? -Moved : Moved) / Stride;
    Cycle -= FMath::FloorToDouble(Cycle);
    const FName Gait = Act.Prowl ? TEXT("prowl") : TEXT("run");
    const bool Moving = Running && (Upper->Layered || (Act.Prowl && Act.Clip == TEXT("idle")));
    const FName Lower = !Act.Legs.IsNone() ? Act.Legs : Moving ? Gait : Act.Clip;

    auto Play = [&](int32 Slot, FName Name, bool Again) {
        const auto* Rule = RoninStyleFor(Name);
        const double Length = Rig->Duration(Name);
        if (!Rule || Length <= 0) return false;
        const double Time = !Rule->Loop ? Act.Progress * Length :
            IsGait(Name) ? Cycle * Length : FMath::Fmod(Rest, Length);
        const double Pace = Act.Steady && Act.Duration > 0 && !Rule->Loop ? Length / Act.Duration : 0;
        const double Fade = Torso == TEXT("death") ? 0 : Torso == TEXT("title") ? 0.45 :
            Rule->Timed ? FMath::Min(Rule->Fade, Act.Duration * 0.3) : Rule->Fade;
        return Blend.Layer(Slot, Name, Time, Dt, Fade, Pace, Again);
    };
    if (!Play(1, Act.Clip, Act.Again) || !Play(0, Lower, Act.Again && Lower != Gait)) return false;
    Legs = Lower;
    Torso = Act.Clip;
    Blend.Finish(Dt);
    Turn(Hips, FQuat(FVector::UpVector, -LegYaw));
    auto& Back = Blend.Local[Spine];
    Back.SetRotation((Blend.Local[Hips].GetRotation().Inverse() * Back.GetRotation()).GetNormalized());
    const double Sunk = FMath::Min(FootHeight(Feet[0]) - Height[0], FootHeight(Feet[1]) - Height[1]);
    if (Sunk < -1) Blend.Local[Hips].AddToTranslation(FVector(0, 0, -1 - Sunk));
    Lean(Dt, Act, Facing);
    const bool Free = Torso == TEXT("idle") || Torso == TEXT("run") || Torso == TEXT("ride") ||
        Torso == TEXT("cast") || Torso == TEXT("point") || Torso == TEXT("recall");
    Gaze = DampHeading(Gaze, Free ? FMath::Clamp(Act.Gaze, -0.8, 0.8) : 0, 9, Dt);
    Turn(Neck, FQuat(FVector::UpVector, -Gaze * 0.4));
    Turn(Head, FQuat(FVector::UpVector, -Gaze * 0.6));
    return Rig->Display(Blend.Local);
}
