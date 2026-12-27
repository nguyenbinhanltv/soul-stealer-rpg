#include "PondScene.h"

#include "Components/InstancedStaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/StaticMesh.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"

bool APondScene::PlantTrees()
{
    const FString Source = FPaths::ProjectContentDir() / TEXT("PondGarden/Data/Garden.json");
    FString Text;
    TSharedPtr<FJsonObject> Garden;
    if (!FFileHelper::LoadFileToString(Text, *Source) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Garden) || !Garden ||
        Garden->GetStringField(TEXT("revision")) != TEXT("09d97f40b903b91ea73883817802f3e9f656b5d9"))
    {
        UE_LOG(LogTemp, Error, TEXT("Missing or incompatible PondGarden. Run scripts/ue5/garden.py --install."));
        return false;
    }
    const auto Meshes = Garden->GetObjectField(TEXT("meshes"));
    const auto& Rows = Garden->GetArrayField(TEXT("anchors"));
    if (!Meshes || Rows.Num() != 14) return false;
    // The original alternates tree variants. Colour variation is indexed within
    // each variant, so the matching trunk and crown share all three samples.
    for (int32 Kind = 0; Kind < 2; ++Kind)
    {
        for (const bool Crown : {false, true})
        {
            const FString Name = FString(Crown ? TEXT("foliage_spring_") : TEXT("trunk_")) + (Kind ? TEXT("b") : TEXT("a"));
            const FString Path = Meshes->GetStringField(Name);
            if (Path != TEXT("/Game/PondGarden/Trees/trees/StaticMeshes/") + Name + TEXT(".") + Name) return false;
            auto* Mesh = LoadObject<UStaticMesh>(nullptr, *Path);
            if (!Mesh || !Mesh->GetMaterial(0)) return false;
            auto* Batch = NewObject<UInstancedStaticMeshComponent>(this);
            Batch->SetupAttachment(Arena);
            Batch->SetStaticMesh(Mesh);
            Batch->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Batch->SetGenerateOverlapEvents(false);
            Batch->SetCanEverAffectNavigation(false);
            Batch->SetNumCustomDataFloats(7);
            for (int32 I = Kind; I < Rows.Num(); I += 2)
            {
                const auto& Row = Rows[I]->AsArray();
                if (Row.Num() != 8) return false;
                const FVector At(Row[0]->AsNumber(), Row[2]->AsNumber(), Row[1]->AsNumber());
                const double Yaw = Row[3]->AsNumber();
                const double Scale = Row[4]->AsNumber();
                if (At.ContainsNaN() || !FMath::IsFinite(Yaw) || !(Scale > 0 && Scale < 10)) return false;
                const FQuat Rotation(FVector::UpVector, -Yaw);
                const int32 Index = Batch->AddInstance(FTransform(Rotation, At * 100, FVector(Scale)));
                const double Tint = Crown ? .22 : .15;
                const double Shade = 1 - Tint * Row[5]->AsNumber();
                const double C = FMath::Cos(Yaw), S = FMath::Sin(Yaw);
                // Sway is in tree-local metres before its instance transform.
                const float Data[] = {
                    float(Shade), float(Shade * (1 - Tint * .5 * Row[6]->AsNumber())),
                    float(Shade * (1 - Tint * .3 * Row[7]->AsNumber())), float(At.X * .7 + At.Y * .9),
                    float(Scale * (.86*C + .51*S)), float(Scale), float(Scale * (.51*C - .86*S))
                };
                if (!Batch->SetCustomData(Index, MakeArrayView(Data))) return false;
            }
            Batch->RegisterComponent();
            if (!Batch->IsRegistered() || Batch->GetInstanceCount() != 7) return false;
        }
    }
    UE_LOG(LogTemp, Display, TEXT("Pond garden: 14 trees, 4 batches"));
    return true;
}
