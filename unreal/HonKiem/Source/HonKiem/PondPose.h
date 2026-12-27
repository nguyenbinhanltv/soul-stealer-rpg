#pragma once

#include "CoreMinimal.h"
#include "BoneContainer.h"

class UPoseableMeshComponent;
class UAnimSequence;

// Local bone poses only. Gameplay owns time. No montages, notifies or root motion.
class FPondPose
{
public:
    bool Bind(UPoseableMeshComponent* Model, const FString& Prefix,
              const TMap<FString, TObjectPtr<UAnimSequence>>& Bank);
    double Duration(FName Name) const;
    bool Seek(FName Name, double Time);
    bool IsWisp() const { return Stretch != INDEX_NONE; }
    FTransform Placement = FTransform::Identity;
    FMatrix RenderMatrix(int32 Index) const;
    UPoseableMeshComponent* Mesh = nullptr;
    TMap<FName, UAnimSequence*> Sequences;

    bool Sample(FName Name, double Time, TArray<FTransform>& Target) const;
    bool Display(const TArray<FTransform>& Local);
    const TArray<FTransform>& BindPose() const;
    int32 Parent(int32 Index) const;
    int32 IndexOf(FName Name) const;

private:
    int32 Stretch = INDEX_NONE;
    FTransform Base = FTransform::Identity;
    FBoneContainer Required;
    const FReferenceSkeleton* Hierarchy = nullptr;
    TArray<FTransform> Work;
};
