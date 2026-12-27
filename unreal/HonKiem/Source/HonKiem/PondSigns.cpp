#include "Sim/PondSigns.h"
#include "PondInk.h"
#include "PondMatch.h"
#include "PondPose.h"
#include "PondRibbons.h"
#include "Components/StaticMeshComponent.h"
#include "Misc/CommandLine.h"

void FPondInk::DrawThread(const hk::SwordSign& Sign, FVector Tip, FVector At, FVector Right, FVector Up)
{
    // Same 16 segments, camera-facing normal and 9 cm strip as pointing.ts.
    const FVector End = At - FVector(0, 0, .3);
    const auto Along = [&](double T) {
        return FMath::Lerp(Tip, End, T) + FVector::UpVector * (Sign.Arch * 4 * T * (1 - T));
    };
    const double Length = FVector::Dist(Tip, End);
    for (int32 I = 0; I <= 16; ++I)
    {
        const double T = I / 16. * Sign.Reach;
        const FVector D = Along(T + .02) - Along(T - .02);
        const auto Tangent = FVector2D((D | Right) + .00001, D | Up).GetSafeNormal(1.e-15);
        const auto Normal = (Up * Tangent.X - Right * Tangent.Y) * .045;
        if (I < 16) Pointing.Quad(Pointing.Points.Num());
        for (const double S : {-1., 1.})
            Pointing.Vertex(Along(T) + Normal * S, {T, S}, {Sign.Reach, Sign.Fresh}, {0, Length}, {Now, 0}, FColor::White);
    }
    Pointing.Quad(Pointing.Points.Num());
    for (const double V : {-1., 1.})
        for (const double U : {-1., 1.})
            Pointing.Vertex(At + (Right * (U + Sign.Step * 1.7) + Up * V) * Sign.Radius,
                {U, V}, {Sign.Brightness, Sign.Fresh}, {1, 0}, {Now, 0}, FColor::White);
}

void FPondInk::DrawBell(const FPondMatch& Match, FVector Camera, double Delta)
{
    const auto& R = Match.Round;
    const double Closed = R.Pair && R.Pair->Ringed() && R.State == hk::RoundState::Playing ?
        FMath::Max(0., 1 - R.Pair->Fan.Rest / 1.5) : 0.;
    const hk::PondBlade* First = nullptr;
    for (const auto& B : Match.DrawnBlades())
        if (!First || First->Tier < B.Tier) First = &B;
    const FLinearColor Soul = FLinearColor::FromSRGBColor(FColor(95,240,255));
    const auto Dye = First ? FLinearColor::FromSRGBColor(First->Kind == hk::BladeKind::Slash ? FColor(220,236,255) :
        First->Kind == hk::BladeKind::Pierce ? FColor(91,155,255) : FColor(47,208,140)) : Soul;
    const auto Wanted = FMath::Lerp(Dye, Soul, First && First->Tier > 1 ? .3f : .6f);
    ShellTint = FMath::Lerp(ShellTint, Wanted, float(1 - FMath::Exp(-4 * Delta)));
    Shield.Reset();
    if (Shell.Advance(Closed, Now, Delta))
    {
        const auto Center = Match.ActorLocation * .01;
        const FColor Tint = ShellTint.ToFColor(false);
        for (int32 I = 0; I <= hk::BellShell::Around; ++I)
        {
            const double U = I / double(hk::BellShell::Around);
            const FVector Way(FMath::Sin(U * 6.28318), FMath::Cos(U * 6.28318), 0);
            const double Side = Way.X * Shell.X + Way.Y * Shell.Z;
            for (int32 J = 0; J < hk::BellShell::Rows; ++J)
            {
                const double V = hk::BellShell::Profile[J];
                const auto Q = Shell.At(V, Side);
                const auto P = Center + Way * Q.Radius + FVector::UpVector * (Q.Height + .03);
                const auto Normal = (Way * Q.NormalR + FVector::UpVector * Q.NormalY).GetSafeNormal();
                const double Edge = 1 - FMath::Abs(Normal | (Camera - P).GetSafeNormal());
                if (I < hk::BellShell::Around && J + 1 < hk::BellShell::Rows)
                    Shield.Quad(Shield.Points.Num(), hk::BellShell::Rows);
                Shield.Vertex(P, {U, Q.Height}, {V, Edge}, {Q.Far, Shell.Stands}, {Shell.Age, Now}, Tint);
            }
        }
    }
    if (Shield.Count || Shield.Points.Num()) Shield.Flush();
}

void FPondInk::DrawSigns(const FPondMatch& Match, double Previous, bool Restart)
{
    if (Restart)
    {
        Shell = {};
        Selections.Reset();
        ShellTint = FLinearColor::FromSRGBColor(FColor(95,240,255));
    }
    for (const auto& Cue : Match.Cues)
        if (Cue.Event.Type == hk::PondCue::BellRing) Shell.Strike(Cue.Event.DirX, Cue.Event.DirZ, Previous);
    FVector Camera, Target;
    double Bank;
    float Field;
    Match.Lens.Frame(Match.DisplayAspect, Camera, Target, Bank, Field);
    Camera *= .01;
    DrawBell(Match, Camera, Now - Previous);
    Pointing.Reset();
    const auto& R = Match.Round;
    if (R.Hero.Act == hk::Action::Pointing && Match.Hero)
    {
        const int32 Hand = Match.Hero->IndexOf(TEXT("socket_hand_L"));
        if (Hand != INDEX_NONE) Glint(Match.Hero->RenderMatrix(Hand).GetOrigin() * .01, .2, 1.1, .1);
    }
    const auto Blades = Match.DrawnBlades();
    for (auto It = Selections.CreateIterator(); It; ++It)
    {
        const bool Active = std::any_of(Blades.begin(), Blades.end(), [&](const auto& B) {
            return B.Id == It.Key() && B.MarkId == It.Value().Target;
        });
        if (!Active) It.RemoveCurrent();
    }
    FVector Right, Up, Ahead;
    Match.Lens.Axes(Match.DisplayAspect, Right, Up, Ahead);
    const double Slope = FMath::Tan(FMath::DegreesToRadians(Match.Lens.Shot.Field * .5));
    const auto Height = [&](FVector P) {
        const auto D = P - Camera;
        return (D | Up) / (Slope * FMath::Max(.0001, D | Ahead));
    };
    for (const auto& B : Blades)
    {
        if (!B.MarkId || !Match.Ribbons || !Match.Blades[B.Slot]) continue;
        const auto* Foe = hk::PondLock{B.MarkId}.Find(R.Foes);
        const auto* View = Match.Views.FindByPredicate([&](const auto& V) { return V.Id == B.MarkId; });
        if (!Foe || !View)
        {
            Selections.Remove(B.Id);
            continue;
        }
        if (!Selections.Contains(B.Id)) Selections.Add(B.Id, FSelection{B.MarkId, Now});
        int32 Before = 0, Count = 0;
        for (const auto& Other : Blades)
        {
            if (Other.MarkId != B.MarkId) continue;
            if (Other.Id == B.Id) Before = Count;
            ++Count;
        }
        const FVector Feet = View->Shown * .01;
        FVector At = Feet + FVector::UpVector * ((Foe->Wisp ? 1.9 : 1.6) + .7);
        At.Z = hk::SwordSign::Height(Feet.Z, At.Z, Height(Feet), Height(At));
        const auto& Pose = Match.Blades[B.Slot]->GetRelativeTransform();
        const FVector Tip = Pose.TransformPosition(FVector::UpVector * (Match.Ribbons->Tip(int32(B.Kind), B.Tier) * 100)) * .01;
        const hk::SwordSign Sign(Now - Selections.FindChecked(B.Id).Born, Before, Count,
            B.Phase == hk::BladePhase::Aim, FVector::Dist(Tip, At));
        DrawThread(Sign, Tip, At, Right, Up);
    }
    if (Pointing.Points.Num() || Pointing.Count) Pointing.Flush();
#if !UE_BUILD_SHIPPING
    if ((Pointing.Count || Shield.Count) && FParse::Param(FCommandLine::Get(), TEXT("HonKiemInterfaceCapture")))
        UE_LOG(LogTemp, Display, TEXT("Pond signs %d marks %d points %d shell %d"), R.Tick,
            Selections.Num(), Pointing.Count, Shield.Count);
#endif
}
