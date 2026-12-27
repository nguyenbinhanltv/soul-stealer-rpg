#include "PondScene.h"
#include "PondPose.h"
#include "PondRoninMotion.h"
#include "Components/StaticMeshComponent.h"

#include "Components/PoseableMeshComponent.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

#if !UE_BUILD_SHIPPING
namespace
{
bool WriteFrame(FString& Lines, const FPondPose& Body, const TArray<FName>& Keys, FName Name, int32 Frame)
{
    Lines += FString::Printf(TEXT("[\"%s\",%d"), *Name.ToString(), Frame);
    for (const auto& Key : Keys)
    {
        if (!Body.Mesh->DoesSocketExist(Key)) return false;
        const auto Transform = Body.Mesh->GetSocketTransform(Key, RTS_Component);
        if (!Transform.IsValid()) return false;
        const auto P = Transform.GetTranslation();
        const auto Q = Transform.GetRotation();
        const auto S = Transform.GetScale3D();
        Lines += FString::Printf(TEXT(",[%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f]"),
            P.X, P.Y, P.Z, Q.X, Q.Y, Q.Z, Q.W, S.X, S.Y, S.Z);
    }
    Lines += TEXT("]\n");
    return true;
}

bool CheckMotion(FPondPose& Body, USceneComponent& Sword, const TArray<FName>& Keys,
                 const FString& Root, int32 Level)
{
    constexpr double Dt = 1.0 / 60.0;
    FPondRoninMotion Motion;
    if (!Motion.Setup(Body)) return false;
    struct FStep { FName Name; int32 Frames; double Duration = 0; };
    const FStep Steps[] = {
        {TEXT("idle"), 20}, {TEXT("run"), 30}, {TEXT("sheathe"), 66}, {TEXT("poised"), 6},
        {TEXT("draw"), 20}, {TEXT("slash_1"), 24, 0.4}, {TEXT("slash_2"), 24, 0.4},
        {TEXT("slash_3"), 32, 0.52}, {TEXT("slash_1"), 3, 0.4}, {TEXT("dash"), 12, 0.2},
        {TEXT("idle"), 24}
    };
    const FName Base(TEXT("socket_blade_base")), Tip(TEXT("socket_blade_tip")), Grip(TEXT("socket_hand_R"));
    auto Relative = [&](FName Name) {
        return Body.Mesh->GetSocketTransform(Name).GetRelativeTransform(Sword.GetComponentTransform());
    };
    const auto A = Relative(Base), B = Relative(Tip);
    auto* Rigid = CastChecked<UStaticMeshComponent>(&Sword);
    double OffsetCm = 0, OffsetDeg = 0, OffsetScale = 0;
    auto RigidError = [&](const FTransform& Expected, const FTransform& Actual) {
        OffsetCm = FMath::Max(OffsetCm, FVector::Dist(Expected.GetLocation(), Actual.GetLocation()));
        const FQuat Q = Expected.GetRotation(), R = Actual.GetRotation();
        const double Cosine = FMath::Abs(Q | R) / FMath::Sqrt(Q.SizeSquared() * R.SizeSquared());
        OffsetDeg = FMath::Max(OffsetDeg, FMath::RadiansToDegrees(2 * FMath::Acos(FMath::Clamp(Cosine, 0.0, 1.0))));
        OffsetScale = FMath::Max(OffsetScale, FVector::Dist(Expected.GetScale3D(), Actual.GetScale3D()));
    };
    auto Check = [&]() {
        if (Sword.GetAttachParent() != Body.Mesh || Sword.GetAttachSocketName() != Grip) return false;
        RigidError(A, Relative(Base));
        RigidError(B, Relative(Tip));
        int32 Weapons = 0;
        for (USceneComponent* Child : Body.Mesh->GetAttachChildren())
        {
            const auto* Part = Cast<UStaticMeshComponent>(Child);
            if (Part && Part->GetStaticMesh() == Rigid->GetStaticMesh()) ++Weapons;
        }
        return Weapons == 1;
    };
    FString Lines;
    int32 Tick = 0;
    for (const auto& Step : Steps)
    {
        FPondAct Act;
        Act.Clip = Step.Name;
        Act.Duration = Step.Duration > 0 ? Step.Duration : Body.Duration(Act.Clip);
        Act.Vz = Act.Clip == TEXT("run") ? 6.4 : 0;
        for (int32 I = 0; I < Step.Frames; ++I)
        {
            Act.Progress = FMath::Min(1.0, I * Dt / Act.Duration);
            ++Tick;
            if (!Motion.Update(Dt, Act, 0, Act.Vz * Dt) || !Check() || !WriteFrame(Lines, Body, Keys, Act.Clip, Tick))
            {
                UE_LOG(LogTemp, Error, TEXT("Pond transition failed at %d"), Tick);
                return false;
            }
        }
    }
    if (!Motion.Setup(Body)) return false;
    int32 CycleFrames = 0;
    for (int32 Cycle = 0; Cycle < 100; ++Cycle)
    {
        for (const FName Name : { FName(TEXT("draw")), FName(TEXT("sheathe")) })
        {
            FPondAct Act;
            Act.Clip = Name;
            Act.Duration = Body.Duration(Name);
            const int32 Frames = FMath::RoundToInt(Act.Duration * 60.0);
            for (int32 I = 0; I < Frames; ++I)
            {
                Act.Progress = static_cast<double>(I) / Frames;
                if (!Motion.Update(Dt, Act, 0, 0) || !Check()) return false;
                ++CycleFrames;
            }
        }
    }
    UE_LOG(LogTemp, Display, TEXT("Pond transitions %d, 100 draw-sheathe cycles %d frames"), Tick, CycleFrames);
    const auto File = Root / FString::Printf(TEXT("blends-%d.ndjson"), Level);
    UE_LOG(LogTemp, Display, TEXT("Pond blade relative max %.9f cm %.9f deg %.9f scale"), OffsetCm, OffsetDeg, OffsetScale);
    return FFileHelper::SaveStringToFile(Lines, *File, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM) &&
        Tick == 261 && CycleFrames == 10000 && OffsetCm <= 0.0001 && OffsetDeg <= 0.0001 && OffsetScale <= 0.0001;
}
}

static bool CheckWisp(FPondPose& Body, const FString& Root)
{
    const int32 Count = Body.Mesh->GetNumBones();
    const int32 Levels = Body.Mesh->GetNumLODs();
    if (Count != 27 || Levels <= 0 || !Body.IsWisp()) return false;
    Body.Placement = FTransform::Identity;
    for (int32 Level = 0; Level < Levels; ++Level)
    {
        Body.Mesh->SetForcedLOD(Level + 1);
        if (Body.Mesh->GetPredictedLODLevel() != Level) return false;
        FString Lines = TEXT("[");
        for (int32 I = 0; I < Count; ++I)
        {
            if (I) Lines += TEXT(",");
            Lines += FString::Printf(TEXT("\"%s\""), *Body.Mesh->GetBoneName(I).ToString());
        }
        Lines += TEXT("]\n");
        int32 Captured = 0;
        for (const auto& Row : Body.Sequences)
        {
            const int32 End = FMath::RoundToInt(60 * Body.Duration(Row.Key));
            for (int32 Frame = 0; Frame <= End; ++Frame)
            {
                if (!Body.Seek(Row.Key, Frame / 60.)) return false;
                Lines += FString::Printf(TEXT("[\"%s\",%d"), *Row.Key.ToString(), Frame);
                for (int32 I = 0; I < Count; ++I)
                {
                    const auto Full = Body.RenderMatrix(I);
                    if (Full.ContainsNaN()) return false;
                    for (int32 R = 0; R < 4; ++R)
                        for (int32 C = 0; C < 3; ++C) Lines += FString::Printf(TEXT(",%.10f"), Full.M[R][C]);
                }
                Lines += TEXT("]\n");
                ++Captured;
            }
        }
        const auto File = Root / FString::Printf(TEXT("wisp-%d.ndjson"), Level);
        if (Captured != 437 || !FFileHelper::SaveStringToFile(Lines, *File,
                FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)) return false;
        UE_LOG(LogTemp, Display, TEXT("Pond Wisp matrix LOD %d of %d samples %d"), Level, Levels, Captured);
    }
    Body.Mesh->SetForcedLOD(0);
    return true;
}

bool APondScene::MeasurePoses()
{
    const FString Root = FPaths::ProjectSavedDir() / TEXT("Diagnostics") /
        (TEXT("Pose-") + FGuid::NewGuid().ToString());
    if (!IFileManager::Get().MakeDirectory(*Root, true)) return false;
    UE_LOG(LogTemp, Display, TEXT("Pond pose output %s"), *Root);
    if (Wisps.Num() != 1 || !CheckWisp(*Wisps[0], Root)) return false;
    for (auto* Body : {HeroPose.Get(), HuskPose.Get()})
    {
        const bool Hero = Body == HeroPose.Get();
        const FString Id = Hero ? TEXT("ronin") : TEXT("husk");
        TArray<FName> Keys {TEXT("root"), TEXT("hand_R"), TEXT("hand_L")};
        if (Hero) Keys.Append({TEXT("socket_hand_R"), TEXT("socket_hand_L"), TEXT("socket_sheath"),
                               TEXT("socket_blade_base"), TEXT("socket_blade_tip")});
        const int32 Levels = Body->Mesh->GetNumLODs();
        if (Levels <= 0) return false;
        for (int32 Level = 0; Level < Levels; ++Level)
        {
            Body->Mesh->SetForcedLOD(Level + 1);
            // Do not attribute a component readback to a LOD that has not become active.
            if (Body->Mesh->GetPredictedLODLevel() != Level) return false;
            if (Hero && !CheckMotion(*Body, *Parts[TEXT("ronin_katana")], Keys, Root, Level)) return false;
            FString Lines;
            int32 Count = 0;
            for (const auto& Row : Body->Sequences)
            {
                const int32 End = FMath::RoundToInt(60 * Body->Duration(Row.Key));
                for (int32 I = 0; I <= End; ++I)
                {
                    if (!Body->Seek(Row.Key, I / 60.0) || !WriteFrame(Lines, *Body, Keys, Row.Key, I)) return false;
                    ++Count;
                }
            }
            const auto File = Root / FString::Printf(TEXT("%s-%d.ndjson"), *Id, Level);
            if (!FFileHelper::SaveStringToFile(Lines, *File, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)) return false;
            UE_LOG(LogTemp, Display, TEXT("Pond pose %s LOD %d of %d samples %d"), *Id, Level, Levels, Count);
        }
        Body->Mesh->SetForcedLOD(0);
    }
    return true;
}
#endif
