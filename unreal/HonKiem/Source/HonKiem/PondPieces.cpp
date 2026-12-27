#include "PondPieces.h"
#include "PondColors.h"
#include "PondMatch.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/Actor.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"

bool FPondPieces::Setup()
{
    FString Text;
    TSharedPtr<FJsonObject> Data;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("PondPieces/Data/Steel.json"))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Data) || !Data ||
        Data->GetStringField(TEXT("blades")) != TEXT("b446afb29a5a66a81dcfb24d0bf330b55da24aa3dd5ec33b32ce3abc998016a9")) return false;
    const auto& Shapes = Data->GetArrayField(TEXT("forms"));
    const auto Meshes = Data->GetObjectField(TEXT("meshes"));
    const auto Counts = Data->GetObjectField(TEXT("triangles"));
    if (Shapes.Num() != 9 || !Meshes || !Counts) return false;
    int32 Total = 0;
    for (int32 I = 0; I < Shapes.Num(); ++I)
    {
        const auto Shape = Shapes[I]->AsObject();
        if (!Shape) return false;
        const auto& Parts = Shape->GetArrayField(TEXT("parts"));
        if (Parts.Num() > hk::BladePieces::Capacity) return false;
        const FString Id = FString::Printf(TEXT("blade_%s_%d"),
            I < 3 ? TEXT("slash") : I < 6 ? TEXT("pierce") : TEXT("crush"), 1 + I % 3);
        if (Shape->GetStringField(TEXT("id")) != Id) return false;
        for (const auto& Entry : Parts)
        {
            const auto& Row = Entry->AsArray();
            if (Row.Num() != 13) return false;
            const auto V = [&Row](int32 K) { return hk::Point3{Row[K]->AsNumber(), Row[K+1]->AsNumber(), Row[K+2]->AsNumber()}; };
            Forms[I].Habits.push_back({V(0), Row[3]->AsNumber(), V(4), Row[7]->AsNumber(), V(8),
                                       Row[11]->AsNumber(), Row[12]->AsNumber()});
        }
        for (int32 J = 0; J <= Parts.Num(); ++J)
        {
            const FString Key = Id + FString::Printf(TEXT("_piece_%d"), J);
            const FString Path = Meshes->GetStringField(Key);
            if (!Path.StartsWith(TEXT("/Game/PondPieces/Steel/")) || Path.Contains(TEXT(".."))) return false;
            auto* Asset = LoadObject<UStaticMesh>(nullptr, *Path);
            if (!Asset || Asset->GetNumTriangles(0) != Counts->GetIntegerField(Key))
            {
                UE_LOG(LogTemp, Error, TEXT("Missing or altered steel LOD0 %s"), *Key);
                return false;
            }
            Forms[I].Meshes.Emplace(Asset);
            Total += Asset->GetNumTriangles(0);
        }
    }
    UE_LOG(LogTemp, Display, TEXT("Pond blade parts: %d LOD0 triangles"), Total);
    return Total == 27160;
}

bool FPondPieces::Bind(int32 Slot, int32 Form, UStaticMeshComponent* Root, FPondTints& Tint)
{
    auto& Mount = Mounts[Slot];
    if (Mount.Form == Form) return true;
    auto& Meshes = Forms[Form].Meshes;
    while (Mount.Children.Num() + 1 < Meshes.Num())
    {
        auto* Part = NewObject<UStaticMeshComponent>(Root->GetOwner());
        Part->SetupAttachment(Root);
        Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->SetGenerateOverlapEvents(false);
        Part->RegisterComponent();
        if (!Part->IsRegistered()) return false;
        Mount.Children.Add(Part);
    }
    Tint.Slots.Reset();
    for (int32 I = 0; I <= Mount.Children.Num(); ++I)
    {
        auto* Part = I == 0 ? Root : Mount.Children[I-1];
        Part->EmptyOverrideMaterials();
        auto* Mesh = Meshes.IsValidIndex(I) ? Meshes[I].Get() : nullptr;
        if (Part->GetStaticMesh() != Mesh && !Part->SetStaticMesh(Mesh)) return false;
        if (Mesh && !Tint.Attach(Part)) return false;
    }
    Mount.Form = Form;
    return true;
}

void FPondPieces::Show(const FPondMatch& Match, double Dt)
{
    const auto Display = Match.DrawnBlades();
    for (auto It = States.CreateIterator(); It; ++It)
        if (std::none_of(Display.begin(), Display.end(), [&](const auto& Blade) { return Blade.Id == It.Key(); }))
            It.RemoveCurrent();
    const auto* Target = Match.Intro ? nullptr : Match.Round.Target.Find(Match.Round.Foes);
    for (const auto& Blade : Display)
    {
        auto& State = States.FindOrAdd(Blade.Id);
        auto& Mount = Mounts[Blade.Slot];
        const auto& Form = Forms[Mount.Form];
        const auto& Transform = Match.Blades[Blade.Slot]->GetRelativeTransform();
        const FVector Position = Transform.GetLocation() * .01;
        if (State.Tier != Blade.Tier)
        {
            if (!State.Tier)
            {
                State.Last = Position;
                State.Motion.Scatter();
            }
            else State.ChangedAt = Match.Round.Tick;
            State.Motion.Wear();
            State.Tier = Blade.Tier;
        }
        const FVector Speed = Transform.GetRotation().UnrotateVector((Position - State.Last) / FMath::Max(Dt, .001));
        State.Last = Position;
        double Open = 0, Turn = 0;
        switch (Blade.Phase)
        {
        case hk::BladePhase::Riding: Open = .25; Turn = 1; break; // blade wheel
        case hk::BladePhase::Aim: Open = 1.35; Turn = .3; break;
        case hk::BladePhase::Flight:
        case hk::BladePhase::Dart: Turn = 1; break;
        case hk::BladePhase::Hold: Open = 1; Turn = .1; break;
        case hk::BladePhase::Recall: Open = .6; Turn = .8; break;
        case hk::BladePhase::Mounted: Open = .2; Turn = .4; break;
        default: break;
        }
        const bool Called = Target && Blade.Phase == hk::BladePhase::Orbit &&
            Blade.Kind == (Target->Wisp ? hk::BladeKind::Pierce : hk::BladeKind::Slash);
        if (Called && !State.Called) State.Flare = 1;
        State.Called = Called;
        State.Answer += ((Called ? 1. : 0.) - State.Answer) * (1 - FMath::Exp(-9 * Dt));
        State.Flare *= FMath::Exp(-2.2 * Dt);
        const double Eager = State.Answer * (.62 + .38 * State.Flare);
        const double Evolving = FMath::Max(0., 1 - (Match.Round.Tick - State.ChangedAt) * hk::TickSeconds);
        State.Motion.Update(Form.Habits, Dt, Open + 2 * Evolving + .6 * Eager, Turn, {Speed.X, Speed.Z, Speed.Y});
        for (size_t I = 0; I < Form.Habits.size(); ++I)
        {
            const auto& Pose = State.Motion.Parts[I];
            const auto& T = Pose.Offset;
            const auto& Q = Pose.Imaginary;
            Mount.Children[int32(I)]->SetRelativeTransform(
                FTransform(FQuat(-Q.X, -Q.Z, -Q.Y, Pose.Real).GetNormalized(), FVector(T.X, T.Z, T.Y) * 100));
        }
    }
}
