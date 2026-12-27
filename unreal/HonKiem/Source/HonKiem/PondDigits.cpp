#include "Sim/PondDigits.h"
#include "PondInk.h"
#include "PondMatch.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/JsonSerializer.h"

bool FPondInk::SetupDigits(AActor* Owner, USceneComponent* Arena)
{
    FString Text;
    TSharedPtr<FJsonObject> Data;
    const TArray<TSharedPtr<FJsonValue>>* Steps = nullptr;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir() / TEXT("PondDigits/Data/Digits.json"))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Data) || !Data ||
        Data->GetStringField(TEXT("revision")) != TEXT("09d97f40b903b91ea73883817802f3e9f656b5d9") ||
        Data->GetNumberField(TEXT("width")) != 1100 || Data->GetNumberField(TEXT("height")) != 128 ||
        !Data->TryGetArrayField(TEXT("advance"), Steps) || Steps->Num() != 11) return false;
    for (int32 I = 0; I < Steps->Num(); ++I)
    {
        double Width;
        if (!(*Steps)[I]->TryGetNumber(Width) || !(Width > .3 && Width < .7)) return false;
        Figures.Advance[I] = Width;
    }
    if (!Digits.Setup(Owner, Arena, TEXT("/Game/PondDigits/Numbers.Numbers"), 21)) return false;
    Digits.Mesh->SetHiddenInSceneCapture(true);
    return true;
}

void FPondInk::DrawDigits(const FPondMatch& Match)
{
    FVector Eye, Target, Right, Up, Ahead;
    double Bank;
    float Fov;
    Match.Lens.Frame(Match.DisplayAspect, Eye, Target, Bank, Fov);
    Match.Lens.Axes(Match.DisplayAspect, Right, Up, Ahead);
    Eye *= .01;
    const double Span = 2 * FMath::Tan(FMath::DegreesToRadians(Match.Lens.Shot.Field * .5));
    Digits.Reset();
    Figures.Draw(Now, [&](const hk::PondDigits::Glyph& G) {
        const FVector At(G.X, G.Z, G.Y);
        const double Unit = ((At - Eye) | Ahead) * Span * G.Height;
        if (Unit <= 0) return;
        Digits.Quad(Digits.Points.Num());
        for (double Y : {-.5, .5})
            for (double X : {-.5, .5})
            {
                const auto P = At + (Right * (X * (100. / 128) + G.Offset) + Up * Y) * Unit;
                // The PNG's top row is V=0. Avoid clamping HDR face colours to an 8-bit vertex.
                Digits.Vertex(P, {(G.Cell + X + .5) / 11, .5 - Y}, {G.R, G.G}, {G.B, G.Opacity}, {0, 0}, FColor::White);
            }
    });
    Digits.Flush();
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureDigits")) && Digits.Count)
        UE_LOG(LogTemp, Display, TEXT("Pond digits %d glyphs %d vertices %d height %.8f"), Match.Round.Tick,
               Digits.Count / 4, Digits.Count, (Digits.Points[2] - Digits.Points[0]).Size());
#endif
}
