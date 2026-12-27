#include "PondBambooView.h"
#include "PondMatch.h"
#include "PondPose.h"

#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/Actor.h"
#include "Materials/MaterialInterface.h"

namespace
{
FVector SourceVector(hk::Point3 V) { return {V.X, V.Z, V.Y}; }

FVector ChestProjection(const FPondMatch& Match)
{
    const auto* Hero = Match.Hero->Mesh;
    const auto Chest = Hero->GetSocketTransform(TEXT("socket_chest"))
        .GetRelativeTransform(Hero->GetAttachParent()->GetComponentTransform()).GetLocation();
    FVector Eye, Target, Right, Up, Forward;
    float Fov;
    double Bank;
    const double Aspect = Match.DisplayAspect;
    Match.Lens.Frame(Aspect, Eye, Target, Bank, Fov);
    Match.Lens.Axes(Aspect, Right, Up, Forward);
    const FVector Ray = Chest - Eye;
    const double Depth = FVector::DotProduct(Ray, Forward);
    if (Depth <= 0) return FVector::ZeroVector;
    const double HalfWidth = Depth * FMath::Tan(FMath::DegreesToRadians(double(Fov) * 0.5));
    return {FVector::DotProduct(Ray, Right) / HalfWidth + Match.Lens.Shot.Aside,
            FVector::DotProduct(Ray, Up) * Aspect / HalfWidth, Depth};
}
}

bool FPondBambooView::Setup(AActor* Owner, USceneComponent* Arena)
{
    auto Create = [&](const TCHAR* Name, bool Whole) -> UInstancedStaticMeshComponent* {
        const FString Path = FString::Printf(TEXT("/Game/PondGrove/Bamboo/grove/StaticMeshes/%s.%s"), Name, Name);
        auto* Asset = LoadObject<UStaticMesh>(nullptr, *Path);
        if (!Asset || !Asset->GetMaterial(0) || (Whole && Asset->GetMaterial(0)->GetBlendMode() != BLEND_Masked))
            return nullptr;
        auto* Batch = NewObject<UInstancedStaticMeshComponent>(Owner);
        Owner->AddInstanceComponent(Batch);
        Batch->SetupAttachment(Arena);
        Batch->SetStaticMesh(Asset);
        Batch->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Batch->SetGenerateOverlapEvents(false);
        Batch->SetCanEverAffectNavigation(false);
        Batch->SetNumCustomDataFloats(Whole ? 17 : 3);
        Batch->SetBoundsScale(Whole ? 1.6f : 1.f);
        Batch->RegisterComponent();
        return Batch->IsRegistered() ? Batch : nullptr;
    };
    Canes = Create(TEXT("bamboo_stalk"), true);
    Tips = Create(TEXT("bamboo_shoot"), false);
    return Canes && Tips;
}

void FPondBambooView::Draw(UInstancedStaticMeshComponent* Mesh, const std::vector<hk::PondBamboo::Part>& Parts,
                           double Time, const FVector& Sight, double Aspect)
{
    const int32 Count = static_cast<int32>(Parts.size());
    const bool Resize = Count != Mesh->GetInstanceCount();
    if (Resize) Mesh->ClearInstances();
    if (Parts.empty()) return;
    if (Mesh == Canes)
        Mesh->SetCustomPrimitiveDataVector4f(0, FVector4f(FVector3f(Sight), float(Aspect)));
    Instances.Reset(Count);
    for (const auto& P : Parts)
    {
        // Interchange mesh coordinates are X,Z,Y. Swap both rows and columns.
        FMatrix Basis = FMatrix::Identity;
        const FVector X = SourceVector(P.Right), Y = SourceVector(P.Back), Z = SourceVector(P.Up);
        const FVector At = SourceVector(P.Foot) * 100;
        Basis.SetAxes(&X, &Y, &Z, &At);
        Instances.Emplace(Basis);
    }
    if (Resize) Mesh->AddInstances(Instances, false, false, false);
    else Mesh->BatchUpdateInstancesTransforms(0, Instances, false, false, true);
    for (int32 I = 0; I < Count; ++I)
    {
        const auto& P = Parts[I];
        // Per-instance input layout shared with editor_grove.py.
        const float Data[] = {
            float(P.Plane.X), float(P.Plane.Y), float(P.Plane.Z), float(P.Along),
            float(P.Bend.X), float(P.Bend.Y), float(P.Bend.Z),
            float(P.Gone), float(P.Broken), float(P.Opens), float(P.Heat),
            float(P.Tint.X), float(P.Tint.Y), float(P.Tint.Z),
            float(Art.Wind), float(Time), float(P.Foot.X * .7 + P.Foot.Z * .9)};
        const float White[] = {1, 1, 1};
        if (Mesh == Canes) Mesh->SetCustomData(I, MakeArrayView(Data), false);
        else Mesh->SetCustomData(I, MakeArrayView(White), false);
    }
    Mesh->MarkRenderStateDirty();
}

void FPondBambooView::Show(const FPondMatch& Match, double Time, bool Restart)
{
    const auto& List = Match.Round.Grove.Stalks;
    if (Restart) Art.Swings.clear();
    if (List.empty() && Art.Stalks.empty() && Art.Shoots.empty() && Art.Swings.empty()) return;
    for (const auto& Signal : Match.Cues) Art.Feel(Signal.Event, List);
    Art.Update(Match.Round, Match.Frame, Time);
    const auto Sight = Art.Stalks.empty() ? FVector::ZeroVector : ChestProjection(Match);
    Draw(Canes, Art.Stalks, Time, Sight, Match.DisplayAspect);
    Draw(Tips, Art.Shoots, Time, Sight, Match.DisplayAspect);
#if !UE_BUILD_SHIPPING
    const int32 Tick = Match.Round.Tick;
    if (Match.Frame.Steps && FParse::Param(FCommandLine::Get(), TEXT("HonKiemWaveCapture")) &&
        (Tick == 1350 || Tick == 1410 || Tick == 1530 || Tick == 2070 || Tick == 2417))
        UE_LOG(LogTemp, Display, TEXT("Pond grove tick %d stalks %d shoots %d chest %.1f"),
               Tick, Canes->GetInstanceCount(), Tips->GetInstanceCount(), Sight.Z);
#endif
}
