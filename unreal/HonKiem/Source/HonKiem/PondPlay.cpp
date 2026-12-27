#include "PondScene.h"
#include "PondMetrics.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/PlayerController.h"
#include "Engine/World.h"
#include "PondMatch.h"
#include "PondController.h"
#include "PondDesktop.h"
#include "PondInk.h"
#include "PondRibbons.h"
#include "PondPieces.h"
#include "PondColors.h"
#include "PondAudio.h"
#include "PondPose.h"

#include "Components/PoseableMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "HAL/PlatformMisc.h"
#include "HAL/PlatformTime.h"
#include "UnrealClient.h"

FVector APondScene::WorldPoint(const FVector& Local) const
{
    return Arena->GetComponentTransform().TransformPosition(Local);
}

FPondPose* APondScene::AddHusk()
{
    auto* Enemy = NewObject<UPoseableMeshComponent>(this);
    Enemy->SetSkinnedAssetAndUpdate(HuskPose->Mesh->GetSkinnedAsset());
    Enemy->SetupAttachment(Arena);
    Enemy->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Enemy->SetGenerateOverlapEvents(false);
    Enemy->RegisterComponent();
    if (!Enemy->IsRegistered()) return nullptr;
    Parts.Add(FString::Printf(TEXT("husk%d"), ExtraHusks.Num() + 2), Enemy);
    auto Body = MakeShared<FPondPose>();
    if (!Body->Bind(Enemy, TEXT("husk/"), Clips) || !Colors->BindFoe(Enemy)) return nullptr;
    ExtraHusks.Add(Body);
    return ExtraHusks.Last().Get();
}

bool APondScene::SetupMatch(const TSharedPtr<FJsonObject>& Objects)
{
    const auto Bank = Objects->GetObjectField(TEXT("blades"));
    if (!Bank || !HeroPose || !HuskPose) return false;
    auto NewMatch = MakeShared<FPondMatch>();
    NewMatch->Hero = HeroPose.Get();
    Colors = MakeShared<FPondColors>();
    if (!Colors->BindFoe(HuskPose->Mesh)) return false;
    NewMatch->Foes.Add(HuskPose.Get());
    NewMatch->Views.AddDefaulted();
    NewMatch->MoreFoes = [this](bool Wisp) -> FPondPose* {
        if (!Wisp) return AddHusk();
        if (!WispModel && !LoadWisp()) return nullptr;
        auto* Next = AddWisp();
        return Next && Colors->BindFoe(Next->Mesh) ? Next : nullptr;
    };
    for (const TCHAR* Kind : {TEXT("slash"), TEXT("pierce"), TEXT("crush")})
        for (int32 Index = 1; Index <= 3; ++Index)
        {
            const auto Path = Bank->GetStringField(FString::Printf(TEXT("blade_%s_%d"), Kind, Index));
            if (!Path.StartsWith(TEXT("/Game/Generated/blades/")) || Path.Contains(TEXT(".."))) return false;
            auto* Asset = LoadObject<UStaticMesh>(nullptr, *Path);
            if (!Asset) return false;
            BladeForms.Add(Asset);
        }
    for (int32 Slot = 0; Slot < FPondMatch::Capacity; ++Slot)
    {
        auto* Part = NewObject<UStaticMeshComponent>(this);
        Part->SetupAttachment(Arena);
        Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->SetGenerateOverlapEvents(false);
        Part->SetVisibility(false);
        Part->RegisterComponent();
        if (!Part->IsRegistered()) return false;
        NewMatch->Blades[Slot] = Part;
        Parts.Add(FString::Printf(TEXT("blade%d"), Slot), Part);
    }
    if (FApp::CanEverRender())
    {
        NewMatch->Pieces = MakeShared<FPondPieces>();
        if (!NewMatch->Pieces->Setup()) return false;
    }
    NewMatch->Wear = [this, Pieces = NewMatch->Pieces](int32 Slot, UStaticMeshComponent* Part, const hk::PondBlade& Blade) {
        if (Blade.Tier < 1 || Blade.Tier > 5) return false;
        const int32 Form = static_cast<int32>(Blade.Kind) * 3 + (Blade.Tier - 1) / 2;
        if (!BladeForms.IsValidIndex(Form)) return false;
        auto* Asset = BladeForms[Form].Get();
        auto& Tint = Colors->Steel[Slot];
        if (Pieces)
        {
            if (Pieces->IsBound(Slot, Form)) return true;
            if (!Pieces->Bind(Slot, Form, Part, Tint)) return false;
        }
        else
        {
            if (Asset == Part->GetStaticMesh()) return true;
            Part->EmptyOverrideMaterials();
            if (!Part->SetStaticMesh(Asset)) return false;
            Tint.Slots.Reset();
            if (!Tint.Attach(Part)) return false;
        }
        const auto Box = Asset->GetBoundingBox();
        if (!Box.IsValid || Box.Max.Z <= Box.Min.Z) return false;
        for (auto* Material : Tint.Slots)
        {
            Material->SetScalarParameterValue(TEXT("PondBaseZ"), Box.Min.Z);
            Material->SetScalarParameterValue(TEXT("PondSpanZ"), Box.Max.Z - Box.Min.Z);
        }
        return true;
    };
    if (FApp::CanEverRender())
    {
        NewMatch->Ribbons = MakeShared<FPondRibbons>();
        if (!NewMatch->Ribbons->Setup(this, Arena)) return false;
    }
    if (!NewMatch->Start(true)) return false;
    for (const TCHAR* Id : {TEXT("player"), TEXT("ronin_hat"), TEXT("ronin_sheath"), TEXT("ronin_katana"),
                            TEXT("ronin_scarf_L"), TEXT("ronin_scarf_R")})
        if (!Colors->Player.Attach(Cast<UMeshComponent>(Parts.FindRef(Id).Get()))) return false;
    Colors->Update(*NewMatch, 0);
    Audio = NewObject<UPondAudio>(this);
    if (!Audio->Load(this))
    {
        UE_LOG(LogTemp, Error, TEXT("Pond audio failed. Run effects.py --install before cooking."));
        return false;
    }
    // NullRHI control and replay probes have no material resources. Keep every
    // effect and its blend-mode checks mandatory when rendering the scene.
    if (FApp::CanEverRender())
    {
        Ink = MakeShared<FPondInk>();
        if (!Ink->Setup(this, Arena))
        {
            UE_LOG(LogTemp, Error, TEXT("Pond effect setup failed. Check the cooked materials and input data."));
            return false;
        }
    }
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemTouchPreview"))) NewMatch->Touch.Visible = true;
#endif
    Match = NewMatch;
#if !UE_BUILD_SHIPPING
    if (bWaveCapture) return LoadWaveTape();
#endif
    return true;
}

void APondScene::EndPlay(const EEndPlayReason::Type Reason)
{
    if (Audio) Audio->Stop();
    Desktop.Reset();
    Super::EndPlay(Reason);
}

void APondScene::RunMatch(double Dt)
{
    auto Fail = [&]() {
        UE_LOG(LogTemp, Error, TEXT("Pond match stopped at tick %d"), Match->Round.Tick);
        SetActorTickEnabled(false);
        if (bRoundCapture || Metrics) FPlatformMisc::RequestExitWithStatus(false, 1);
    };
#if !UE_BUILD_SHIPPING
    if (bRoundCapture && !bWaveCapture && TestRound == 0 && Match->Round.Tick == 0 && Frames == 90)
    {
        Match->Paused = Match->Intro = true;
        FScreenshotRequest::RequestScreenshot(TEXT("PondIntro.png"), true, true);
        return;
    }
    if (bRoundCapture && Match->Intro)
    {
        if (FScreenshotRequest::IsScreenshotRequested()) return;
        Match->Paused = Match->Intro = false;
    }
#endif
    const double Elapsed = bRoundCapture ? hk::TickSeconds : Dt;
    bool Demo = bRoundCapture && !bWaveCapture && TestRound != 1;
#if !UE_BUILD_SHIPPING
    if (Metrics) Demo = Metrics->Automatic();
#endif
    if (Desktop)
    {
        auto* Pad = Cast<APondController>(GetWorld()->GetFirstPlayerController());
        if (!Pad || !Desktop->Poll(*Pad, *Match, *Audio))
        {
            if (bWaveCapture) return Fail();
            UE_LOG(LogTemp, Error, TEXT("Pond interface unavailable, pausing"));
            Desktop.Reset();
            Match->Paused = true;
            Match->ResetInput();
        }
        else Pad->PollMenuPad(*Desktop, *Match, Elapsed);
    }
    if (bWaveCapture && Desktop && !Desktop->Ready())
    {
        if (Frames > 600) return Fail();
        return;
    }
    if (!Match->Advance(Elapsed, FPlatformTime::Seconds() * 1000.0, Demo))
        return Fail();
    if (Desktop && Match->Intro && !Match->ShowTitle(Desktop->Ready() ? Elapsed : 0)) return Fail();
    Match->Lens.Update(*Match, Elapsed);
    Colors->Update(*Match, Match->Lens.Time);
    Audio->Update(this, *Match);
    if (Desktop) Desktop->Present(*Match, Dt);
    if (Ink) Ink->Update(*Match);
    Grade(Elapsed);

#if !UE_BUILD_SHIPPING
    if (Metrics)
    {
        int32 W = 0, H = 0;
        if (const auto* Controller = GetWorld()->GetFirstPlayerController()) Controller->GetViewportSize(W, H);
        const auto Result = Metrics->Record(*Match, W, H, GetWorld());
        if (Result == FPondMetrics::Result::Failed) return Fail();
        if (Result == FPondMetrics::Result::Reload)
        {
            SetActorTickEnabled(false);
            UGameplayStatics::OpenLevel(this, FName(TEXT("/Engine/Maps/Entry")));
            return;
        }
        if (Result == FPondMetrics::Result::Complete)
        {
            SetActorTickEnabled(false);
            FPlatformMisc::RequestExit(false);
        }
        return;
    }
    if (bWaveCapture) return CheckWave();
    if (!bRoundCapture) return;
    const auto& Sim = Match->Round;
    if (Frames > 4000 || Sim.Tick > 1500) return Fail();
    if (TestRound != 1 && (Sim.State == hk::RoundState::Playing || Match->EndSeconds == 0) &&
        FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureLive")))
    {
        FString Bones;
        const auto Append = [](FString& Values, const FTransform& T)
        {
            const auto P = T.GetTranslation();
            const auto Q = T.GetRotation();
            const auto S = T.GetScale3D();
            Values += FString::Printf(TEXT(",[%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f,%.10f]"),
                P.X, P.Y, P.Z, Q.X, Q.Y, Q.Z, Q.W, S.X, S.Y, S.Z);
        };
        const auto* Body = Match->Hero->Mesh;
        for (const FName Name : {FName(TEXT("root")), FName(TEXT("hand_R")), FName(TEXT("hand_L")),
             FName(TEXT("socket_hand_R")), FName(TEXT("socket_hand_L")), FName(TEXT("socket_sheath")),
             FName(TEXT("socket_blade_base")), FName(TEXT("socket_blade_tip"))})
        {
            if (!Body->DoesSocketExist(Name)) return Fail();
            const auto T = Body->GetSocketTransform(Name).GetRelativeTransform(Arena->GetComponentTransform());
            if (!T.IsValid()) return Fail();
            Append(Bones, T);
        }
        FString Fan;
        for (const auto& Blade : Sim.Pair->Blades)
        {
            const auto* Part = Match->Blades[Blade.Slot];
            if (!Part || !Part->GetRelativeTransform().IsValid()) return Fail();
            Append(Fan, Part->GetRelativeTransform());
        }
        UE_LOG(LogTemp, Display, TEXT("Pond fan [%d,%d,%.10f%s]"), TestRound, Sim.Tick, Match->Frame.Alpha, *Fan);
        UE_LOG(LogTemp, Display, TEXT("Pond live [%d,%d,%.10f%s]"), TestRound, Sim.Tick, Match->Frame.Alpha, *Bones);
    }
    for (const auto& C : Match->Cues)
        UE_LOG(LogTemp, Display, TEXT("Pond event %d tick %d kind %d foe %d value %.0f"), TestRound, C.Tick,
            static_cast<int32>(C.Event.Type), C.Event.Foe, C.Event.Value);
    if (FScreenshotRequest::IsScreenshotRequested()) return;
    const bool End = Sim.State != hk::RoundState::Playing;
    if (TestRound == 0 && (Sim.Tick == 64 || Sim.Tick == 116 || Sim.Tick == 157 || Sim.Tick == 163 ||
        Sim.Tick == 181 || Sim.Tick == 195 || Sim.Tick == 206 || Sim.Tick == 211) &&
        SavedTick != Sim.Tick)
    {
        SavedTick = Sim.Tick;
        FScreenshotRequest::RequestScreenshot(FString::Printf(TEXT("PondAt%d-.png"), Sim.Tick), true, true);
    }
    if (TestRound == 1 && Sim.Tick == 187 && SavedTick != 187)
    {
        SavedTick = 187;
        FScreenshotRequest::RequestScreenshot(TEXT("PondClaw.png"), true, true);
    }
    if (!End) return;
    const bool Win = TestRound != 1;
    if (Sim.Tick != (Win ? 268 : 1178) || Sim.Kills != (Win ? 2 : 0) || Sim.Collected != (Win ? 3 : 0) ||
        Sim.State != (Win ? hk::RoundState::Victory : hk::RoundState::Defeat)) return Fail();
    if (Match->EndSeconds < (Win ? 0.6 : 1.8)) return;
    if (SavedTick != Sim.Tick)
    {
        SavedTick = Sim.Tick;
        UE_LOG(LogTemp, Display, TEXT("Pond result %d tick %d hp %.1f kills %d souls %d"), TestRound,
            Sim.Tick, Sim.Health, Sim.Kills, Sim.Collected);
        FScreenshotRequest::RequestScreenshot(Win ? TEXT("PondWon.png") : TEXT("PondLost.png"), true, true);
        return;
    }
    if (++TestRound == 3)
    {
        if (!Audio->CheckMix(this)) return Fail();
        UE_LOG(LogTemp, Display, TEXT("Pond match checks complete"));
        SetActorTickEnabled(false);
        FPlatformMisc::RequestExit(false);
        return;
    }
    SavedTick = 0;
    if (!Match->Start(TestRound != 1)) return Fail();
#endif
}
