#include "PondScene.h"
#include "PondPose.h"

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
}

bool APondScene::MeasurePoses()
{
    const FString Root = FPaths::ProjectSavedDir() / TEXT("Diagnostics") /
        (TEXT("Pose-") + FGuid::NewGuid().ToString());
    if (!IFileManager::Get().MakeDirectory(*Root, true)) return false;
    UE_LOG(LogTemp, Display, TEXT("Pond pose output %s"), *Root);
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
