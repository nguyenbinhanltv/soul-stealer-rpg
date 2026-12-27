#include "PondDesktop.h"

#include "PondAudio.h"
#include "PondController.h"
#include "PondMatch.h"
#include "PondPicture.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/InputDeviceSubsystem.h"
#include "GameFramework/InputSettings.h"
#include "Engine/World.h"
#include "PondSurface.h"
#include "Dom/JsonObject.h"
#include "Policies/CondensedJsonPrintPolicy.h"
#include "HAL/PlatformTime.h"
#include "HAL/FileManager.h"
#include "Misc/EngineVersion.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"

namespace
{
FString Json(const TSharedRef<FJsonObject>& Value)
{
    FString Encoded;
    auto Writer = TJsonWriterFactory<TCHAR, TCondensedJsonPrintPolicy<TCHAR>>::Create(&Encoded);
    FJsonSerializer::Serialize(Value, Writer);
    return Encoded;
}

FString NameOf(const FJsonObject& Object, const TCHAR* Field)
{
    FString Value;
    Object.TryGetStringField(Field, Value);
    return Value;
}

void SelectPaint(FPondLens& Lens, const FJsonObject& Request)
{
    const FString Style = NameOf(Request, TEXT("value"));
    if (Style == TEXT("plain")) Lens.Style = FPondLens::EPaint::Plain;
    else if (Style == TEXT("ink")) Lens.Style = FPondLens::EPaint::Ink;
    else if (Style == TEXT("print")) Lens.Style = FPondLens::EPaint::Print;
}

void Reframe(hk::PondRoam& View, const FString& Action, const FJsonObject& Request)
{
    double A = 0, B = 0;
    if (Action == TEXT("approach"))
    {
        if (Request.TryGetNumberField(TEXT("value"), A) && FMath::IsFinite(A) && A > 0)
            View.Approach(FMath::Clamp(A, .001, 1000.));
        return;
    }
    const bool Turn = Action == TEXT("turn");
    const TSharedPtr<FJsonObject>* Pair;
    if ((Turn || Action == TEXT("drift")) && Request.TryGetObjectField(TEXT("value"), Pair) &&
        (*Pair)->TryGetNumberField(Turn ? TEXT("yaw") : TEXT("right"), A) &&
        (*Pair)->TryGetNumberField(Turn ? TEXT("pitch") : TEXT("up"), B) &&
        FMath::IsFinite(A) && FMath::IsFinite(B) && FMath::Abs(A) <= 64 && FMath::Abs(B) <= 64)
    {
        if (Turn) View.Turn(A, B);
        else View.Drift(A, B);
    }
}

bool Enabled(const FJsonObject& Object, const TCHAR* Field, bool Fallback = false)
{
    bool Value;
    return Object.TryGetBoolField(Field, Value) ? Value : Fallback;
}

bool PracticeOptions(const FJsonObject& Data, hk::SpringRun::Practice& Options)
{
    double Wave;
    if (!Data.TryGetNumberField(TEXT("wave"), Wave) || Wave != 1 || Enabled(Data, TEXT("school")) ||
        Enabled(Data, TEXT("arts")) || Enabled(Data, TEXT("benchmark")) ||
        NameOf(Data, TEXT("biome")) != TEXT("spring") || NameOf(Data, TEXT("blade")) != TEXT("standard") ||
        Data.HasField(TEXT("pattern")) || Data.HasField(TEXT("bond"))) return false;
    const auto Id = NameOf(Data, TEXT("formation"));
    if (Id == TEXT("bell")) Options.Layout = hk::SwordFan::Layout::BellRing;
    else if (Id == TEXT("geese")) Options.Layout = hk::SwordFan::Layout::Geese;
    else if (Data.HasField(TEXT("formation")) && Id != TEXT("peacock")) return false;
    if (Data.HasField(TEXT("seed")))
    {
        double Seed;
        if (!Data.TryGetNumberField(TEXT("seed"), Seed) || !FMath::IsFinite(Seed) ||
            Seed < 1 || Seed > 65535 || FMath::FloorToDouble(Seed) != Seed) return false;
        Options.Seed = uint32(Seed);
    }
    Options.HoldDash = Enabled(Data, TEXT("holdDash"));
    return Data.TryGetBoolField(TEXT("safe"), Options.Safe);
}

double LevelOf(const FString& Mode, double Soft)
{
    return Mode == TEXT("off") ? 0 : Mode == TEXT("soft") ? Soft : 1;
}
}

void FPondDesktop::Settings(const FJsonObject& Data, APondController& Controls, FPondMatch& Match, UPondAudio& Audio)
{
    const TSharedPtr<FJsonObject>* Map;
    if (Data.TryGetObjectField(TEXT("bindings"), Map)) Controls.BindDesktop(**Map);
    const bool bNextAuto = Enabled(Data, TEXT("autoSlash"), true);
    if (bNextAuto != bAutomatic && !Match.Intro) bAutoPending = Match.Round.Hero.AutoSlash != bNextAuto;
    bAutomatic = bNextAuto;
    const FString Quality = NameOf(Data, TEXT("quality"));
    Match.Quality = Quality == TEXT("low") ? 0 : Quality == TEXT("medium") ? 1 : 2;
    Match.ShakeScale = LevelOf(NameOf(Data, TEXT("shake")), .4);
    Match.Glare = LevelOf(NameOf(Data, TEXT("flashes")), .4);
    Match.Patterned = Enabled(Data, TEXT("patterns"));
    Match.YellowWarnings = NameOf(Data, TEXT("warning")) == TEXT("yellow");
    Match.Looks = Enabled(Data, TEXT("looks"), true);
    Match.Precise = Enabled(Data, TEXT("precise"));
    Match.Keys.SetPrecise(Match.Precise);
    const bool Stops = Enabled(Data, TEXT("stops"), true);
    Match.Clock.ImpactScale = Stops ? LevelOf(NameOf(Data, TEXT("impact")), 0.4) : 0;
    Match.Clock.SlowFinish = Stops && Enabled(Data, TEXT("slowdown"), true);
    double Effects = 100;
    Data.TryGetNumberField(TEXT("effects"), Effects);
    const double Sound = LevelOf(NameOf(Data, TEXT("sound")), 0.32);
    Audio.SetLevel(float(Sound * FMath::Clamp(Effects / 100, 0., 1.)));
    if (bProbe) UE_LOG(LogTemp, Display, TEXT("Pond UI settings sound %.2f auto %d precise %d"),
                       Sound, int(bAutomatic), int(Match.Precise));
}

bool FPondDesktop::Poll(APondController& Controls, FPondMatch& Match, UPondAudio& Audio)
{
    if (Capture) Capture->Poll();
    FString Line;
    while (Surface->Receive(Line))
    {
        TSharedPtr<FJsonObject> Request;
        if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Line), Request) || !Request) continue;
        const FString Action = NameOf(*Request, TEXT("action"));
        if (bProbe) UE_LOG(LogTemp, Display, TEXT("Pond UI command %s tick %d"), *Action, Match.Round.Tick);
        if (bProbe && Action == TEXT("check"))
            UE_LOG(LogTemp, Display, TEXT("Pond UI focus %.40s"), *NameOf(*Request, TEXT("value")));
        if (Action == TEXT("lost")) return false;
#if !UE_BUILD_SHIPPING
        // Tape playback owns the input and settings, even with a visible UI.
        if (!Match.Tape.IsEmpty() && Action != TEXT("ready")) continue;
#endif
        if (Action == TEXT("keyboard"))
        {
            ActivePad = INPUTDEVICEID_NONE;
            continue;
        }
        if (Action == TEXT("settings"))
        {
            const TSharedPtr<FJsonObject>* Data;
            if (Request->TryGetObjectField(TEXT("value"), Data)) Settings(**Data, Controls, Match, Audio);
            continue;
        }
        if (Action == TEXT("ready"))
        {
            bReady = true;
            Surface->Focus();
            continue;
        }
        if (!bReady) continue;
        const bool bLive = Match.Round.State == hk::RoundState::Playing;
        const bool bRunning = bLive && !Match.Paused && !Match.Intro;
        const double Now = FPlatformTime::Seconds() * 1000;
        if (Action == TEXT("picture") && bLive && !Match.Intro && !Match.Lens.Picture && Match.Lens.Shot.Ready)
        {
            Controls.ResetControls();
            Match.Paused = true;
            Match.Lens.Picture.emplace(Match.Lens.Shot);
            SelectPaint(Match.Lens, *Request);
        }
        else if (Match.Lens.Picture)
        {
            if (Action == TEXT("unframe"))
            {
                Match.Lens.Picture.reset();
                Controls.ResetControls();
            }
            else if (Action == TEXT("paint")) SelectPaint(Match.Lens, *Request);
            else if (Action == TEXT("inscription"))
            {
                int32 Ticket = 0;
                if (!Request->TryGetNumberField(TEXT("ticket"), Ticket) || Ticket <= 0) continue;
                if (!Capture) Capture = MakeShared<FPondPicture>();
                auto* Client = Controls.GetWorld()->GetGameViewport();
                const int32 Wave = Match.FirstWave ? Match.Session.Wave : 1;
                Capture->Save(Client ? Client->Viewport : nullptr, Surface, Ticket, Wave, NameOf(*Request, TEXT("value")));
            }
            else Reframe(*Match.Lens.Picture, Action, *Request);
        }
        else if (Action == TEXT("debug"))
            bDebug = Enabled(*Request, TEXT("value"));
        else if (Action == TEXT("export") && Practice && !bRunning && !Match.Intro)
            ExportPractice(*Request, Match);
        else if (Action == TEXT("season"))
        {
            if (NameOf(*Request, TEXT("value")) != TEXT("spring"))
                Surface->Script(TEXT("window.honkiem.notice('Only Spring is available in this development build')"));
        }
        else if (Action == TEXT("pointer") && bRunning)
        {
            int32 Buttons = 0;
            if (Request->TryGetNumberField(TEXT("value"), Buttons) && Buttons >= 0 && Buttons <= 3)
                Controls.SetPointer(Match, Buttons);
        }
        else if (Action == TEXT("auto") && bRunning) Match.Keys.Press(hk::ToggleAuto, Match.Axis, Now);
        else if (Action == TEXT("formation") && bRunning) Match.Keys.Press(hk::Formation, Match.Axis, Now);
        else if (Action == TEXT("myriad") && bRunning) Match.Keys.Press(hk::Myriad, Match.Axis, Now);
        else if (Action == TEXT("pause") && bRunning)
        {
            Controls.ResetControls();
            Match.Paused = true;
        }
        else if (Action == TEXT("resume") && !Match.Intro)
        {
            if (!bLive)
            {
                Surface->Script(TEXT("window.honkiem.notice('This build ends here. Restart or go back to the title.')"));
                continue;
            }
            Controls.ResetControls();
            Match.Paused = false;
        }
        else if ((Match.Intro && (Action == TEXT("begin") || Action == TEXT("practice"))) ||
                 (!Match.Intro && (Match.Paused || !bLive) && (Action == TEXT("restart") || Action == TEXT("title"))))
        {
            const bool bTitle = Action == TEXT("title");
            TSharedPtr<FJsonObject> Selected;
            if (Action == TEXT("practice"))
            {
                const TSharedPtr<FJsonObject>* Setup;
                if (!Request->TryGetObjectField(TEXT("value"), Setup)) continue;
                Selected = *Setup;
            }
            else if (Action == TEXT("restart")) Selected = Practice;
            hk::SpringRun::Practice Options;
            if (Selected && !PracticeOptions(*Selected, Options))
            {
                Surface->Script(TEXT("window.honkiem.notice('This training setup is not available yet')"));
                continue;
            }
            Controls.ResetControls();
            Audio.Stop();
            using EMode = FPondMatch::ELocalMode;
            if (!Match.StartLocal(bTitle ? EMode::Title : EMode::Spring, bAutomatic, Selected ? &Options : nullptr))
                return false;
            Practice = Selected;
            PracticeFrames.Reset();
            Match.Paused = Match.Intro = bTitle;
            bBellShown = bAutoPending = false;
            NextHud = 0;
            Screen.Reset();
        }
    }
    if (bAutoPending && !Match.Intro && !Match.Paused)
    {
        bAutoPending = false;
        if (Match.Round.Hero.AutoSlash != bAutomatic)
            Match.Keys.Press(hk::ToggleAuto, Match.Axis, FPlatformTime::Seconds() * 1000);
    }
#if !UE_BUILD_SHIPPING
    if (bProbe) Exercise(Match, Controls);
#endif
    return true;
}

void FPondDesktop::Present(const FPondMatch& Match, double Delta)
{
    if (!bReady) return;
    const auto& Round = Match.Round;
    const bool bDone = Round.State != hk::RoundState::Playing && Match.EndSeconds > 0.45;
    const FString Next = Match.Intro ? TEXT("title") :
        bDone && Round.State == hk::RoundState::Defeat ? TEXT("dead") :
        Match.Lens.Picture ? TEXT("picture") : Match.Paused || bDone ? TEXT("paused") : TEXT("playing");
    const bool Changed = Next != Screen;
    NextHud -= Delta;
    SampleTime += Delta;
    ++Frames;
    if (!Match.Cues.IsEmpty()) Announce(Match);
    const bool Open = Round.Gifts.Open && Round.State == hk::RoundState::Playing;
    if (Open != bOffer)
    {
        bOffer = Open;
        NextHud = 0;
    }
    // Labels follow the camera at render rate, including their 320 ms exit.
    if (Open) LabelTime = .32;
    if (LabelTime > 0 && !Match.Intro)
    {
        const auto& Lens = Match.Lens;
        FVector Eye, Target;
        float Fov;
        double Roll;
        Lens.Frame(Match.DisplayAspect, Eye, Target, Roll, Fov);
        const auto Point = [](const FVector& V) { return hk::Point3{V.X * .01, V.Z * .01, V.Y * .01}; };
        FString Pins;
        for (const auto& Bloom : Round.Gifts.Flowers)
        {
            const auto Place = Lens.Shot.Project({Bloom.X, 2.55, Bloom.Z}, Point(Eye), Point(Target),
                                                  -FMath::DegreesToRadians(Roll), Match.DisplayAspect);
            if (!Pins.IsEmpty()) Pins += TEXT(",");
            Pins += FString::Printf(TEXT("[%.8f,%.8f]"), Place.X, Place.Y);
        }
        Surface->Script(TEXT("window.honkiem.place([") + Pins + TEXT("])"));
        if (!Open) LabelTime -= Delta;
    }
    else if (Match.Intro) LabelTime = 0;
    if (Practice && Match.PracticeFrameMs > 0) RecordPractice(Match);
    const bool bSample = SampleTime >= 0.5;
    if (!Changed && !(bSample && bDebug) && (NextHud > 0 || Next != TEXT("playing"))) return;
    NextHud = 1. / 12.;
    auto Patch = MakeShared<FJsonObject>();
    if (!PracticeFrames.IsEmpty())
    {
        Patch->SetArrayField(TEXT("training"), MoveTemp(PracticeFrames));
        PracticeFrames.Reset();
    }
    if (Changed)
    {
        Patch->SetBoolField(TEXT("fresh"), Screen.IsEmpty());
        Screen = Next;
        Patch->SetStringField(TEXT("screen"), Screen);
        Patch->SetField(TEXT("banner"), MakeShared<FJsonValueNull>());
        if (Practice) Patch->SetObjectField(TEXT("practice"), Practice);
        else Patch->SetField(TEXT("practice"), MakeShared<FJsonValueNull>());
        Patch->SetStringField(TEXT("checkpointNote"), bDone && Round.State == hk::RoundState::Victory ?
            TEXT("Cleared · End of this development build") : TEXT(""));
        if (bProbe) UE_LOG(LogTemp, Display, TEXT("Pond UI screen %s tick %d wave %d"), *Next, Round.Tick, int(Match.FirstWave));
    }
    if (bSample)
    {
        if (bDebug) Surface->Script(FString::Printf(TEXT("window.honkiem.frame(%.3f)"), Frames / SampleTime));
        Frames = 0;
        SampleTime = 0;
    }
    if (!Match.Intro) Hud(Match, Patch);
    Surface->Script(TEXT("window.honkiem.update(") + Json(Patch) + TEXT(")"));
}

// Use native frame times and all pre-step samples, even though the HUD only
// refreshes at 12 Hz. WebKit delivery times would include the IPC delay.
void FPondDesktop::RecordPractice(const FPondMatch& Match)
{
    static constexpr const TCHAR* Actions[] = {
        TEXT("idle"), TEXT("run"), TEXT("sheathe"), TEXT("recall"), TEXT("slash"), TEXT("dash"),
        TEXT("hurt"), TEXT("dead"), TEXT("cast"), TEXT("guard"), TEXT("parry"), TEXT("ride"),
        TEXT("point"), TEXT("myriad"), TEXT("bear")
    };
    static_assert(UE_ARRAY_COUNT(Actions) == int(hk::Action::Bear) + 1);
    int32 Hits = 0, Parries = 0;
    for (const auto& Cue : Match.Cues)
    {
        if (Cue.Event.Type == hk::PondCue::PlayerHit) ++Hits;
        if (Cue.Event.Type == hk::PondCue::Parry) ++Parries;
    }
    auto Frame = MakeShared<FJsonObject>();
    Frame->SetNumberField(TEXT("ms"), Match.PracticeFrameMs);
    Frame->SetNumberField(TEXT("discarded"), Match.Frame.Discarded);
    Frame->SetNumberField(TEXT("hits"), Hits);
    Frame->SetNumberField(TEXT("parries"), Parries);
    TArray<TSharedPtr<FJsonValue>> Steps;
    for (const auto& Input : Match.PracticeSteps)
    {
        auto Row = MakeShared<FJsonObject>();
        Row->SetNumberField(TEXT("tick"), Input.Tick);
        Row->SetStringField(TEXT("action"), Actions[int(Input.Action)]);
        Row->SetBoolField(TEXT("dash"), Input.Dash);
        Row->SetBoolField(TEXT("slash"), Input.Slash);
        Row->SetNumberField(TEXT("threatId"), Input.Threat.Id);
        Row->SetNumberField(TEXT("threatIn"), Input.Threat.In);
        Steps.Add(MakeShared<FJsonValueObject>(Row));
    }
    Frame->SetArrayField(TEXT("steps"), MoveTemp(Steps));
    PracticeFrames.Add(MakeShared<FJsonValueObject>(Frame));
}

void FPondDesktop::ExportPractice(const FJsonObject& Request, const FPondMatch& Match)
{
    const TSharedPtr<FJsonObject>* Data;
    const TSharedPtr<FJsonObject>* Summary;
    const TArray<TSharedPtr<FJsonValue>>* Actions;
    const TArray<TSharedPtr<FJsonValue>>* Intervals;
    if (!Request.TryGetObjectField(TEXT("value"), Data) ||
        !(*Data)->TryGetObjectField(TEXT("summary"), Summary) ||
        !(*Data)->TryGetArrayField(TEXT("actions"), Actions) || Actions->Num() > 80 ||
        !(*Data)->TryGetArrayField(TEXT("intervalsMs"), Intervals) || Intervals->Num() > 3600) return;

    auto Report = MakeShared<FJsonObject>();
    Report->SetStringField(TEXT("build"), TEXT("UE ") + FEngineVersion::Current().ToString(EVersionComponent::Patch));
    Report->SetStringField(TEXT("rules"), NameOf(**Data, TEXT("rules")));
    Report->SetNumberField(TEXT("seed"), Match.Session.RunSeed);
    Report->SetObjectField(TEXT("setup"), Practice);
    Report->SetObjectField(TEXT("summary"), *Summary);
    Report->SetArrayField(TEXT("actions"), *Actions);
    Report->SetArrayField(TEXT("intervalsMs"), *Intervals);

    const FString Dir = FPaths::ProjectSavedDir() / TEXT("Diagnostics");
    const FString Name = TEXT("hon-kiem-benchmark-") + FGuid::NewGuid().ToString(EGuidFormats::Digits) + TEXT(".json");
    const bool Saved = IFileManager::Get().MakeDirectory(*Dir, true) &&
        FFileHelper::SaveStringToFile(Json(Report), *(Dir / Name), FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM,
                                      &IFileManager::Get(), FILEWRITE_NoReplaceExisting);
    if (bProbe && Saved) UE_LOG(LogTemp, Display, TEXT("Pond UI export %s"), *Name);
    Surface->Script(Saved ? TEXT("window.honkiem.notice('Saved in HonKiem/Saved/Diagnostics')")
                          : TEXT("window.honkiem.notice('Could not save the practice report')"));
}

void FPondDesktop::Announce(const FPondMatch& Match)
{
    using hk::PondCue;
    for (const auto& Cue : Match.Cues)
    {
        const auto& E = Cue.Event;
        const TCHAR* Type = nullptr;
        int32 Value = 0, Tier = 0;
        switch (E.Type)
        {
        case PondCue::AutoSlash:
            bAutomatic = Match.Round.Hero.AutoSlash;
            Surface->Script(bAutomatic ? TEXT("window.honkiem.auto(true)") : TEXT("window.honkiem.auto(false)"));
            break;
        case PondCue::Offer:
            if (Match.Round.State == hk::RoundState::Playing) Type = TEXT("offer");
            break;
        case PondCue::Blessing:
            for (const auto& Bloom : Match.Round.Gifts.Flowers)
            {
                if (Bloom.Held < 1) continue;
                Value = int32(Bloom.Kind);
                Tier = Match.Round.Gifts.Levels[Value];
                Type = TEXT("blessing");
                break;
            }
            break;
        case PondCue::WaveClear:
            if (Match.Round.Storm.Phase == hk::SpringOrdeal::Stage::Clear) Type = TEXT("temper");
            break;
        case PondCue::Ordeal:
            Type = TEXT("ordeal");
            Value = Match.Round.Storm.Bolts;
            Tier = Match.Round.Storm.Rank;
            break;
        case PondCue::BoltCaught: Type = TEXT("caught"); break;
        case PondCue::OrdealPassed:
            if (E.Full)
            {
                Type = TEXT("passed");
                Value = E.Contacts;
                Tier = Match.Round.Storm.Bolts;
            }
            break;
        case PondCue::WaveStart: Type = TEXT("wave"); Value = int32(E.Value); break;
        case PondCue::RankUp: Type = TEXT("rank"); Value = int32(E.Value); break;
        case PondCue::BladeGained:
        case PondCue::BladeMerged:
            if (Match.Round.Pair)
                for (const auto& B : Match.Round.Pair->Blades)
                    if (B.Id == E.Foe)
                    {
                        Type = E.Type == PondCue::BladeGained ? TEXT("blade") : TEXT("merge");
                        Value = int32(B.Kind);
                        Tier = B.Tier;
                    }
            break;
        case PondCue::BladeReturn: Type = TEXT("returned"); break;
        case PondCue::FormationChanged: Type = TEXT("formation"); Value = int32(E.Value); break;
        case PondCue::Windup: Type = TEXT("claw"); break;
        case PondCue::VolleyLaunch:
            if (Match.Round.Pair && Match.Round.Pair->Blades.size() >= 2) Type = TEXT("volley");
            break;
        case PondCue::EdgeFull: Type = TEXT("edge"); break;
        case PondCue::WheelReady: Type = TEXT("wheel"); break;
        case PondCue::Still: Type = TEXT("still"); break;
        case PondCue::Turned: Type = TEXT("turned"); break;
        case PondCue::MyriadStart: Type = TEXT("myriad"); break;
        case PondCue::Assigned: Type = TEXT("mark"); break;
        case PondCue::IntentReady: Type = TEXT("intent"); break;
        default: break;
        }
        if (Type) Surface->Script(FString::Printf(TEXT("window.honkiem.signal('%s',%d,%d)"), Type, Value, Tier));
    }
}

void FPondDesktop::InputDevice(FInputDeviceId Device)
{
    if (!bReady || ActivePad == Device) return;
    ActivePad = Device;
    if (Device == INPUTDEVICEID_NONE)
    {
        Surface->Script(TEXT("window.honkiem.device(null)"));
        return;
    }
    // As with gamepad.ts, use standard Xbox names when the driver is generic.
    // Only send a fixed brand, never the hardware identifier.
    const auto* Devices = UInputDeviceSubsystem::Get();
    const FString Id = Devices ? Devices->GetInputDeviceHardwareIdentifier(Device).ToString() : FString();
    const bool Sony = Id.Contains(TEXT("Sony")) || Id.Contains(TEXT("PlayStation")) ||
        Id.Contains(TEXT("DualShock")) || Id.Contains(TEXT("DualSense")) || Id.Contains(TEXT("054c"));
    Surface->Script(Sony ? TEXT("window.honkiem.device('playstation')") : TEXT("window.honkiem.device('xbox')"));
    if (bProbe) UE_LOG(LogTemp, Display, TEXT("Pond UI pad hints %s"), Sony ? TEXT("playstation") : TEXT("xbox"));
}

void FPondDesktop::Pad(const FKey& Key)
{
    if (!bReady) return;
    const TCHAR* Event = Key == EKeys::Gamepad_FaceButton_Bottom ? TEXT("Accept") :
        Key == EKeys::Gamepad_FaceButton_Right ? TEXT("Escape") :
        Key == EKeys::Gamepad_Special_Right ? TEXT("Start") :
        Key == EKeys::Gamepad_DPad_Left ? TEXT("ArrowLeft") :
        Key == EKeys::Gamepad_DPad_Right ? TEXT("ArrowRight") :
        Key == EKeys::Gamepad_DPad_Up ? TEXT("ArrowUp") :
        Key == EKeys::Gamepad_DPad_Down ? TEXT("ArrowDown") : nullptr;
    if (Event) Surface->Script(FString::Printf(TEXT("window.honkiem.pad('%s')"), Event));
}
