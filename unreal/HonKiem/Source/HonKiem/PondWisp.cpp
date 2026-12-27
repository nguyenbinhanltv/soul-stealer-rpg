#include "PondScene.h"
#include "PondPose.h"
#include "Animation/AnimSequence.h"
#include "Components/PoseableMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"

bool APondScene::LoadWisp()
{
    FString Text;
    TSharedPtr<FJsonObject> Bank;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("PondWisp/Data/Wisp.json"))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Bank) || !Bank ||
        Bank->GetStringField(TEXT("sha256")) != TEXT("3e8c33e19bbba1a61055274cedb5c918d8acc577cdd5bd8db46a8ad80093a544"))
        return false;
    const auto Objects = Bank->GetObjectField(TEXT("objects"));
    const auto Times = Bank->GetObjectField(TEXT("clips"));
    if (!Objects || !Times || Objects->Values.Num() != 9 || Times->Values.Num() != 8) return false;
    for (const auto& Row : Objects->Values)
    {
        const FString Path = Row.Value->AsString();
        if (!Path.StartsWith(TEXT("/Game/PondWisp/wisp/")) || Path.Contains(TEXT("..")) ||
            !Path.EndsWith(TEXT(".") + Row.Key)) return false;
        if (Row.Key == TEXT("wisp_body"))
        {
            WispModel = LoadObject<USkeletalMesh>(nullptr, *Path);
            if (!WispModel || WispModel->GetRefSkeleton().GetNum() != 27) return false;
            continue;
        }
        auto* Clip = LoadObject<UAnimSequence>(nullptr, *Path);
        if (!Clip || Clip->GetPlayLength() <= 0 ||
            FMath::Abs(Clip->GetPlayLength() - Times->GetNumberField(Row.Key)) > .00001) return false;
        WispClips.Add(TEXT("wisp/") + Row.Key, Clip);
    }
    return WispModel && WispClips.Num() == 8;
}

FPondPose* APondScene::AddWisp()
{
    if (!WispModel) return nullptr;
    auto* Mesh = NewObject<UPoseableMeshComponent>(this);
    Mesh->SetSkinnedAssetAndUpdate(WispModel);
    Mesh->SetupAttachment(Arena);
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Mesh->SetGenerateOverlapEvents(false);
    Mesh->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
    Mesh->RegisterComponent();
    if (!Mesh->IsRegistered()) return nullptr;
    auto Pose = MakeShared<FPondPose>();
    if (!Pose->Bind(Mesh, TEXT("wisp/"), WispClips)) return nullptr;
    Parts.Add(FString::Printf(TEXT("wisp%d"), Wisps.Num() + 1), Mesh);
    Wisps.Add(Pose);
    return Wisps.Last().Get();
}
