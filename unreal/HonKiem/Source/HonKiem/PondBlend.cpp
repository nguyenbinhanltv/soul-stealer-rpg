#include "PondBlend.h"
#include "PondPose.h"

namespace
{
constexpr double SwingCap = 1.5;
constexpr double DriftCap = 25.0;
constexpr double Glance = 1.0 / 120.0;

FVector TurnFrom(const FQuat& From, const FQuat& To)
{
    const FQuat Step = To * From.Inverse();
    const double Side = Step.W < 0 ? -1.0 : 1.0;
    const FVector V = FVector(Step.X, Step.Y, Step.Z) * Side;
    const double S = V.Length();
    return V * (S > 1e-6 ? 2.0 * FMath::Atan2(S, Step.W * Side) / S : 2.0);
}

FQuat TurnBy(const FQuat& Q, const FVector& V)
{
    const double Length = V.Length();
    return Length < 1e-6 ? Q : FQuat(V / Length, Length) * Q;
}

FVector Hold(FVector Speed, const FVector& Way, double Most)
{
    const double Small = Most == DriftCap ? 1.e-5 : 1.e-9;
    const double Share = FVector::DotProduct(Speed, Way) / FMath::Max(Small, Way.SquaredLength());
    if (Share > 3) Speed += Way * (3.0 - Share);
    return Speed.GetClampedToMaxSize(Most);
}
}

void FPondBlend::FJoint::Start(const FTransform& Goal, const FTransform& Near, bool Action,
                              double Before, double After)
{
    From = Shown;
    Way = Goal.GetLocation() - Shown.GetLocation();
    Growth = Goal.GetScale3D() - Shown.GetScale3D();
    if (Action)
    {
        Turn = TurnFrom(Shown.GetRotation(), Goal.GetRotation());
        Drift = Hold((Shown.GetLocation() - Previous.GetLocation()) * Before, Way, DriftCap);
        Swing = Hold(TurnFrom(Previous.GetRotation(), Shown.GetRotation()) * Before, Turn, SwingCap);
        Landing = ((Goal.GetLocation() - Near.GetLocation()) * After).GetClampedToMaxSize(DriftCap);
        Arrival = (TurnFrom(Near.GetRotation(), Goal.GetRotation()) * After).GetClampedToMaxSize(2 * SwingCap);
        return;
    }
    Turn = -TurnFrom(Goal.GetRotation(), Shown.GetRotation());
    Drift = Hold((Near.GetLocation() - Previous.GetLocation() - Way) * Before, Way, DriftCap);
    Swing = Turn.Length() > 2.6 ? FVector::ZeroVector :
        Hold((TurnFrom(Near.GetRotation(), Previous.GetRotation()) + Turn) * -Before, Turn, SwingCap);
    Landing = Arrival = FVector::ZeroVector;
}

void FPondBlend::FJoint::Interpolate(FTransform& Bone, bool Action, double U) const
{
    if (Action) Bone = From;
    const double Left = (1 - U) * (1 - U);
    const double Share = Action ? U * U * (3 - 2 * U) : -Left * (1 + 2 * U);
    const double A = Left * U, B = U * U * (U - 1);
    Bone.AddToTranslation(Way * Share + Drift * A + Landing * B);
    Bone.SetRotation(TurnBy(Bone.GetRotation(), Turn * Share + Swing * A + Arrival * B).GetNormalized());
    Bone.SetScale3D(Bone.GetScale3D() + Growth * Share);
}

FQuat FPondBlend::FLead::Above(const TArray<FTransform>& Pose) const
{
    FQuat Q = FQuat::Identity;
    for (int32 I : Chain) Q *= Pose[I].GetRotation();
    return Q.GetNormalized();
}

FQuat FPondBlend::FLead::Read(const TArray<FTransform>& Pose) const
{
    return (Above(Pose) * Pose[Hand].GetRotation()).GetNormalized();
}

void FPondBlend::FLead::Start(const TArray<FTransform>& Goal, const TArray<FTransform>& Near,
                              double Before, double After)
{
    From = Shown;
    const auto Target = Read(Goal);
    const FVector Begin = From.RotateVector(Along);
    const FVector End = Target.RotateVector(Along);
    Arc = FVector::CrossProduct(Begin, End);
    const double S = Arc.Length();
    Arc *= S > 1.e-6 ? FMath::Atan2(S, FVector::DotProduct(Begin, End)) / S : 0;
    Roll = FVector::DotProduct(TurnFrom(TurnBy(From, Arc), Target), End);
    Swing = (TurnFrom(Previous, Shown) * Before).GetClampedToMaxSize(SwingCap);
    Arrival = (TurnFrom(Read(Near), Target) * After).GetClampedToMaxSize(2 * SwingCap);
}

void FPondBlend::FLead::Interpolate(TArray<FTransform>& Pose, double U) const
{
    const double Share = U * U * (3 - 2 * U);
    FQuat Q = TurnBy(From, Arc * Share);
    Q = TurnBy(Q, Q.RotateVector(Along) * (Roll * Share));
    Q = TurnBy(Q, Swing * (U * (1 - U) * (1 - U)) + Arrival * (U * U * (U - 1)));
    Pose[Hand].SetRotation((Above(Pose).Inverse() * Q).GetNormalized());
}

bool FPondBlend::Setup(FPondPose& Body, bool bSplit)
{
    *this = FPondBlend();
    Rig = &Body;
    Local = Body.BindPose();
    Joints.SetNum(Local.Num());
    if (bSplit)
    {
        Hips = Body.IndexOf(TEXT("hips"));
        Spine = Body.IndexOf(TEXT("spine"));
        Lead.Hand = Body.IndexOf(TEXT("hand_R"));
        const int32 Tip = Body.IndexOf(TEXT("socket_blade_tip"));
        if (Hips < 0 || Spine < 0 || Lead.Hand < 0 || Tip < 0 || Body.Parent(Spine) != Hips) return false;
        Lead.Along = Local[Tip].GetLocation().GetSafeNormal();
        if (Lead.Along.IsNearlyZero()) return false;
        for (int32 I = Body.Parent(Lead.Hand); I >= 0; I = Body.Parent(I))
        {
            Lead.Chain.Insert(I, 0);
            if (I == Spine) break;
        }
        if (Lead.Chain.IsEmpty() || Lead.Chain[0] != Spine) return false;
    }
    for (int32 I = 0; I < Local.Num(); ++I)
    {
        int32 Slot = 0;
        for (int32 K = I; K >= 0; K = Body.Parent(K))
        {
            if (K == Spine) { Slot = 1; break; }
        }
        Layers[Slot].Indices.Add(I);
        Joints[I].Previous = Joints[I].Shown = Local[I];
    }
    return true;
}

bool FPondBlend::Sample(int32 Slot, FName Name, double Time, TArray<FTransform>& Result)
{
    if (!Rig->Sample(Name, Time, Result)) return false;
    // Torso turns independently of the hips. Restore this relative rotation after blending.
    if (Slot == 1)
        Result[Spine].SetRotation((Result[Hips].GetRotation() * Result[Spine].GetRotation()).GetNormalized());
    return true;
}

bool FPondBlend::Layer(int32 Slot, FName Name, double Seconds, double Dt, double Fade, double Pace, bool Again)
{
    if (!Rig || Slot < 0 || Slot > 1 || Layers[Slot].Indices.IsEmpty() || Dt < 0) return false;
    auto& State = Layers[Slot];
    if (State.Playing != Name || Again)
    {
        State.Fade = State.Playing.IsNone() ? 0 : Fade;
        State.Age = 0;
        State.Playing = Name;
        State.Action = Pace > 0;
        if (State.Fade > 0)
        {
            const double At = State.Action ? Seconds + (Fade - Dt) * Pace : Seconds - Dt;
            const double Near = At - (State.Action ? Glance * Pace : Last);
            if (!Sample(Slot, Name, At, Goal) || !Sample(Slot, Name, Near, Scratch)) return false;
            const double Before = Last > 0 && (State.Action || Dt > 0) ? Fade / Last : 0;
            const double After = Fade / Glance;
            for (int32 I : State.Indices)
                Joints[I].Start(Goal[I], Scratch[I], State.Action, Before, After);
            if (Slot == 1 && State.Action) Lead.Start(Goal, Scratch, Before, After);
        }
    }
    if (!Sample(Slot, Name, Seconds, Scratch)) return false;
    State.Age += Dt;
    const bool Blending = State.Age < State.Fade;
    const double U = Blending ? State.Age / State.Fade : 1.0;
    for (int32 I : State.Indices)
    {
        Local[I] = Scratch[I];
        if (Blending) Joints[I].Interpolate(Local[I], State.Action, U);
    }
    if (Blending && Slot == 1 && State.Action) Lead.Interpolate(Local, U);
    return true;
}

void FPondBlend::Finish(double Dt)
{
    if (Dt <= 0) return;
    for (int32 I = 0; I < Local.Num(); ++I)
    {
        Joints[I].Previous = Joints[I].Shown;
        Joints[I].Shown = Local[I];
    }
    if (Lead.Hand >= 0)
    {
        Lead.Previous = Lead.Shown;
        Lead.Shown = Lead.Read(Local);
    }
    Last = Dt;
}
