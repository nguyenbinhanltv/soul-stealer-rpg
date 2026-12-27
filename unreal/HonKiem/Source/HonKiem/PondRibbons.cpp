#include "PondRibbons.h"
#include "Sim/BladeCoils.h"

#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "PondMatch.h"
#include "Serialization/JsonSerializer.h"

bool FPondRibbons::Setup(AActor* Owner, USceneComponent* Root)
{
    FString Text;
    TSharedPtr<FJsonObject> Data;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("PondRibbons/Data/Hems.json"))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Data) || !Data ||
        Data->GetStringField(TEXT("blades")) != TEXT("b446afb29a5a66a81dcfb24d0bf330b55da24aa3dd5ec33b32ce3abc998016a9")) return false;
    const auto& Shapes = Data->GetArrayField(TEXT("forms"));
    if (Shapes.Num() != 9) return false;
    for (int32 I = 0; I < Shapes.Num(); ++I)
    {
        const auto& Hems = Shapes[I]->AsArray();
        if (Hems.Num() != (I % 3) + 1) return false;
        for (const auto& Value : Hems)
        {
            const auto& Row = Value->AsArray();
            if (Row.Num() != 5) return false;
            Forms[I].Add(FKnot{FVector(Row[0]->AsNumber(), Row[2]->AsNumber(), Row[1]->AsNumber()),
                               Row[3]->AsNumber(), Row[4]->AsNumber()});
        }
    }
    TSharedPtr<FJsonObject> BladeData;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("PondCoils/Data/Edges.json"))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), BladeData) || !BladeData ||
        BladeData->GetStringField(TEXT("blades")) != Data->GetStringField(TEXT("blades"))) return false;
    const auto& Edges = BladeData->GetArrayField(TEXT("edges"));
    if (Edges.Num() != 9) return false;
    for (int32 I = 0; I < Edges.Num(); ++I)
    {
        const auto& Edge = Edges[I]->AsArray();
        if (Edge.Num() != 2) return false;
        Tips[I] = Edge[1]->AsNumber();
        const double Base = Edge[0]->AsNumber();
        if (!(Base > 0 && Tips[I] > Base && Tips[I] < 3)) return false;
        Centers[I] = (Base + Tips[I]) * .5;
    }
    if (!Coils.Setup(Owner, Root, TEXT("/Game/PondCoils/BladeCoil.BladeCoil"), 5)) return false;
    return Cloth.Setup(Owner, Root, TEXT("/Game/PondRibbons/BladeRibbon.BladeRibbon"), 4);
}

void FPondRibbons::Clear()
{
    Blades.Reset();
    Calm = 1;
    Coils.Reset();
    Coils.Flush();
    Cloth.Reset();
    Cloth.Flush();
}

void FPondRibbons::Show(const FPondMatch& Match, hk::Point3 Camera, double Dt, double Yaw)
{
    Time += Dt;
    DrawCoils(Match, Camera, Dt);
    const double Gust = .5 + .5 * FMath::Sin(Time * .37) * FMath::Sin(Time * .83 + 1.7);
    const double Wind = .5 * (.55 + .9 * Gust);
    const hk::Point3 Air{.86 * Wind - .9 * FMath::Sin(Yaw), .5 * Gust, .51 * Wind - .9 * FMath::Cos(Yaw)};
    Cloth.Reset();
    const auto Display = Match.DrawnBlades();
    for (auto It = Blades.CreateIterator(); It; ++It)
        if (std::none_of(Display.begin(), Display.end(), [&](const auto& Blade) { return Blade.Id == It.Key(); }))
            It.RemoveCurrent();

    for (const auto& Blade : Display)
    {
        const int32 Form = int32(Blade.Kind) * 3 + (Blade.Tier - 1) / 2;
        const auto& Hems = Forms[Form];
        const auto& Pose = Match.Blades[Blade.Slot]->GetRelativeTransform();
        auto& State = Blades.FindOrAdd(Blade.Id);
        if (!State.Count) State.View = Blade.Slot;
        State.Age += Dt;
        const double Here = FMath::SmoothStep(.1, .7, State.Age);
        const FColor Tint = Blade.Tier == 5 ? FColor(255,181,46) :
            Blade.Kind == hk::BladeKind::Slash ? FColor(220,236,255) :
            Blade.Kind == hk::BladeKind::Pierce ? FColor(91,155,255) : FColor(47,208,140);
        for (int32 I = 0; I < Hems.Num(); ++I)
        {
            const auto& Hem = Hems[I];
            auto& Silk = State.Silk[I];
            const FVector Knot = Pose.TransformPosition(Hem.At * 100) * .01;
            const hk::Point3 From{Knot.X, Knot.Z, Knot.Y};
            if (I >= State.Count) Silk.Hang(Hem.Length, From);
            Silk.Update(Hem.Length, Dt, From, Air);
            if (Here <= .01) continue;
            Draw(Silk, FVector(Camera.X, Camera.Y, Camera.Z), FMath::Frac(State.View * .381966 + I * .27),
                 Hem.Width * .5 * Pose.GetScale3D().X, Here, FLinearColor::FromSRGBColor(Tint));
        }
        State.Count = Hems.Num();
    }
    Cloth.Flush();
}

// Evaluate the web vertex shader's Catmull-Rom strip on its original 2 x 22 grid.
// Stay in the source basis for the two cross products and convert at upload.
void FPondRibbons::Draw(const hk::BladeSilk& Silk, FVector Eye, double Seed, double HalfWidth, double Here, FLinearColor Dye)
{
    static const FColor Light = (FLinearColor::FromSRGBColor(FColor(157,184,218)) +
                                  FLinearColor::FromSRGBColor(FColor(255,220,202)) * (.14f * 3.1f)).ToFColor(false);
    FVector P[6];
    for (int32 I = 0; I < 4; ++I)
    {
        const auto& Q = Silk.Points[I];
        P[I + 1] = FVector(Q.X, Q.Y, Q.Z);
    }
    P[0] = 2 * P[1] - P[2];
    P[5] = 2 * P[4] - P[3];
    for (int32 Row = 0; Row <= 22; ++Row)
    {
        const double T = Row / 22., S = FMath::Min(T * 3, 2.9999);
        const int32 I = int32(S);
        const double F = S - I;
        const FVector A = P[I], B = P[I+1], C = P[I+2], D = P[I+3];
        const FVector Q = 2*A - 5*B + 4*C - D, R = 3*B - A - 3*C + D;
        FVector At = .5 * (2*B + (C-A)*F + Q*F*F + R*F*F*F);
        const FVector Way = (C - A + 2*Q*F + 3*R*F*F + FVector(0,-1.e-4,0)).GetSafeNormal();
        const FVector Side = (FVector::CrossProduct(Way, (Eye - At).GetSafeNormal()) + FVector(1.e-5,0,0)).GetSafeNormal();
        const FVector Out = FVector::CrossProduct(Side, Way);
        const double Wave = T*8.5 - Time*(3.2 + 3*Silk.Flow) + Seed*6.283;
        const double Swing = T*(.022 + .030*Silk.Flow);
        At += (Side*FMath::Sin(Wave) + Out*FMath::Cos(Wave*.83 + 1)) * Swing;
        const double Twist = FMath::Sin(Wave*.55 + Seed*9) * (.35 + .9*T);
        const double Wide = HalfWidth * (.45 + .75*FMath::SmoothStep(0., .35, T) + .30*T);
        const FVector Across = (Side*FMath::Cos(Twist) + Out*FMath::Sin(Twist)) * Wide;
        const int32 First = Cloth.Points.Num();
        for (int32 X = -1; X <= 1; ++X)
        {
            const FVector V = At + Across * double(X);
            Cloth.Vertex(FVector(V.X,V.Z,V.Y), FVector2D(X,T), FVector2D(Twist + FMath::Cos(Wave)*.35,Here),
                         FVector2D(Seed,Dye.R), FVector2D(Dye.G,Dye.B), Light);
        }
        if (Row > 0)
        {
            Cloth.Quad(First - 3, 3);
            Cloth.Quad(First - 2, 3);
        }
    }
}

void FPondRibbons::DrawCoils(const FPondMatch& Match, hk::Point3 Camera, double Dt)
{
    static const FLinearColor Violet = FLinearColor::FromSRGBColor(FColor(138,107,255));
    const bool Danger = !Match.Intro && (Match.Round.Threat(.6) != 0 ||
        Match.Round.Storm.Threatens(Match.Round.Hero.Pose, .5));
    Calm += ((Danger ? 0. : 1.) - Calm) * (1 - FMath::Exp(-(Danger ? 30. : 4.) * Dt));
    Coils.Reset();
    for (const auto& Blade : Match.DrawnBlades())
    {
        const bool Aim = Blade.Phase == hk::BladePhase::Aim;
        if (!Aim && Blade.Phase != hk::BladePhase::Orbit) continue;
        const int32 Form = int32(Blade.Kind) * 3 + (Blade.Tier - 1) / 2;
        const auto& Pose = Match.Blades[Blade.Slot]->GetRelativeTransform();
        const auto Grip = Pose.GetLocation() * .01;
        const auto Axis = Pose.GetRotation().RotateVector(FVector::UpVector);
        const bool Blue = Blade.Kind == hk::BladeKind::Pierce;
        const auto Dye = FLinearColor::FromSRGBColor(Blade.Kind == hk::BladeKind::Slash ? FColor(220,236,255) :
            Blue ? FColor(91,155,255) : FColor(47,208,140));
        const double Age = Match.Intro ? Match.TitleAge() : Blade.PhaseTime;
        hk::BladeCoils::Show(Blade.Id, Blade.Kind, Blade.Tier, Aim, Age, Time, Calm, 0, Match.Glare == 0,
            {Grip.X, Grip.Z, Grip.Y}, {Axis.X, Axis.Z, Axis.Y}, Camera, Tips[Form] * Pose.GetScale3D().X,
            [&](int32 Step, const hk::BladeCoils::Rung& R) {
                const auto Tint = (Blue ? FMath::Lerp(Dye, Violet, float(R.Age)) : Dye) * float(R.Strength);
                const int32 Start = Coils.Points.Num();
                for (int32 I = 0; I < 3; ++I)
                {
                    const auto& A = R.Left;
                    const auto& B = R.Right;
                    const auto P = FMath::Lerp(FVector(A.X,A.Z,A.Y), FVector(B.X,B.Z,B.Y), I * .5);
                    Coils.Vertex(P, FVector2D(I * .5, R.Along), FVector2D(R.Seed, R.Ink),
                                 FVector2D(Tint.R, Tint.G), FVector2D(Tint.B, 0), FColor::White);
                }
                if (Step > 0)
                {
                    Coils.Quad(Start - 3, 3);
                    Coils.Quad(Start - 2, 3);
                }
            });
    }
    Coils.Flush();
}
