#include "PondPicture.h"

#include "PondSurface.h"
#include "Sim/PondInscription.h"
#include "Engine/GameViewportClient.h"
#include "HAL/FileManager.h"
#include "HighResScreenshot.h"
#include "ImageCore.h"
#include "ImageUtils.h"
#include "Misc/Base64.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "UnrealClient.h"

namespace
{
void Result(const TSharedPtr<FPondSurface>& Host, int32 Ticket, bool Saved)
{
    if (Host) Host->Script(FString::Printf(TEXT("window.honkiem.printed(%d,%s)"), Ticket,
                                         Saved ? TEXT("true") : TEXT("false")));
}
}

FPondPicture::~FPondPicture()
{
    if (Busy()) UGameViewportClient::OnScreenshotCaptured().Remove(Handle);
}

bool FPondPicture::Prepare(const FString& Seal)
{
    TArray<uint8> Bytes;
    if (Seal.Len() > hk::PondInscription::MaxEncoded || !FBase64::Decode(Seal, Bytes) ||
        !hk::PondInscription::Dimensions({Bytes.GetData(), size_t(Bytes.Num())}, Wanted.X, Wanted.Y)) return false;
    FImage Stamp;
    if (!FImageUtils::DecompressImage(Bytes.GetData(), Bytes.Num(), Stamp) ||
        Stamp.SizeX != Wanted.X || Stamp.SizeY != Wanted.Y || Stamp.NumSlices != 1) return false;
    Stamp.ChangeFormat(ERawImageFormat::BGRA8, EGammaSpace::sRGB);
    Overlay.Append(Stamp.AsBGRA8().GetData(), Wanted.X * Wanted.Y);
    return true;
}

void FPondPicture::Save(FViewport* View, const TSharedPtr<FPondSurface>& Host, int32 Request, int32 Wave, const FString& Seal)
{
    if (!View || Busy() || FScreenshotRequest::IsScreenshotRequested() || GIsHighResScreenshot ||
        UGameViewportClient::OnScreenshotCaptured().IsBound())
    {
        Result(Host, Request, false);
        return;
    }
    Ticket = Request;
    Surface = Host;
    WaveNumber = Wave;
    if (!Prepare(Seal)) return Finish(false);
    Started = FPlatformTime::Seconds();
    Handle = UGameViewportClient::OnScreenshotCaptured().AddSP(AsShared(), &FPondPicture::Captured);
    if (View->GetSizeXY() == Wanted) FScreenshotRequest::RequestScreenshot(false);
    else if (!GetHighResScreenshotConfig().SetResolution(Wanted.X, Wanted.Y) || !View->TakeHighResScreenShot())
        Finish(false);
}

void FPondPicture::Captured(int32 Width, int32 Height, const TArray<FColor>& Pixels)
{
    if (Wanted != FIntPoint(Width, Height) || Pixels.Num() != Overlay.Num()) return Finish(false);
    for (int32 I = 0; I < Pixels.Num(); ++I)
    {
        const auto& P = Pixels[I];
        auto& S = Overlay[I];
        using hk::PondInscription;
        S = FColor(PondInscription::Over(P.R, S.R, S.A), PondInscription::Over(P.G, S.G, S.A),
                   PondInscription::Over(P.B, S.B, S.A), 255);
    }
    TArray64<uint8> Png;
    const FImageView Image(Overlay.GetData(), Width, Height);
    if (!FImageUtils::CompressImage(Png, TEXT("png"), Image) || Png.IsEmpty()) return Finish(false);
    const FString Folder = FPaths::ProjectSavedDir() / TEXT("Screenshots/Mac");
    const FString Name = FString::Printf(TEXT("hon-kiem-wave-%d-spring-%s.png"), WaveNumber,
                                         *FGuid::NewGuid().ToString(EGuidFormats::Digits));
    const bool Saved = IFileManager::Get().MakeDirectory(*Folder, true) &&
        FFileHelper::SaveArrayToFile(Png, *(Folder / Name), &IFileManager::Get(), FILEWRITE_NoReplaceExisting);
    if (Saved) UE_LOG(LogTemp, Display, TEXT("Pond picture %d x %d saved %s"), Width, Height, *Name);
    Finish(Saved);
}

void FPondPicture::Poll()
{
    if (Busy() && FPlatformTime::Seconds() - Started > 15) Finish(false);
}

void FPondPicture::Finish(bool Saved)
{
    if (Busy())
    {
        UGameViewportClient::OnScreenshotCaptured().Remove(Handle);
        Handle.Reset();
    }
    Overlay.Empty();
    Result(Surface.Pin(), Ticket, Saved);
    Surface.Reset();
}
