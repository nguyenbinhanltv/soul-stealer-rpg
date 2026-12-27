#include "PondHUD.h"
#include "PondMatch.h"
#include "PondInk.h"
#include "PondScene.h"

#include "Application/SlateApplicationBase.h"
#include "CanvasItem.h"
#include "Camera/PlayerCameraManager.h"
#include "Engine/Canvas.h"
#include "Engine/Font.h"
#include "Fonts/CompositeFont.h"
#include "Fonts/SlateFontInfo.h"
#include "GameFramework/PlayerController.h"
#include "Misc/CommandLine.h"
#include "Misc/Paths.h"

namespace
{
const FLinearColor Paper = FLinearColor::FromSRGBColor(FColor(233, 230, 223));
const FLinearColor Ink = FLinearColor::FromSRGBColor(FColor(8, 9, 11));
const FLinearColor Danger = FLinearColor::FromSRGBColor(FColor(206, 84, 58));
const FLinearColor Cold = FLinearColor::FromSRGBColor(FColor(151, 230, 237));

UFont* TypefaceFor(UObject* Owner, const TCHAR* Family)
{
    const FString Path = FPaths::ProjectContentDir() / TEXT("PondFonts") / Family;
    const FString Latin = Path + TEXT("-latin.ttf");
    const FString Viet = Path + TEXT("-vietnamese.ttf");
    if (!FPaths::FileExists(Latin) || !FPaths::FileExists(Viet)) return nullptr;
    auto* Face = NewObject<UFont>(Owner);
    Face->FontCacheType = EFontCacheType::Runtime;
    Face->LegacyFontName = TEXT("Regular");
    Face->LegacyFontSize = 16;
    Face->CompositeFont.DefaultTypeface = FTypeface(Face->LegacyFontName, Latin, EFontHinting::Default, EFontLoadingPolicy::LazyLoad);
    FCompositeSubFont& Sub = Face->CompositeFont.SubTypefaces.AddDefaulted_GetRef();
    Sub.Typeface = FTypeface(Face->LegacyFontName, Viet, EFontHinting::Default, EFontLoadingPolicy::LazyLoad);
    const int32 Ranges[][2] = {{0x102, 0x103}, {0x110, 0x111}, {0x128, 0x129}, {0x168, 0x169},
        {0x1a0, 0x1a1}, {0x1af, 0x1b0}, {0x300, 0x301}, {0x303, 0x304}, {0x308, 0x309},
        {0x323, 0x323}, {0x329, 0x329}, {0x1ea0, 0x1ef9}};
    for (const auto& Range : Ranges) Sub.CharacterRanges.Emplace(Range[0], Range[1] + 1);
    return Face;
}
}

bool APondHUD::Fonts()
{
    if (!Tried)
    {
        Tried = true;
        DisplayFace = TypefaceFor(this, TEXT("cormorant-garamond"));
        BodyFace = TypefaceFor(this, TEXT("be-vietnam-pro"));
        if (!DisplayFace || !BodyFace) UE_LOG(LogTemp, Error, TEXT("Missing PondFonts. Run scripts/ue5/fonts.py."));
    }
    return DisplayFace && BodyFace;
}

void APondHUD::Label(const FString& Text, float X, float Y, float Size, const FLinearColor& Color,
                     bool Display, bool Center)
{
    const auto* Font = Display ? DisplayFace.Get() : BodyFace.Get();
    const FSlateFontInfo Typeface(Font, FMath::Max(8.f, Size * Unit * 0.75f), Font->LegacyFontName);
    FCanvasTextItem Item(FVector2D(X, Y), FText::FromString(Text), Typeface, Color);
    Item.bCentreX = Center;
    Item.EnableShadow(Ink.CopyWithNewOpacity(0.92f * Color.A), FVector2D(1, 1));
    Canvas->DrawItem(Item);
}

void APondHUD::Gauge(float X, float Y, float Width, float Height, double Part, const FLinearColor& Tint)
{
    DrawRect(Ink.CopyWithNewOpacity(0.75f), X - Unit, Y - Unit, Width + 2 * Unit, Height + 2 * Unit);
    DrawRect(Paper.CopyWithNewOpacity(0.28f), X, Y, Width, Height);
    DrawRect(Tint, X, Y, Width * FMath::Clamp(Part, 0.0, 1.0), Height);
}

void APondHUD::Menu(const FPondMatch& Match)
{
    const auto& Sim = Match.Round;
    const bool Playing = Sim.State == hk::RoundState::Playing;
    const bool Won = Sim.State == hk::RoundState::Victory;
    const auto* Title = Playing ? (Match.Intro ? TEXT("Hồn Kiếm") : TEXT("Tạm dừng")) :
        Won ? TEXT("Toàn thắng") : TEXT("Thất bại");
    const float Center = Match.Touch.MenuX(Match.Intro);
    if (Match.Intro)
    {
        // Leave the ronin visible to the right of the two-line web masthead.
        const float Start = Center + 132 * Unit;
        DrawRect(Ink.CopyWithNewOpacity(0.86f), 0, 0, Start, Canvas->SizeY);
        const float Step = 272 * Unit / 64;
        for (int32 I = 0; I < 64; ++I)
        {
            const float Fade = 1 - FMath::SmoothStep(0.f, 64.f, I + 0.5f);
            DrawRect(Ink.CopyWithNewOpacity(0.86f * Fade), Start + Step * I, 0, Step, Canvas->SizeY);
        }
    }
    else DrawRect(Ink.CopyWithNewOpacity(Playing ? 0.48f : 0.58f), 0, 0, Canvas->SizeX, Canvas->SizeY);
    const float Y = Match.Touch.MenuTop;
    if (Match.Intro || !Playing)
    {
        const float Tab = Y - 53 * Unit;
        DrawRect(Cold.CopyWithNewOpacity(0.08f), Center - 210 * Unit, Tab - 18 * Unit, 420 * Unit, 37 * Unit);
        Label(Match.FirstWave ? TEXT("M    ·    Đợt đầu     /     Chuyển sang tập") :
            TEXT("M    ·    Tập đối kháng     /     Chuyển sang đợt đầu"),
            Center, Tab - 10 * Unit, 14, Cold, false, true);
    }
    if (Match.Intro)
    {
        Label(TEXT("HỒN"), Center, Y - 42 * Unit, 81, Paper, true, true);
        Label(TEXT("KIẾM"), Center, Y + 26 * Unit, 81, Paper, true, true);
    }
    else
    {
        Label(TEXT("S Â N   H Ồ     /     S O N G   K I Ế M"), Center, Y - 21 * Unit, 13, Paper, false, true);
        Label(Title, Center, Y, 78, Paper, true, true);
    }
    const float Span = 178 * Unit;
    DrawLine(Center - Span, Y + 116 * Unit, Center + Span, Y + 116 * Unit, Paper.CopyWithNewOpacity(0.6f), Unit);
    const auto Summary = Match.FirstWave ? (Playing ?
        FString(TEXT("Đợt 1    ·    Hạ 32 Husk    ·    R dùng Kiếm Luân")) :
        FString::Printf(TEXT("Hạ %d / 32     ·     %d điểm     ·     %.1f giây"), Sim.Kills, Sim.Points,
                        Sim.Tick * hk::TickSeconds)) : Playing ? FString(TEXT("Hạ hai Husk và thu hết hồn")) :
        FString::Printf(TEXT("Hạ %d / 2     ·     %d hồn     ·     %.1f giây"), Sim.Kills, Sim.Collected,
            Sim.Tick * hk::TickSeconds);
    Label(Summary, Center, Y + 137 * Unit, 18, Paper, false, true);
    if (Playing && Match.Touch.Visible)
    {
        Label(TEXT("Kéo bên trái để di chuyển   ·   Chạm bên phải để ra đòn"),
            Center, Y + 189 * Unit, 18, Paper, false, true);
        Label(Match.Precise ? TEXT("Lệnh chính xác đang bật") : TEXT("Lệnh chính xác đang tắt"),
            Center, Y + 240 * Unit, 18, Cold, false, true);
    }
    else if (Playing)
    {
        Label(TEXT("WASD   Di chuyển       J   Chém       Space   Né / Đỡ"),
            Center, Y + 189 * Unit, 15, Paper, false, true);
        Label(TEXT("E   Phóng / Thu kiếm       Q   Đổi địch       F   Tự chém"),
            Center, Y + 217 * Unit, 15, Paper, false, true);
        Label(Match.Precise ? TEXT("I   Lệnh chính xác đang bật") : TEXT("I   Lệnh chính xác đang tắt"),
            Center, Y + 245 * Unit, 14, Paper, false, true);
    }
    const float Action = Y + (Playing ? 312 : 222) * Unit;
    DrawRect(Cold.CopyWithNewOpacity(0.09f), Center - 142 * Unit, Action - 11 * Unit, 284 * Unit, 75 * Unit);
    DrawLine(Center - 142 * Unit, Action + 64 * Unit, Center + 142 * Unit, Action + 64 * Unit,
             Cold.CopyWithNewOpacity(0.6f), Unit);
    Label(Playing ? (Match.Intro ? TEXT("Vào trận") : TEXT("Tiếp tục")) : TEXT("Chơi lại"),
        Center, Action, 38, Paper, true, true);
    if (!Match.Touch.Visible) Label(TEXT("ENTER    /    A"), Center, Action + 71 * Unit, 13, Paper, false, true);
    Label(Match.FirstWave ? TEXT("Mùa xuân    ·    Không xếp hạng") : TEXT("Trận tập không xếp hạng"), Center, Bottom - 18 * Unit, 13, Paper, false, true);
}

void APondHUD::Vitals(const FPondMatch& Match)
{
    const auto& Sim = Match.Round;
    const float U = Unit;
    Label(Match.FirstWave ? TEXT("Đợt 1") : TEXT("Sân hồ"), Left, Top, 32, Paper, true);
    Label(FString::Printf(TEXT("Mùa xuân    ·    Đã hạ %d / %d"), Sim.Kills, Match.FirstWave ? 32 : 2),
          Left, Top + 46 * U, 15, Paper);
    if (Match.FirstWave)
    {
        Label(FString::Printf(TEXT("%d điểm"), Sim.Points), Left, Top + 72 * U, 17, Cold);
        if (!Match.Session.Fighting && Match.Session.Wave == 1)
            Label(FString::Printf(TEXT("Bắt đầu sau %.1f"), Match.Session.Timer), Middle, Top + 90 * U, 22, Paper, true, true);
    }
    if (Match.Touch.Visible) return Thumbs(Match);
    Label(Sim.Hero.AutoSlash ? TEXT("F   Tự chém bật") : TEXT("F   Tự chém tắt"),
        Right - 191 * U, Top + 10 * U, 14, Paper, false, true);
    Label(TEXT("Esc   Dừng"), Right - 40 * U, Top + 10 * U, 14, Paper, false, true);

    const double Health = FMath::CeilToDouble(Sim.Health);
    const auto& Tint = Health < 36 ? Danger : Paper;
    Label(FString::Printf(TEXT("%.0f / %.0f"), Health, Sim.MaxHealth), Left, Bottom - 92 * U, 30, Tint, true);
    Gauge(Left, Bottom - 49 * U, 230 * U, 6 * U, Health / Sim.MaxHealth, Tint);
    Gauge(Left, Bottom - 37 * U, 230 * U, 2 * U, Sim.Fervor, Cold);
    Label(FString::Printf(TEXT("%d hồn"), Sim.Collected), Left, Bottom - 24 * U, 15, Paper);
    const auto& Pair = *Sim.Pair;
    const auto Ready = Pair.Phase == hk::PairPhase::Ready;
    const auto Away = Pair.Phase == hk::PairPhase::Flying;
    if (Match.FirstWave)
    {
        const auto& A = Sim.Arsenal;
        Label(FString::Printf(TEXT("%d kiếm   ·   %d / %d hồn"), static_cast<int32>(Pair.Blades.size()), A.Gauge, A.Need),
              Middle, Bottom - 80 * U, 23, Paper, true, true);
        Gauge(Middle - 95 * U, Bottom - 48 * U, 190 * U, 2 * U, double(A.Gauge) / A.Need, Cold);
        Label(TEXT("R   Kiếm Luân"), Right - 114 * U, Bottom - 65 * U, 15,
              Sim.WheelReady ? Cold : Paper.CopyWithNewOpacity(0.6f));
    }
    else Label(TEXT("Song Kiếm"), Middle, Bottom - 87 * U, 30, Paper, true, true);
    Label(TEXT("Space   Né"), Middle - 86 * U, Bottom - 32 * U, 14, Paper, false, true);
    Label(Away ? TEXT("E   Thu kiếm") : Pair.Phase == hk::PairPhase::Recalling ? TEXT("Đang thu kiếm") :
        TEXT("E   Phóng kiếm"), Middle + 86 * U, Bottom - 32 * U, 14, Away ? Cold : Paper, false, true);
    Gauge(Middle - 143 * U, Bottom - 6 * U, 114 * U, 2 * U, 1 - Sim.Hero.DashLeft / 0.85, Paper);
    Gauge(Middle + 29 * U, Bottom - 6 * U, 114 * U, 2 * U, Ready || Away ? 1 : 1 - Pair.Cooldown / 2.2, Cold);
    Label(TEXT("J   Chém       Q   Đổi địch"), Right - 168 * U, Bottom - 30 * U, 14, Paper);
}

void APondHUD::Targets(const APondScene& Scene, const FPondMatch& Match)
{
    const auto* FX = Scene.GetInk();
    if (!FX || !PlayerOwner->PlayerCameraManager) return;
    const double Now = FX->Time();
    if (Now < BarClock || !Match.Round.Tick)
    {
        Bars.Reset();
        BarClock = 0;
    }
    const double Dt = Now - BarClock;
    BarClock = Now;
    for (auto It = Bars.CreateIterator(); It; ++It)
        if (!hk::PondLock{It.Key()}.Find(Match.Round.Foes)) It.RemoveCurrent();
    const FVector Across = PlayerOwner->PlayerCameraManager->GetCameraRotation().RotateVector(FVector::RightVector);
    const float H = FMath::Max(1.f, Canvas->SizeY * 0.0088f);
    for (const auto& View : Match.Views)
    {
        if (!View.Id) continue;
        const auto* Enemy = hk::PondLock{View.Id}.Find(Match.Round.Foes);
        if (!Enemy) continue;
        auto& Bar = Bars.FindOrAdd(View.Id);
        Bar.Update(Now, Dt, double(Enemy->Life.HP) / Enemy->MaxHealth);
        if (Bar.Opacity < 0.01) continue;
        const FVector Anchor = Scene.WorldPoint(View.Shown + FVector(0, 0, 190));
        const FVector P = Project(Anchor);
        if (P.Z <= 0) continue;
        const float Half = FMath::Abs(Project(Anchor + Across * (30 + 42 * Enemy->Radius)).X - P.X);
        const float X = P.X - Half, Y = P.Y - H * 0.5f, A = Bar.Opacity;
        DrawRect(Ink.CopyWithNewOpacity(0.72f * A), X - 1, Y - 1, Half * 2 + 2, H + 2);
        DrawRect(FLinearColor(1, 0.13f, 0.05f, A), X, Y, Half * 2 * Bar.Was, H);
        DrawRect(FLinearColor(0.96f, 0.9f, 0.82f, A), X, Y, Half * 2 * Bar.Health, H);
    }
}

void APondHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas || !PlayerOwner) return;
    auto* Scene = Cast<APondScene>(PlayerOwner->GetViewTarget());
    auto* Match = Scene ? Scene->GetMatch() : nullptr;
    if (!Match) return;
    if (Scene->HasSurface() && (Scene->IsPreparing() || Match->Intro)) return;
    if (!Fonts())
    {
        DrawText(TEXT("Missing PondFonts"), Paper, 20, 20);
        return;
    }
    const float Width = Canvas->SizeX, Height = Canvas->SizeY;
#if !UE_BUILD_SHIPPING
    if (Match->Round.Tick >= 1 && Match->Round.Tick <= 255 &&
        FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureStroke")))
    {
        if (const auto* FX = Scene->GetInk())
        {
            const auto Vertices = FX->StrokeVertices();
            FString Probes;
            // Centreline of the brush at the two ends and in the middle.
            constexpr int32 Strip = 61 * 7;
            for (int32 Base = 0; Base + Strip <= Vertices.Num(); Base += Strip)
            {
                for (const int32 I : {0, 30, 60})
                {
                    const auto& At = Vertices[Base + I * 7 + 3];
                    const auto Pixel = Project(Scene->WorldPoint(At));
                    Probes += FString::Printf(TEXT(" %.6f %.6f %.6f %.4f %.4f"),
                        At.X, At.Z, At.Y, Pixel.X, Pixel.Y);
                }
            }
            UE_LOG(LogTemp, Display, TEXT("Pond stroke %d %.0f %.0f %.9f %d%s"),
                   Match->Round.Tick, Width, Height, FX->Time(), Vertices.Num(), *Probes);
        }
    }
    if (Scene->MeasureNeutralLens() && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureInk")))
    {
        const FVector Aim = Scene->WorldPoint(FVector(0, 0, 90));
        const FVector Up(-FMath::Sin(0.82), 0, FMath::Cos(0.82));
        const FVector Center = Project(Aim), Above = Project(Aim + Up * 100);
        UE_LOG(LogTemp, Display, TEXT("Pond projection %.0fx%.0f centre %.4f %.4f px/m %.5f"),
               Width, Height, Center.X, Center.Y, Center.Y - Above.Y);
    }
    if (Match->Intro && FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureInk")))
    {
        const FVector Aim = Scene->WorldPoint(FVector(0, 0, 162));
        const FVector Up = PlayerOwner->PlayerCameraManager->GetCameraRotation().RotateVector(FVector::UpVector);
        const FVector Center = Project(Aim), Above = Project(Aim + Up * 100);
        UE_LOG(LogTemp, Display, TEXT("Pond title %.0fx%.0f centre %.4f %.4f px/m %.5f"),
               Width, Height, Center.X, Center.Y, Center.Y - Above.Y);
    }
#endif
    FMargin Pad(0);
    if (FSlateApplicationBase::IsInitialized())
        FSlateApplicationBase::Get().GetSafeZoneSize(Pad, FVector2D(Width, Height));
    auto& Layout = Match->Touch;
    Layout.Arrange(Width, Height, Pad.Left, Pad.Top, Pad.Right, Pad.Bottom);
    if (!Layout.Ready) return;
    Unit = Layout.Unit;
    Left = Layout.Left;
    Right = Layout.Right;
    Top = Layout.Top;
    Bottom = Layout.Bottom;
    Middle = Layout.Middle;
    if (Scene->IsPreparing())
    {
        DrawRect(Ink, 0, 0, Width, Height);
        Label(TEXT("Hồn Kiếm"), Middle, Height * 0.5f - 59 * Unit, 56, Paper, true, true);
        Label(TEXT("Đang mở sân hồ…"), Middle, Height * 0.5f + 36 * Unit, 18, Paper, false, true);
        return;
    }
    if (Match->Intro) { Bars.Reset(); BarClock = 0; }
    if (Match->Paused || (Match->Round.State != hk::RoundState::Playing && Match->EndSeconds > 0.45))
    {
        if (!Scene->HasSurface()) Menu(*Match);
    }
    else
    {
        Targets(*Scene, *Match);
        if (const auto* FX = Scene->GetInk())
        {
            for (const auto& N : FX->Numbers())
            {
                const double Age = FX->Time() - N.Born, T = Age / N.Life;
                const double Punch = FMath::Clamp(1 - (FX->Time() - N.Struck) / 0.13, 0.0, 1.0);
                const double Size = (N.Critical ? 0.05 : 0.03) * (N.Strong ? 1.22 : 1) *
                    (1 + (N.Critical ? 0.75 : 0.45) * Punch * Punch * Punch) * FMath::SmoothStep(0.0, 0.03, Age + 0.012);
                const double Rest = FMath::Max(0.0, 1 - Age / 0.7);
                const auto At = N.At + FVector(N.Drift * (1 - Rest * Rest), 0, 2.1 * Age - 1.9 * Age * Age);
                const auto P = Project(Scene->WorldPoint(At * 100));
                if (P.Z <= 0 || Unit <= 0) continue;
                const auto Color = N.Target < 0 ? FLinearColor(1.5, 0.2, 0.12) : N.Blade ? Cold : Paper;
                const int32 Damage = FMath::Clamp(FMath::RoundToInt(N.Value), 1, 99999);
                const FString Text = (N.Strong ? FString(TEXT("*")) : FString()) + FString::FromInt(Damage);
                Label(Text, P.X, P.Y - Height * Size * 0.5, Height * Size / Unit,
                      Color.CopyWithNewOpacity(1 - FMath::SmoothStep(0.62, 1.0, T)), false, true);
            }
        }
        if (!Scene->HasSurface()) Vitals(*Match);
    }
}

void APondHUD::Thumbs(const FPondMatch& Match)
{
    const auto& UI = Match.Touch;
    const auto& Sim = Match.Round;
    const double S = UI.Scale;
    Label(Sim.Hero.AutoSlash ? TEXT("Tự chém bật") : TEXT("Tự chém tắt"),
        Right - 191 * Unit, Top + 5 * Unit, 20, Paper, false, true);
    Label(TEXT("Dừng"), Right - 40 * Unit, Top + 5 * Unit, 20, Paper, false, true);
    Label(FString::Printf(TEXT("%.0f / %.0f    ·    %d hồn"), FMath::CeilToDouble(Sim.Health), Sim.MaxHealth, Sim.Collected),
        Middle, Top, 22, Paper, false, true);
    Gauge(Middle - 124 * Unit, Top + 37 * Unit, 248 * Unit, 6 * Unit, Sim.Health / Sim.MaxHealth, Paper);
    Gauge(Middle - 124 * Unit, Top + 48 * Unit, 248 * Unit, 3 * Unit, Sim.Fervor, Cold);

    auto Disc = [&](FVector2D Center, double Radius, const FLinearColor& Color) {
        FCanvasNGonItem Item(Center, FVector2D(Radius, Radius), 48, Color);
        Item.BlendMode = SE_BLEND_Translucent;
        Canvas->DrawItem(Item);
    };
    auto Rim = [&](FVector2D Center, double Radius, double Part, const FLinearColor& Color) {
        FVector2D Last = Center - FVector2D(0, Radius);
        constexpr int32 Count = 48;
        for (int32 I = 1; I <= Count; ++I)
        {
            const double Turn = FMath::Min(Part, I / double(Count));
            const double Angle = Turn * 2 * UE_DOUBLE_PI;
            const auto Next = Center + FVector2D(FMath::Sin(Angle), -FMath::Cos(Angle)) * Radius;
            DrawLine(Last.X, Last.Y, Next.X, Next.Y, Color, S * 1.45);
            Last = Next;
            if (Turn >= Part) break;
        }
    };
    const bool Dragging = UI.Thumb.IsSet();
    const FVector2D Base = Dragging ? UI.Base : FVector2D(Left + 58 * S, Bottom - 58 * S);
    Disc(Base, 58 * S, Ink.CopyWithNewOpacity(Dragging ? 0.3f : 0.18f));
    Rim(Base, 58 * S, 1, Paper.CopyWithNewOpacity(Dragging ? 0.6f : 0.36f));
    Disc(Base + UI.Knob, 26 * S, Paper.CopyWithNewOpacity(Dragging ? 0.9f : 0.54f));
    const bool Away = Sim.Pair->Phase == hk::PairPhase::Flying;
    for (const auto& Button : UI.Buttons)
    {
        const TCHAR* Title = Button.Button == hk::Slash ? TEXT("Chém") :
            Button.Button == hk::Dash ? TEXT("Né") : Button.Button == hk::Volley ?
            (Away ? TEXT("Thu") : TEXT("Phóng")) : TEXT("Đổi địch");
        double Fill = 1;
        if (Button.Button == hk::Dash) Fill = 1 - Sim.Hero.DashLeft / 0.85;
        if (Button.Button == hk::Volley && !Away && Sim.Pair->Phase != hk::PairPhase::Ready)
            Fill = Sim.Pair->Phase == hk::PairPhase::Recalling ? 0 : 1 - Sim.Pair->Cooldown / 2.2;
        const bool Held = UI.Held.FindKey(Button.Button) != nullptr;
        Disc(Button.At, Button.Radius, Ink.CopyWithNewOpacity(Held ? 0.88f : 0.51f));
        const auto Tint = Button.Button == hk::Volley || Held ? Cold : Paper;
        Rim(Button.At, Button.Radius, FMath::Clamp(Fill, 0.0, 1.0), Tint.CopyWithNewOpacity(0.82f));
        Label(Title, Button.At.X, Button.At.Y - 10 * S, 14 * S / Unit, Tint, false, true);
    }
}
