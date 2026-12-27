#include "PondMyriadView.h"
#include "PondMatch.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/Actor.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"

bool FPondMyriadView::FOutline::Read(const TSharedPtr<FJsonObject>& Data, const TCHAR* Key,
                                     int32 Count, int32 Corners, int32 LastPiece)
{
    const auto Layer = Data->GetObjectField(Key);
    if (!Layer) return false;
    const auto& Points = Layer->GetArrayField(TEXT("vertices"));
    const auto& Order = Layer->GetArrayField(TEXT("indices"));
    if (Points.Num() != Count || Order.Num() != Corners) return false;
    for (const auto& Point : Points)
    {
        const auto& Row = Point->AsArray();
        if (Row.Num() != 5) return false;
        for (const auto& V : Row)
            if (V->Type != EJson::Number || !FMath::IsFinite(V->AsNumber()) || FMath::Abs(V->AsNumber()) > 8) return false;
        const double Id = Row[4]->AsNumber();
        if (Id != 0 && Id != LastPiece) return false;
        Vertices.Add({Row[0]->AsNumber(), Row[1]->AsNumber(), {Row[2]->AsNumber(), Row[3]->AsNumber()}, int32(Id)});
    }
    for (const auto& Corner : Order)
    {
        const double Index = Corner->AsNumber();
        if (!(Index >= 0 && Index < Count) || int32(Index) != Index) return false;
        Indices.Add(int32(Index));
    }
    return true;
}

bool FPondMyriadView::Setup(AActor* Owner, USceneComponent* Arena)
{
    FString Text;
    TSharedPtr<FJsonObject> Data;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("PondMyriad/Data/Steel.json"))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Data) || !Data ||
        Data->GetStringField(TEXT("blades")) != TEXT("db17a6b4557fe6588c510da6d567e602a137b033dda760a4596051ee27d2f219") ||
        !Ghost.Read(Data, TEXT("ghosts"), 208, 618, 0) || !Glow.Read(Data, TEXT("light"), 466, 1398, 1)) return false;
    const auto& Shapes = Data->GetArrayField(TEXT("forms"));
    if (Shapes.Num() != 1 || !Shapes[0]->AsObject()) return false;
    const auto& Parts = Shapes[0]->AsObject()->GetArrayField(TEXT("parts"));
    if (Parts.Num() != 1) return false;
    const auto& P = Parts[0]->AsArray();
    if (P.Num() != 13) return false;
    const auto Point = [&P](int32 K) { return hk::Point3{P[K]->AsNumber(), P[K+1]->AsNumber(), P[K+2]->AsNumber()}; };
    Habit = {Point(0), P[3]->AsNumber(), Point(4), P[7]->AsNumber(), Point(8), P[11]->AsNumber(), P[12]->AsNumber()};
    const auto Meshes = Data->GetObjectField(TEXT("meshes"));
    if (!Meshes) return false;
    for (int32 I = 0; I < 2; ++I)
    {
        const FString Key = FString::Printf(TEXT("blade_one_piece_%d"), I);
        const FString Path = Meshes->GetStringField(Key);
        if (Path != TEXT("/Game/PondMyriad/Steel/pieces/StaticMeshes/") + Key + TEXT(".") + Key) return false;
        auto* Mesh = LoadObject<UStaticMesh>(nullptr, *Path);
        if (!Mesh || Mesh->GetNumTriangles(0) != (I ? 2136 : 7434) || Mesh->GetStaticMaterials().Num() != 2) return false;
        auto*& Part = I ? Guard : Blade;
        Part = NewObject<UStaticMeshComponent>(Owner);
        Owner->AddInstanceComponent(Part);
        Part->SetupAttachment(I ? Blade : Arena);
        Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->SetGenerateOverlapEvents(false);
        Part->SetCanEverAffectNavigation(false);
        if (!Part->SetStaticMesh(Mesh)) return false;
        for (int32 J = 0; J < 2; ++J)
        {
            const FString Name = GetNameSafe(Mesh->GetMaterial(J));
            if (Name != TEXT("M_Bronze") && Name != TEXT("M_Silver")) return false;
            const FString Asset = TEXT("/Game/PondForge/") + Name + TEXT(".") + Name;
            auto* Material = LoadObject<UMaterialInterface>(nullptr, *Asset);
            if (!Material || Material->GetBlendMode() != BLEND_Masked) return false;
            Part->SetMaterial(J, Material);
        }
        Part->SetVisibility(false);
        Part->RegisterComponent();
        if (!Part->IsRegistered() || !Tints.Attach(Part)) return false;
    }
    return Host.Setup(Owner, Arena, TEXT("/Game/PondMyriad/Phantom.Phantom"), 7) &&
           Flame.Setup(Owner, Arena, TEXT("/Game/PondMyriad/SwordLight.SwordLight"), 6);
}

void FPondMyriadView::Write(const hk::MyriadRain::Light& Light, double Now)
{
    const auto Position = [](hk::Point3 P) { return FVector(P.X, P.Z, P.Y); };
    const FVector Origin = Position(Light.Grip);
    const FVector X = Position(Light.Side) * Light.Size, Y = Position(Light.Along) * Light.Size;
    const int32 Base = Host.Points.Num();
    for (const auto& V : Ghost.Vertices)
        Host.Vertex(Origin + X * V.Across + Y * V.Along, {V.Across, V.Edge.X}, {V.Edge.Y, Light.Cover},
                    {Light.Power, Light.Gone}, {Now, 0}, FColor::White);
    for (int32 I : Ghost.Indices) Host.Indices.Add(Base + I);
    if (Light.Impact) ++Landed;
}

void FPondMyriadView::Raise(const hk::MyriadRain::Great& Great, double Dt)
{
    const bool Visible = Great.Here > .01;
    if (Blade->IsVisible() != Visible) Blade->SetVisibility(Visible, true);
    if (!Visible) return;
    HadBlade = true;
    const auto& P = Great.Point;
    // Three.js Euler XYZ(-.1, .3, pi) with Y and Z interchanged.
    const FQuat Tilt = FQuat(FVector::ForwardVector, .1) * FQuat(FVector::UpVector, -.3) *
                       FQuat(FVector::RightVector, -UE_DOUBLE_PI);
    const FVector Tip(P.X, P.Z, P.Y);
    constexpr double Reach = 1.4300537109375;
    const auto Base = Tip - Tilt.RotateVector(FVector::UpVector) * (Reach * Great.Size);
    Blade->SetRelativeTransform(FTransform(Tilt, Base * 100, FVector(Great.Size)));
    Blade->SetCastShadow(Great.Here > .6);
    Guard->SetCastShadow(Great.Here > .6);
    Clock += Dt;
    Motion.Update(std::span<const hk::BladeHabit>(&Habit, 1), Dt, 0, Great.Whirl, {});
    const auto& Pose = Motion.Parts[0];
    const auto& Q = Pose.Imaginary;
    const auto& T = Pose.Offset;
    const auto Wheel = FQuat(-Q.X, -Q.Z, -Q.Y, Pose.Real).GetNormalized();
    const auto Offset = FVector(T.X, T.Z, T.Y);
    Guard->SetRelativeTransform(FTransform(Wheel, Offset * 100));
    const FLinearColor Soul = FLinearColor::FromSRGBColor(FColor(95, 240, 255));
    Tints.Paint(Soul * float(Great.Glow), Soul * float(.1 + .5 * Great.Flame), 0., 1 - Great.Here);
    for (auto* Slot : Tints.Slots)
    {
        Slot->SetScalarParameterValue(TEXT("PondBladeTime"), float(Clock));
        Slot->SetVectorParameterValue(TEXT("PondHeat"), Soul * float(Great.Heat));
    }
    const double Power = (.12 + 1.1 * Great.Flame) * Great.Here * Great.Here;
    if (Power <= .01) return;
    for (const auto& V : Glow.Vertices)
    {
        FVector At(V.Across, 0, V.Along);
        if (V.Piece) At = Offset + Wheel.RotateVector(At);
        Flame.Vertex(Base + Tilt.RotateVector(At) * Great.Size, {V.Across, V.Along}, V.Edge,
                     {Power, Great.Flame}, {Clock, 0}, FColor::White);
    }
    Flame.Indices.Append(Glow.Indices);
}

void FPondMyriadView::Show(const FPondMatch& Match, double Previous, double Now, bool Restart)
{
    if (Restart)
    {
        Start = -100;
        Clock = 0;
        Motion = {};
    }
    for (const auto& Cue : Match.Cues)
        if (Cue.Event.Type == hk::PondCue::MyriadStart)
        {
            Start = Previous;
            Peak = Landed = 0;
            HadBlade = false;
            Rain.Begin({Cue.At.X * .01, 0, Cue.At.Y * .01}, uint32(Cue.Tick) * 137u);
        }
    const double Age = Now - Start;
    if (Age > hk::MyriadRain::End && !Blade->IsVisible() && !Host.Count && !Flame.Count && Start < 0) return;
    Host.Reset();
    Flame.Reset();
    const auto& R = Match.Round;
    const auto& Call = R.Call;
    if (Call.Active && Call.Time >= hk::MyriadRain::Gather) Rain.Place = {Call.X, 0, Call.Z};
    FVector Camera, Target;
    double Bank;
    float Field;
    Match.Lens.Frame(Match.DisplayAspect, Camera, Target, Bank, Field);
    Targets.clear();
    for (const auto& Foe : R.Foes)
        if (Foe.Target().Hittable)
            Targets.push_back({Foe.Id - Call.Before, Foe.Pose.X, Foe.Pose.Z, Foe.Radius});
    Rain.Frame(Age, {Camera.X * .01, Camera.Z * .01, Camera.Y * .01}, Targets,
        [&](const hk::MyriadRain::Light& Light, hk::Point3) { Write(Light, Now); });
    Peak = FMath::Max(Peak, Host.Points.Num() / Ghost.Vertices.Num());
    Raise(Rain.Raise(Age), Match.Frame.SimDt());
    Host.Flush();
    Flame.Flush();
    if (Age > hk::MyriadRain::End && Start >= 0)
    {
#if !UE_BUILD_SHIPPING
        if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemWaveCapture")))
            UE_LOG(LogTemp, Display, TEXT("Pond myriad peak %d landed %d blade %d remaining %d"),
                Peak, Landed, int32(HadBlade), Host.Count + Flame.Count + int32(Blade->IsVisible()));
#endif
        Start = -100;
    }
}
