#include "PondScene.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "PondSurface.h"
#include "PondDesktop.h"
#include "PondMetrics.h"
#include "PondPose.h"
#include "PondMatch.h"
#include "PondController.h"

#include "Animation/AnimSequence.h"
#if WITH_EDITOR
#include "AssetCompilingManager.h"
#include "ShaderCompiler.h"
#endif
#include "Camera/CameraTypes.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformMisc.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"

namespace
{
// The importer has already exchanged Y and Z on vertices and animation data.
bool ReadLocal(const FJsonObject& Local, FTransform& Out)
{
    const auto& P = Local.GetArrayField(TEXT("p"));
    const auto& Q = Local.GetArrayField(TEXT("q"));
    const auto& S = Local.GetArrayField(TEXT("s"));
    if (P.Num() != 3 || S.Num() != 3 || Q.Num() != 4) return false;
    const FQuat Rotation(-Q[0]->AsNumber(), -Q[2]->AsNumber(), -Q[1]->AsNumber(), Q[3]->AsNumber());
    if (!Rotation.IsNormalized()) return false;
    Out = FTransform(Rotation,
        FVector(P[0]->AsNumber(), P[2]->AsNumber(), P[1]->AsNumber()) * 100.0,
        FVector(S[0]->AsNumber(), S[2]->AsNumber(), S[1]->AsNumber()));
    return Out.IsValid() && Out.GetScale3D().GetMin() > 0;
}

bool ValidPath(const FString& Path, const FString& Asset)
{
    return Path.StartsWith(TEXT("/Game/Generated/") + Asset + TEXT("/")) && !Path.Contains(TEXT(".."));
}
}

APondScene::APondScene()
{
    PrimaryActorTick.bCanEverTick = true;
    RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("SceneRoot"));
    Arena = CreateDefaultSubobject<USceneComponent>(TEXT("Arena"));
    Arena->SetupAttachment(RootComponent);
    Arena->SetRelativeRotation(FRotator(0, -90, 0));
}

namespace
{
bool WantsFight()
{
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemBenchmark"))) return true;
#endif
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemPlay"))) return true;
    for (const TCHAR* Flag : {TEXT("HonKiemPond"), TEXT("HonKiemPondCapture"), TEXT("HonKiemPoseCapture"),
                              TEXT("HonKiemProbeCapture"), TEXT("HonKiemProbe")})
        if (FParse::Param(FCommandLine::Get(), Flag)) return false;
    return FPaths::FileExists(FPaths::ProjectContentDir() / TEXT("Generated/PondData/Scene.json"));
}
}

bool APondScene::Requested()
{
    return FParse::Param(FCommandLine::Get(), TEXT("HonKiemControlsCapture")) ||
           WantsFight() ||
           FParse::Param(FCommandLine::Get(), TEXT("HonKiemRoundCapture")) ||
           FParse::Param(FCommandLine::Get(), TEXT("HonKiemPond")) ||
           FParse::Param(FCommandLine::Get(), TEXT("HonKiemPoseCapture")) ||
           FParse::Param(FCommandLine::Get(), TEXT("HonKiemPondCapture"));
}

bool APondScene::Place(const TSharedPtr<FJsonObject>& Row, const TSharedPtr<FJsonObject>& Objects)
{
    if (!Row) return false;
    const FString Id = Row->GetStringField(TEXT("id"));
    const FString Asset = Row->GetStringField(TEXT("asset"));
    const FString Node = Row->GetStringField(TEXT("node"));
    if (Id.IsEmpty() || Parts.Contains(Id)) return false;
    const auto Group = Objects->GetObjectField(Asset);
    if (!Group) return false;
    const FString Path = Group->GetStringField(Node);
    FTransform Local;
    const auto Location = Row->GetObjectField(TEXT("local"));
    if (!ValidPath(Path, Asset) || !Location || !ReadLocal(*Location, Local)) return false;

    FString Parent, Socket;
    Row->TryGetStringField(TEXT("parent"), Parent);
    Row->TryGetStringField(TEXT("socket"), Socket);
    USceneComponent* Anchor = Parent.IsEmpty() ? Arena.Get() : Parts.FindRef(Parent).Get();
    const FName SocketName = Socket.IsEmpty() ? NAME_None : FName(*Socket);
    if (!Anchor || (!SocketName.IsNone() && !Anchor->DoesSocketExist(SocketName))) return false;

    UMeshComponent* Part;
    UAnimSequence* Initial = nullptr;
    if (Id == TEXT("player") || Id == TEXT("husk"))
    {
        USkeletalMesh* Model = LoadObject<USkeletalMesh>(nullptr, *Path);
        Initial = Clips.FindRef(Asset + TEXT("/idle")).Get();
        if (!Model || !Initial || Model->GetSkeleton() != Initial->GetSkeleton()) return false;
        auto* Character = NewObject<UPoseableMeshComponent>(this);
        Character->SetSkinnedAssetAndUpdate(Model);
        Part = Character;
    }
    else
    {
        auto* Model = LoadObject<UStaticMesh>(nullptr, *Path);
        if (!Model) return false;
        auto* Rigid = NewObject<UStaticMeshComponent>(this);
        Rigid->SetStaticMesh(Model);
        if (Id == TEXT("bell_body"))
        {
            // The rack and bell share bronze in the GLB. Only the bell body is smoother.
            auto* Bell = Rigid->CreateDynamicMaterialInstance(0);
            if (!Bell) return false;
            Bell->SetScalarParameterValue(TEXT("PondDetail"), .35f);
        }
        Part = Rigid;
    }
    Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Part->SetGenerateOverlapEvents(false);
    Part->SetupAttachment(Anchor, SocketName);
    Part->SetRelativeTransform(Local);
    Part->RegisterComponent();
    if (Initial)
    {
        auto* Character = CastChecked<UPoseableMeshComponent>(Part);
        auto& Pose = Id == TEXT("player") ? HeroPose : HuskPose;
        Pose = MakeShared<FPondPose>();
        if (!Pose->Bind(Character, Asset + TEXT("/"), Clips)) return false;
        Character->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
    }
    Parts.Add(Id, Part);
    return Part->IsRegistered();
}

bool APondScene::LoadPond()
{
    const FString Source = FPaths::ProjectContentDir() / TEXT("Generated/PondData/Scene.json");
    FString Text;
    if (!FFileHelper::LoadFileToString(Text, *Source)) return false;
    TSharedPtr<FJsonObject> Scene;
    if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Scene) || !Scene ||
        Scene->GetIntegerField(TEXT("version")) != 1 ||
        Scene->GetStringField(TEXT("revision")) != TEXT("09d97f40b903b91ea73883817802f3e9f656b5d9")) return false;
    const auto Objects = Scene->GetObjectField(TEXT("objects"));
    if (!Objects) return false;
    for (const FString& Asset : {FString(TEXT("ronin")), FString(TEXT("husk"))})
    {
        const auto Entries = Objects->GetObjectField(Asset);
        if (!Entries) return false;
        for (const auto& Pair : Entries->Values)
        {
            const FString Path = Pair.Value->AsString();
            if (!ValidPath(Path, Asset)) return false;
            if (!Path.Contains(TEXT("/SkeletalMeshes/")) || Pair.Key.ToView().EndsWith(TEXT("_body"))) continue;
            auto* Clip = LoadObject<UAnimSequence>(nullptr, *Path);
            if (!Clip || Clip->GetPlayLength() <= 0) return false;
            Clips.Add(Asset + TEXT("/") + *Pair.Key, Clip);
        }
    }
    if (Clips.Num() != 38) return false;
    for (const auto& Entity : Scene->GetArrayField(TEXT("entities")))
    {
        if (!Place(Entity->AsObject(), Objects))
        {
            UE_LOG(LogTemp, Error, TEXT("Pond entity failed after %d parts"), Parts.Num());
            return false;
        }
    }
    if (Parts.Num() != 43 || !Spring(Scene) || !PlantTrees() || !MakeSky() || !PrepareFilm() ||
        (FApp::CanEverRender() && !AddPetals())) return false;
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemPoseCapture")))
    {
        if (!LoadWisp() || !AddWisp()) return false;
        Wisps[0]->Placement.SetLocation(FVector(184, 172, 0));
        if (!Wisps[0]->Seek(TEXT("bolt_windup"), .55)) return false;
    }
#endif
    return !(bRoundCapture || FParse::Param(FCommandLine::Get(), TEXT("HonKiemControlsCapture")) ||
             WantsFight()) ||
        SetupMatch(Objects);
}

void APondScene::Illuminate(FVector Towards, FColor Color, float Intensity, bool Shadows)
{
    auto* Light = NewObject<UDirectionalLightComponent>(this);
    Light->SetupAttachment(RootComponent);
    Light->SetMobility(EComponentMobility::Movable);
    Light->SetRelativeRotation((-Towards).Rotation());
    Light->SetLightColor(FLinearColor::FromSRGBColor(Color));
    Light->SetIntensity(Intensity);
    Light->SetForwardShadingPriority(Shadows ? 1 : 0);
    Light->SetCastShadows(Shadows);
    Light->RegisterComponent();
}

void APondScene::BeginPlay()
{
    Super::BeginPlay();
#if !UE_BUILD_SHIPPING
    bWaveCapture = FParse::Param(FCommandLine::Get(), TEXT("HonKiemWaveCapture"));
    bRoundCapture = bWaveCapture || FParse::Param(FCommandLine::Get(), TEXT("HonKiemRoundCapture"));
#endif
    bCapture = bRoundCapture || FParse::Param(FCommandLine::Get(), TEXT("HonKiemControlsCapture")) ||
               FParse::Param(FCommandLine::Get(), TEXT("HonKiemPondCapture")) ||
               FParse::Param(FCommandLine::Get(), TEXT("HonKiemPoseCapture"));
#if !UE_BUILD_SHIPPING
    if (!bCapture && FParse::Param(FCommandLine::Get(), TEXT("HonKiemBenchmark")))
    {
        Metrics = MakeShared<FPondMetrics>();
        if (!Metrics->Begin())
        {
            UE_LOG(LogTemp, Error, TEXT("Pond workload needs rendering"));
            SetActorTickEnabled(false);
            FPlatformMisc::RequestExitWithStatus(false, 1);
            return;
        }
    }
#endif
    auto* Controller = GetWorld()->GetFirstPlayerController();
    if (!LoadPond() || !Controller)
    {
        UE_LOG(LogTemp, Error, TEXT("Pond load failed. Run stage.py --install-preview before cooking."));
        SetActorTickEnabled(false);
        if (bCapture || Metrics) FPlatformMisc::RequestExitWithStatus(false, 1);
        return;
    }
    if (!Match) Parts[TEXT("husk")]->SetRelativeLocation(FVector(178, -185, 0));
    Illuminate(FVector(5, 6, 11), FColor(255, 220, 202), 3.1f, true);
    // The web hemisphere and eight lantern contributions live in the surface materials.
    Controller->SetViewTarget(this);
    if (Match && !bCapture && !Metrics) Match->Paused = Match->Intro = true;
    bPreparing = Match.IsValid() && (!bCapture || bRoundCapture) && FApp::CanEverRender();
    WarmStart = FPlatformTime::Seconds();
    UE_LOG(LogTemp, Display, TEXT("Pond ready: %d parts, %d clips"), Parts.Num(), Clips.Num());
}

void APondScene::CalcCamera(float DeltaTime, FMinimalViewInfo& View)
{
    int32 W = 0, H = 0;
    if (auto* Controller = GetWorld()->GetFirstPlayerController()) Controller->GetViewportSize(W, H);
    const double Aspect = W > 0 && H > 0 ? static_cast<double>(W) / H : 16.0 / 9.0;
    FVector Eye, Focus;
    double Roll;
    const FPondLens Base;
    if (Match) Match->DisplayAspect = Aspect;
    if (Match && Match->Intro && !Match->Lens.Shot.Ready)
        Match->Lens.Shot.Update(hk::PondView::Title, Aspect, 0, 0, {}, {}, false, 0);
    const auto& Camera = Match ? Match->Lens : Base;
    Camera.Frame(Aspect, Eye, Focus, Roll, View.FOV);
    View.OffCenterProjectionOffset = FVector2D(Camera.Picture ? 0. : -Camera.Shot.Aside, 0);
    View.Location = WorldPoint(Eye);
    View.Rotation = (WorldPoint(Focus) - View.Location).Rotation();
    View.Rotation.Roll = Roll;
    View.AspectRatio = static_cast<float>(Aspect);
    View.AspectRatioAxisConstraint = AspectRatio_MaintainXFOV;
    View.bConstrainAspectRatio = false;
    View.PostProcessBlendWeight = 1.0f;
    auto& Settings = View.PostProcessSettings;
    Settings.bOverride_AutoExposureMethod = true;
    Settings.AutoExposureMethod = AEM_Manual;
    Settings.bOverride_AutoExposureApplyPhysicalCameraExposure = true;
    Settings.AutoExposureApplyPhysicalCameraExposure = false;
    Settings.bOverride_AutoExposureBias = true;
    Settings.AutoExposureBias = Film ? 0.f : -0.48f;
    if (Film)
    {
        Settings.bOverride_VignetteIntensity = true;
        Settings.VignetteIntensity = 0.f;
        Settings.bOverride_BloomThreshold = true;
        Settings.BloomThreshold = 1.f;
        Settings.AddBlendable(Film.Get(), 1.f);
        if (Paper && Camera.Painted()) Settings.AddBlendable(Paper.Get(), 1.f);
    }
    Settings.bOverride_MotionBlurAmount = true;
    Settings.MotionBlurAmount = 0;
    Reflect(View, W, H);
}

// Asset loads can finish before Metal has a drawable proxy. Keep tick zero and
// reject gameplay input until every visible part can actually reach the renderer.
bool APondScene::WaitForDrawables()
{
    int32 Waiting = 0;
    for (const auto& Item : Parts)
    {
        auto* Part = Cast<UPrimitiveComponent>(Item.Value.Get());
        if (Part && Part->IsVisible() && (Part->CheckPSOPrecachingAndBoostPriority() ||
            !Part->IsRenderStateCreated() || !Part->GetSceneProxy())) ++Waiting;
    }
    if (Waiting > 0) StableFrames = 0;
    else if (++StableFrames >= 3)
    {
        // In UE 5.9 BeginPlay can precede the native viewport. Attach once
        // Slate has rendered the scene, before unblocking gameplay input.
#if PLATFORM_MAC && !WITH_EDITOR && !UE_BUILD_SHIPPING
        const bool bWatch = bWaveCapture && FParse::Param(FCommandLine::Get(), TEXT("HonKiemWaveInterface"));
        if ((!bCapture || bWatch) && !Metrics)
        {
            const bool bProbe = !bWatch && FParse::Param(FCommandLine::Get(), TEXT("HonKiemInterfaceCapture"));
            if (auto Surface = FPondSurface::Open(GetWorld()->GetGameViewport(), bProbe || bWatch))
                Desktop = MakeShared<FPondDesktop>(MoveTemp(Surface), bProbe);
            else
            {
                UE_LOG(LogTemp, Error, TEXT("Pond UI could not attach to the game window"));
                if (bProbe || bWatch) FPlatformMisc::RequestExitWithStatus(false, 1);
            }
        }
#endif
        bPreparing = false;
        UE_LOG(LogTemp, Display, TEXT("Pond drawables ready in %.3f s at tick %d"),
               FPlatformTime::Seconds() - WarmStart, Match->Round.Tick);
        return false;
    }
    if ((bRoundCapture || Metrics) && FPlatformTime::Seconds() - WarmStart > 120)
    {
        UE_LOG(LogTemp, Error, TEXT("Pond blocked on %d render proxies"), Waiting);
        SetActorTickEnabled(false);
        FPlatformMisc::RequestExitWithStatus(false, 1);
    }
    return true;
}

void APondScene::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    Flicker(GetWorld()->GetTimeSeconds());
    MoveMoon(DeltaSeconds);
    DriftPetals();
    if (Match)
    {
#if !UE_BUILD_SHIPPING
        if (bCapture && !bRoundCapture)
        {
            auto* Controller = Cast<APondController>(GetWorld()->GetFirstPlayerController());
            SetActorTickEnabled(false);
            if (Controller && Controller->TestControls()) FPlatformMisc::RequestExit(false);
            else
            {
                UE_LOG(LogTemp, Error, TEXT("Pond controller checks failed"));
                FPlatformMisc::RequestExitWithStatus(false, 1);
            }
            return;
        }
#endif
#if WITH_EDITOR
        if (bRoundCapture && (FAssetCompilingManager::Get().GetNumRemainingAssets() ||
            (GShaderCompilingManager && GShaderCompilingManager->IsCompiling())))
        {
            Frames = 0;
            return;
        }
#endif
        if (bPreparing && WaitForDrawables()) return;
        if (!bRoundCapture || ++Frames >= 90) RunMatch(DeltaSeconds);
        return;
    }
    IdleSeconds += DeltaSeconds;
    for (auto* Body : { HeroPose.Get(), HuskPose.Get() })
    {
        if (!Body->Seek(TEXT("idle"), FMath::Fmod(IdleSeconds, Body->Duration(TEXT("idle")))))
        {
            UE_LOG(LogTemp, Error, TEXT("Failed to sample idle"));
            SetActorTickEnabled(false);
            if (bCapture) FPlatformMisc::RequestExitWithStatus(false, 1);
            return;
        }
    }
#if !UE_BUILD_SHIPPING
#if WITH_EDITOR
    if (bCapture && (FAssetCompilingManager::Get().GetNumRemainingAssets() ||
        (GShaderCompilingManager && GShaderCompilingManager->IsCompiling())))
    {
        Frames = 0;
        return;
    }
#endif
    if (bCapture && ++Frames >= 120 && !FScreenshotRequest::IsScreenshotRequested())
    {
        if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemPoseCapture")))
        {
            bCapture = false;
            const bool Ok = MeasurePoses();
            UE_LOG(LogTemp, Display, TEXT("Pond pose capture %s"), Ok ? TEXT("complete") : TEXT("failed"));
            if (Ok) FPlatformMisc::RequestExit(false);
            else FPlatformMisc::RequestExitWithStatus(false, 1);
        }
        else if (bRequestedShot)
        {
            bCapture = false;
            FPlatformMisc::RequestExit(false);
        }
        else
        {
            const auto* Hero = CastChecked<UPoseableMeshComponent>(Parts[TEXT("player")].Get());
            const FVector Hand = Hero->GetSocketTransform(TEXT("hand_R"), RTS_Component).GetLocation();
            UE_LOG(LogTemp, Display, TEXT("Pond idle hand_R %s"), *Hand.ToString());
            bRequestedShot = true;
            FScreenshotRequest::RequestScreenshot(TEXT("HonKiemPond.png"), false, true);
            UE_LOG(LogTemp, Display, TEXT("Pond capture %s"), *FScreenshotRequest::GetFilename());
        }
    }
#endif
}
