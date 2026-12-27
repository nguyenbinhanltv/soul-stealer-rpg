#include "PondColors.h"
#include "PondMatch.h"
#include "PondPose.h"
#include "Components/PoseableMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"

bool FPondTints::Attach(UMeshComponent* Mesh)
{
    if (!Mesh || Mesh->GetNumMaterials() == 0) return false;
    for (int32 I = 0; I < Mesh->GetNumMaterials(); ++I)
    {
        auto* Material = Mesh->CreateDynamicMaterialInstance(I);
        if (!Material) return false;
        Slots.Add(Material);
    }
    return true;
}

void FPondTints::Paint(FLinearColor Ember, FLinearColor Aura, double Flash, double Gone)
{
    static const FName FlameId(TEXT("PondFlame")), AuraId(TEXT("PondAura"));
    static const FName FlashId(TEXT("PondFlash")), GoneId(TEXT("PondGone"));
    for (auto* Slot : Slots)
    {
        Slot->SetVectorParameterValue(FlameId, Ember);
        Slot->SetVectorParameterValue(AuraId, Aura);
        Slot->SetScalarParameterValue(FlashId, Flash);
        if (Gone >= 0) Slot->SetScalarParameterValue(GoneId, Gone);
    }
}

bool FPondColors::BindFoe(UMeshComponent* Mesh)
{
    FPondTints Tints;
    if (!Tints.Attach(Mesh)) return false;
    Enemies.Add(MoveTemp(Tints));
    Shadows.AddDefaulted();
    return true;
}

void FPondColors::FShadow::Paint(FPondTints& Tints, bool Picture, double Gone) const
{
    const double Strength = Flinch.Strength(Picture);
    Tints.Paint(Ember, Warning + FLinearColor::White * (1.2 * Strength), 0.3 * Strength, Gone);
}

void FPondColors::Update(const FPondMatch& Scene, double Time)
{
    const auto& R = Scene.Round;
    if (R.Tick < Tick)
    {
        Tick = 0;
        Hit = Blink = Pulse = Fervor = Alpha = 0;
        for (auto& Body : Shadows) Body = {};
        for (auto& Blade : Lights) Blade = {};
    }
    const bool Changed = Framed != Scene.Lens.Picture.has_value();
    Framed = Scene.Lens.Picture.has_value();
    if (Scene.Paused && Tick > 0)
    {
        // Repaint once on entry and exit. Keep the frozen warning and burn mask.
        if (Changed)
            for (int32 I = 0; I < Shadows.Num(); ++I)
                if (Shadows[I].Flinch.Strength(false) > 0)
                    Shadows[I].Paint(Enemies[I], Framed);
        return;
    }
    const auto& Frame = Scene.Frame;
    const double Sim = (R.Tick - Tick) * hk::TickSeconds;
    const double Dt = FMath::Max(0.0, Sim + (Frame.Alpha - Alpha) * hk::TickSeconds);
    Alpha = Frame.Alpha;
    if (R.Tick == Tick && R.State != hk::RoundState::Playing) return;
    Tick = R.Tick;
    PaintSteel(Scene, Scene.Intro ? Scene.TitleElapsed : Dt);
    for (int32 I = 0; I < Shadows.Num(); ++I)
        if (Shadows[I].Id != Scene.Views[I].Id)
        {
            Shadows[I] = {};
            Shadows[I].Id = Scene.Views[I].Id;
        }
    for (const auto& Cue : Scene.Cues)
    {
        switch (Cue.Event.Type)
        {
        case hk::PondCue::PlayerHit: Hit = 1; Blink = 0.7; break;
        case hk::PondCue::Collected: Pulse = FMath::Min(1.0, Pulse + 0.35); break;
        case hk::PondCue::Hit:
            for (int32 I = 0; I < Shadows.Num(); ++I)
                if (Scene.Views[I].Id == Cue.Event.Foe) Shadows[I].Contact = Cue.Tick;
            break;
        default: break;
        }
    }
    static const auto Soul = FLinearColor::FromSRGBColor(FColor(95, 240, 255));
    static const auto Hostile = FLinearColor::FromSRGBColor(FColor(255, 58, 31));
    Hit = FMath::Max(0.0, Hit - 5 * Dt);
    Blink = R.Hero.Invulnerable > 0 ? FMath::Max(0.0, Blink - Dt) : 0;
    Pulse *= FMath::Exp(-3.5 * Dt);
    Fervor = FMath::Lerp(Fervor, R.Fervor, 1 - FMath::Exp(-4 * Dt));
    const double Soft = 0.5 - 0.5 * FMath::Cos(Blink * 8 * UE_DOUBLE_PI);
    const double Light = 0.95 * Fervor * (0.9 + 0.1 * FMath::Sin(Time * 3.1)) + 1.1 * Pulse + 0.7 * Soft;
    const double HeroFlash = FMath::Max(Hit * Hit * 0.5, Soft * 0.06);
    Player.Paint(Soul * (0.9 + 2.3 * FMath::Min(1.0, Fervor + Pulse)), Soul * Light, HeroFlash);

    double Flashes[2] = {}, Gone[2] = {};
    for (int32 I = 0; I < Shadows.Num(); ++I)
    {
        const int32 Id = Scene.Views[I].Id;
        const auto* Foe = hk::PondLock{Id}.Find(R.Foes);
        if (!Foe) continue;
        auto& Body = Shadows[I];
        // Combat flashes advance on ronin ticks even when a foe moves at half speed.
        const double Flash = FMath::Max(0.0, 1 - (Tick - Body.Contact) * hk::TickSeconds / 0.18);
        Body.Flinch.Update(Flash, Sim);
        double Dissolve = 0;
        const double Age = FMath::Max(0.0, Foe->Age - (1 - Frame.FoeAlpha) * hk::TickSeconds);
        const double P = Foe->Duration > 0 ? FMath::Min(1.0, Age / Foe->Duration) : 0;
        const auto Act = Foe->Anim;
        const double Wanted = Act == hk::Gait::Windup ? P * P : Act == hk::Gait::Attack ? 1 - 0.6 * P : 0;
        Body.Alarm = FMath::Lerp(Body.Alarm, Wanted, 1 - FMath::Exp((Wanted > Body.Alarm ? -22 : -6) * Frame.FoeDt));
        double Glow = FMath::Lerp((Foe->Wisp ? 2.2 : 2.4) * (0.8 + 0.3 * FMath::Sin(Time * 2.2 + Id)),
            Foe->Wisp ? 6.0 : 7.0, Body.Alarm);
        if (Act == hk::Gait::Stagger) Glow *= 0.45 + 0.25 * FMath::Sin(Time * 31);
        auto Color = Hostile;
        if (Act == hk::Gait::Death)
        {
            const double Start = Foe->Wisp ? .15 : .2;
            Dissolve = FMath::Max(0.0, (P - Start) / (1 - Start));
            Color = FMath::Lerp(Hostile, Soul, static_cast<float>(FMath::SmoothStep(0.0, 0.35, P)));
            Glow *= 1.4 - P;
        }
        Body.Ember = Color * Glow;
        Body.Warning = Color * ((Foe->Wisp ? 1. : 1.2) * Body.Alarm);
        Body.Paint(Enemies[I], Framed, Dissolve);
        if (I < 2) { Flashes[I] = 0.3 * Body.Flinch.Strength(Framed); Gone[I] = Dissolve; }
        Scene.Foes[I]->Mesh->SetCastShadow(Dissolve < 0.55);
    }
#if !UE_BUILD_SHIPPING
    if (Tick > 0 && Tick < 256 && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureColor")))
        UE_LOG(LogTemp, Display, TEXT("Pond tint %d %.8f %.8f %.8f %.8f %.8f"),
            Tick, HeroFlash, Flashes[0], Gone[0], Flashes[1], Gone[1]);
#endif
}

void FPondColors::PaintSteel(const FPondMatch& Scene, double Dt)
{
    const auto& R = Scene.Round;
    const auto* Target = Scene.Intro ? nullptr : R.Target.Find(R.Foes);
    for (const auto& Blade : Scene.DrawnBlades())
    {
        const int32 I = Blade.Slot;
        auto& L = Lights[I];
        if (L.Id != Blade.Id)
        {
            int32 Found = I + 1;
            while (Found < FPondMatch::Capacity && Lights[Found].Id != Blade.Id) ++Found;
            L = Found < FPondMatch::Capacity ? Lights[Found] : FBladeLight{};
            L.Id = Blade.Id;
        }
        L.Age += Dt;
        double Glow = 1, Aura = 0;
        switch (Blade.Phase)
        {
        case hk::BladePhase::Aim: Glow = 1.6; Aura = 0.3; break;
        case hk::BladePhase::Flight: Glow = 2; Aura = 0.6; break;
        case hk::BladePhase::Hold: Glow = 1.25; Aura = 0.1; break;
        case hk::BladePhase::Recall: Glow = 1.8; Aura = 0.45; break;
        default: break;
        }
        const bool Slash = Blade.Kind == hk::BladeKind::Slash;
        const bool Answer = Target && Blade.Phase == hk::BladePhase::Orbit &&
            Blade.Kind == (Target->Wisp ? hk::BladeKind::Pierce : hk::BladeKind::Slash);
        if (Answer && !L.Called) L.Flare = 1;
        L.Called = Answer;
        L.Answer = FMath::Lerp(L.Answer, Answer ? 1.0 : 0.0, 1 - FMath::Exp(-9 * Dt));
        L.Flare *= FMath::Exp(-2.2 * Dt);
        const double Eager = L.Answer * (0.62 + 0.38 * L.Flare);
        const double Ease = 1 - FMath::Exp(-14 * Dt);
        L.Glow = FMath::Lerp(L.Glow, Glow, Ease);
        L.Aura = FMath::Lerp(L.Aura, Aura, Ease);
        const double Forming = 1 - FMath::SmoothStep(0.0, 0.55, L.Age);
        const auto Color = FLinearColor::FromSRGBColor(Slash ? FColor(220, 236, 255) :
            Blade.Kind == hk::BladeKind::Pierce ? FColor(91, 155, 255) : FColor(47, 208, 140));
        constexpr double Tiers[] = {0, 1.6, 2.4, 3.2, 4.2, 5.5};
        const double Peak = (L.Glow + Forming + 0.9 * Eager) * Tiers[Blade.Tier] * (Slash ? 0.5 : 1.0);
        const double Halo = L.Aura + 0.5 * Eager;
        Steel[I].Paint(Color * Peak, Color * Halo, 0);
        // The five title meshes are still fading when these slots are acquired.
        const double Clock = (5 + I) * 1.7 + L.Age;
        const float Thin = static_cast<float>(Scene.BladeVeil(I));
        for (auto* Slot : Steel[I].Slots)
        {
            Slot->SetScalarParameterValue(TEXT("PondBladeTime"), Clock);
            Slot->SetScalarParameterValue(TEXT("PondThin"), Thin);
        }
#if !UE_BUILD_SHIPPING
        if (Thin > 0 && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureVeil")))
        {
            int32 Applied = 0;
            for (auto* Slot : Steel[I].Slots)
                if (Slot->K2_GetScalarParameterValue(TEXT("PondThin")) == Thin) ++Applied;
            UE_LOG(LogTemp, Display, TEXT("Pond veil %d blade %d thin %.8f applied %d of %d"),
                   Tick, Blade.Id, Thin, Applied, Steel[I].Slots.Num());
        }
        if (Tick > 0 && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureColor")))
            UE_LOG(LogTemp, Display, TEXT("Pond steel %d %d %.8f %.8f %.8f"), Tick, I, Peak, Halo, Clock);
#endif
    }
}
