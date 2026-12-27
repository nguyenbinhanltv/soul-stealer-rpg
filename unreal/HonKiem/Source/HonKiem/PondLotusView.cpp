#include "PondLotusView.h"
#include "PondMatch.h"
#include "PondPose.h"

#include "Components/PoseableMeshComponent.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"

namespace
{
FVector ArenaPoint(hk::Point3 P) { return {P.X, P.Z, P.Y}; }
}

bool FPondLotusView::Setup(AActor* Owner, USceneComponent* Arena)
{
    FString Text;
    TSharedPtr<FJsonObject> Bank;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("PondLotus/Data/Lotus.json"))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Bank) || !Bank)
        return false;
    const auto& At = Bank->GetArrayField(TEXT("position"));
    const auto& Norm = Bank->GetArrayField(TEXT("normal"));
    const auto& Index = Bank->GetArrayField(TEXT("index"));
    const auto& Colors = Bank->GetArrayField(TEXT("colors"));
    const auto& Names = Bank->GetArrayField(TEXT("ids"));
    if (At.Num() != 189 || Norm.Num() != At.Num() || Index.Num() != 288 || Names.Num() != 11 ||
        Colors.Num() != hk::SpringOffer::Count) return false;
    const TCHAR* Ids[] = {TEXT("gale"), TEXT("thunder"), TEXT("moons"), TEXT("swords"), TEXT("mirror"),
                          TEXT("ember"), TEXT("lotus"), TEXT("bones")};
    for (int32 I = 0; I < Colors.Num(); ++I)
    {
        const auto& Row = Colors[I]->AsArray();
        if (Names[I]->AsString() != Ids[I] || Row.Num() != 3) return false;
        Palette.Add(FLinearColor(float(Row[0]->AsNumber()), float(Row[1]->AsNumber()), float(Row[2]->AsNumber())).ToFColor(false));
    }
    for (int32 I = 0; I < At.Num(); I += 3)
    {
        const auto Read = [I](const auto& List) {
            return hk::Point3{List[I]->AsNumber(), List[I + 1]->AsNumber(), List[I + 2]->AsNumber()};
        };
        const auto N = Read(Norm);
        if (FMath::Abs(N.Size() - 1) > .00001) return false;
        Model.Add(hk::PondLotus::Shape{Read(At), N});
    }
    for (const auto& Number : Index)
    {
        const double K = Number->AsNumber();
        if (K < 0 || K >= Model.Num() || K != int32(K)) return false;
        Triangles.Add(int32(K));
    }
    return Petals.Setup(Owner, Arena, TEXT("/Game/PondLotus/Petal.Petal"), 0, true) &&
        Seals.Setup(Owner, Arena, TEXT("/Game/PondLotus/Seal.Seal"), 2) &&
        Signs.Setup(Owner, Arena, TEXT("/Game/PondLotus/Sign.Sign"), 11);
}

void FPondLotusView::Draw(const hk::PondLotus& Bloom, FVector Right, FVector Up, double Now)
{
    const auto Tint = Palette[Bloom.Kind];
    if (Bloom.HasPetals)
    {
        for (const auto& P : Bloom.Row)
        {
            const auto Start = Petals.Points.Num();
            const hk::PondLotus::Placement Place(P);
            for (const auto& V : Model)
            {
                const auto Moved = Place.Vertex(V.At, V.Normal);
                const auto& N = Moved.Normal;
                Petals.Vertex(ArenaPoint(Moved.At), {V.At.Y, V.At.X}, {P.Gone, P.Light}, {N.X, N.Y}, {N.Z, Now}, Tint);
            }
            for (int32 I : Triangles) Petals.Indices.Add(Start + I);
        }
    }
    if (Bloom.Presence > 0)
    {
        const auto Start = Seals.Points.Num();
        for (double Y : {-1., 1.})
            for (double X : {-1., 1.})
            {
                const double U = X * 1.1 * 1.9, V = Y * 1.1 * 1.9;
                Seals.Vertex({Bloom.X + U, Bloom.Z - V, .045}, {U, V}, {1.1, Bloom.Seed},
                    {Bloom.Presence, Bloom.Held}, {Now, Bloom.Age}, Tint);
            }
        Seals.Quad(Start);
    }
    const auto& Sign = Bloom.Symbol;
    if (Sign.Presence <= 0) return;
    const auto Start = Signs.Points.Num();
    for (double Y : {-1., 1.})
        for (double X : {-1., 1.})
            Signs.Vertex(ArenaPoint(Sign.At) + (Right * X + Up * Y) * Sign.Size, {X, Y},
                {double(Bloom.Kind), Sign.Presence}, {Sign.Heat, Bloom.Seed}, {Now, 0}, Tint);
    Signs.Quad(Start);
}

void FPondLotusView::Show(const FPondMatch& Match, double Previous, double Now, bool Restart)
{
    const auto& R = Match.Round;
    if (Restart) Live = false;
    for (const auto& Cue : Match.Cues)
    {
        if (Cue.Event.Type == hk::PondCue::Offer && R.State == hk::RoundState::Playing)
        {
            for (int32 I = 0; I < 3; ++I) Flowers[I].Open(R.Gifts.Flowers[I], I, Previous);
            Live = true;
        }
        if (Cue.Event.Type == hk::PondCue::Blessing && Live)
        {
            for (int32 I = 0; I < 3; ++I)
            {
                if (R.Gifts.Flowers[I].Held >= 1) Flowers[I].Taken = 0;
                else Flowers[I].Left = 0;
            }
        }
    }
    if (!Live && !Petals.Count && !Seals.Count && !Signs.Count) return;
    Petals.Reset();
    Seals.Reset();
    Signs.Reset();
    if (Live)
    {
        auto* Hero = Match.Hero->Mesh;
        const auto Pin = [&](FName Id) {
            const auto Pt = Hero->GetSocketTransform(Id).GetRelativeTransform(Hero->GetAttachParent()->GetComponentTransform())
                .GetLocation() * .01;
            return hk::Point3{Pt.X, Pt.Z, Pt.Y};
        };
        const auto Chest = Pin(TEXT("socket_chest")), Back = Pin(TEXT("socket_back"));
        FVector Eye, Look;
        double Roll;
        float Fov;
        Match.Lens.Frame(Match.DisplayAspect, Eye, Look, Roll, Fov);
        const FVector Forward = (Look - Eye).GetSafeNormal();
        const FVector Right = FVector::CrossProduct(FVector::UpVector, Forward).GetSafeNormal().RotateAngleAxis(Roll, Forward);
        const FVector Up = FVector::CrossProduct(Forward, Right);
        Live = false;
        for (int32 I = 0; I < 3; ++I)
        {
            auto& Bloom = Flowers[I];
            Bloom.Tick(Now - Previous, Now, R.Gifts.Open, R.Gifts.Flowers[I].Held, Chest, Back);
            if (Bloom.Visible) Draw(Bloom, Right, Up, Now);
            Live |= Bloom.Visible || Bloom.Age < 0;
        }
    }
    Petals.Flush();
    Seals.Flush();
    Signs.Flush();
#if !UE_BUILD_SHIPPING
    if (R.Tick == 1140 && FParse::Param(FCommandLine::Get(), TEXT("HonKiemWaveCapture")))
        UE_LOG(LogTemp, Display, TEXT("Pond lotus vertices %d indices %d seals %d signs %d sockets %d"),
            Petals.Count, Petals.Indices.Num(), Seals.Count, Signs.Count, int32(
            Match.Hero->Mesh->DoesSocketExist(TEXT("socket_chest")) && Match.Hero->Mesh->DoesSocketExist(TEXT("socket_back"))));
#endif
}
