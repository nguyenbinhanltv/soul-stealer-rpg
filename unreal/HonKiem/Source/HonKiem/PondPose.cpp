#include "PondPose.h"

#include "Animation/AnimationPoseData.h"
#include "Animation/AnimSequence.h"
#include "Animation/AttributesRuntime.h"
#include "BonePose.h"
#include "Components/PoseableMeshComponent.h"
#include "Engine/SkeletalMesh.h"

bool FPondPose::Bind(UPoseableMeshComponent* Model, const FString& Prefix,
                     const TMap<FString, TObjectPtr<UAnimSequence>>& Bank)
{
    auto* Asset = Model ? Cast<USkeletalMesh>(Model->GetSkinnedAsset()) : nullptr;
    if (!Asset || !Model->IsRegistered() || !Asset->GetSkeleton()) return false;
    Mesh = Model;
    Hierarchy = &Asset->GetRefSkeleton();
    const int32 Count = Hierarchy->GetNum();
    if (Count <= 0 || Count != Mesh->GetNumBones()) return false;
    TArray<FBoneIndexType> All;
    // Keep the authored order, including every unused socket and helper.
    for (int32 I = 0; I < Count; ++I) All.Add(static_cast<FBoneIndexType>(I));
    Required.InitializeTo(All, UE::Anim::FCurveFilterSettings(), *Asset);
    Sequences.Reset();
    for (const auto& Row : Bank)
    {
        if (!Row.Key.StartsWith(Prefix)) continue;
        auto* Clip = Row.Value.Get();
        const FName Name(*Row.Key.RightChop(Prefix.Len()));
        if (!Clip || Asset->GetSkeleton() != Clip->GetSkeleton() || Sequences.Contains(Name)) return false;
        Sequences.Add(Name, Clip);
    }
    return !Sequences.IsEmpty() && Seek(TEXT("idle"), 0);
}

double FPondPose::Duration(FName Name) const
{
    const auto* Sequence = Sequences.FindRef(Name);
    return Sequence ? Sequence->GetPlayLength() : 0;
}

const TArray<FTransform>& FPondPose::BindPose() const
{
    return Hierarchy->GetRefBonePose();
}

int32 FPondPose::Parent(int32 Index) const
{
    return Hierarchy->GetParentIndex(Index);
}

int32 FPondPose::IndexOf(FName Name) const
{
    return Hierarchy->FindBoneIndex(Name);
}

bool FPondPose::Sample(FName Name, double Time, TArray<FTransform>& Target) const
{
    const auto* Sequence = Sequences.FindRef(Name);
    if (!Sequence || !FMath::IsFinite(Time)) return false;
    FMemMark Mark(FMemStack::Get());
    FCompactPose Pose;
    Pose.SetBoneContainer(&Required);
    Pose.ResetToRefPose();
    FBlendedCurve Curve;
    Curve.InitFrom(Required);
    UE::Anim::FStackAttributeContainer Attributes;
    FAnimationPoseData Data(Pose, Curve, Attributes);
    const FAnimExtractContext Context(FMath::Clamp(Time, 0.0, static_cast<double>(Sequence->GetPlayLength())));
    Sequence->GetAnimationPose(Data, Context);
    if (Pose.GetNumBones() != Hierarchy->GetNum()) return false;
    Target.SetNumUninitialized(Pose.GetNumBones());
    for (auto Index : Pose.ForEachBoneIndex())
    {
        const auto& Bone = Pose[Index];
        if (!Bone.IsValid()) return false;
        // Compressed sequence extraction may retain float normalization residuals.
        // Socket transforms multiply the chain again when evaluating attachments.
        Target[Index.GetInt()] = Bone;
        Target[Index.GetInt()].NormalizeRotation();
    }
    return true;
}

bool FPondPose::Display(const TArray<FTransform>& Local)
{
    if (Local.Num() != Mesh->BoneSpaceTransforms.Num()) return false;
    Mesh->BoneSpaceTransforms = Local;
    Mesh->MarkRefreshTransformDirty();
    Mesh->RefreshBoneTransforms();
    return true;
}

bool FPondPose::Seek(FName Name, double Time)
{
    return Sample(Name, Time, Work) && Display(Work);
}
