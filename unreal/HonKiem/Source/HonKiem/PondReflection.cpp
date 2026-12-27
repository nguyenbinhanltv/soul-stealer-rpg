#include "PondScene.h"

#include "Components/SceneCaptureComponent2D.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/TextureRenderTarget2D.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "PondMatch.h"

namespace
{
constexpr double Level = -6.; // environment.WATER_LEVEL in centimetres

// Tilt the reflected camera's near plane onto the water. In UE's reversed
// depth projection the near surface is at z = w and the far corner at z = 0.
// The right, up and forward axes of the camera are x, y and z in clip input.
FMatrix ReflectedProjection(const FMinimalViewInfo& View)
{
    FMatrix Lens = View.CalculateProjectionMatrix();
    const FRotationMatrix Rotation(View.Rotation);
    const FVector4 Plane(Rotation.GetUnitAxis(EAxis::Y).Z, Rotation.GetUnitAxis(EAxis::Z).Z,
                         Rotation.GetUnitAxis(EAxis::X).Z, View.Location.Z - Level);
    const FVector4 Far = Lens.Inverse().TransformFVector4(
        FVector4(FMath::Sign(Plane.X), FMath::Sign(Plane.Y), 0, 1));
    const double Extent = Dot4(Plane, Far);
    if (Extent > 1.e-6)
    {
        for (int32 I = 0; I < 4; ++I) Lens.M[I][2] = Lens.M[I][3] - Plane[I] / Extent;
    }
    return Lens;
}
}

bool APondScene::PrepareMirror(UStaticMeshComponent* Sheet)
{
    auto* Surface = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/PondMirror/PondReflection.PondReflection"));
    if (!Surface) return false;
    PlainSheet = Sheet->GetMaterial(0);
    ReflectingSheet = UMaterialInstanceDynamic::Create(Surface, this);
    Reflection = NewObject<USceneCaptureComponent2D>(this);
    Reflection->SetupAttachment(RootComponent);
    Reflection->CaptureSource = SCS_SceneColorHDRNoAlpha;
    Reflection->bCaptureEveryFrame = false;
    Reflection->bCaptureOnMovement = false;
    Reflection->bAlwaysPersistRenderingState = true;
    Reflection->bUseCustomProjectionMatrix = true;
    Reflection->ShowFlags.SetTemporalAA(false);
    Reflection->ShowFlags.SetMotionBlur(false);
    Reflection->ShowFlags.SetDynamicShadows(false);
    Reflection->ShowFlags.SetScreenSpaceReflections(false);
    Reflection->ShowFlags.SetPostProcessing(false);
    Reflection->HideComponent(Sheet);
    Reflection->RegisterComponent();
    return PlainSheet && ReflectingSheet && Reflection->IsRegistered();
}

void APondScene::Reflect(const FMinimalViewInfo& View, int32 Width, int32 Height)
{
    if (!Reflection || Width <= 0 || Height <= 0) return;
    auto* Sheet = Cast<UStaticMeshComponent>(Parts.FindRef(TEXT("water")).Get());
    if (!Sheet) return;
    const int32 Quality = Match ? Match->Quality : 2;
    if (!Quality || View.Location.Z <= Level)
    {
        if (Sheet->GetMaterial(0) != PlainSheet) Sheet->SetMaterial(0, PlainSheet);
        if (Reflection->TextureTarget)
        {
            Reflection->TextureTarget = nullptr;
            ReflectingSheet->SetTextureParameterValue(TEXT("Lake"), nullptr);
        }
        return;
    }
    const double Scale = Quality > 1 ? .5 : .35;
    const int32 X = FMath::Max(1, FMath::RoundToInt(Width * Scale));
    const int32 Y = FMath::Max(1, FMath::RoundToInt(Height * Scale));
    auto* Target = Reflection->TextureTarget.Get();
    const bool bResize = !Target || X != Target->SizeX || Y != Target->SizeY;
    if (!Target)
    {
        Target = NewObject<UTextureRenderTarget2D>(this);
        Target->ClearColor = FLinearColor::Black;
        Target->AddressX = Target->AddressY = TA_Clamp;
        Target->Filter = TF_Trilinear;
        Target->bAutoGenerateMips = true;
        Target->MipsSamplerFilter = TF_Bilinear;
        Target->InitCustomFormat(X, Y, PF_FloatRGBA, true);
        Reflection->TextureTarget = Target;
        ReflectingSheet->SetTextureParameterValue(TEXT("Lake"), Target);
        Sheet->SetMaterial(0, ReflectingSheet);
        UE_LOG(LogTemp, Display, TEXT("Pond reflection %d x %d"), X, Y);
    }
    else if (bResize)
    {
        Target->ResizeTarget(X, Y);
    }

    FMinimalViewInfo Look = View;
    Look.Location.Z = Level * 2 - View.Location.Z;
    Look.Rotation.Pitch *= -1;
    Look.Rotation.Roll *= -1;
    Look.OffCenterProjectionOffset.Y *= -1;
    const FMatrix Lens = ReflectedProjection(Look);
    // water.ts keeps the previous image when both camera and projection are
    // identical. Surface noise and glints continue to animate in the main view.
    if (!bResize && Reflection->GetComponentLocation().Equals(Look.Location, 1.e-8) &&
        Reflection->GetComponentQuat().Equals(Look.Rotation.Quaternion(), 1.e-10) &&
        Reflection->CustomProjectionMatrix.Equals(Lens, 1.e-10)) return;
    Reflection->SetWorldLocationAndRotation(Look.Location, Look.Rotation);
    Reflection->FOVAngle = View.FOV;
    Reflection->CustomProjectionMatrix = Lens;
    Reflection->CaptureSceneDeferred();
}
