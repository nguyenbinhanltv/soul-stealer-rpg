#include "PondAudio.h"

#include "AudioDevice.h"
#include "Components/AudioComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "PondMatch.h"
#include "PondScene.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Sound/SoundWave.h"

namespace
{
FName Key(const FPondSignal& Signal, bool Hidden)
{
    const auto& E = Signal.Event;
    using hk::PondCue;
    using hk::HitSource;
    switch (E.Type)
    {
    case PondCue::Cut:
    {
        static const FName Cuts[] = {TEXT("first"), TEXT("second"), TEXT("fall"), TEXT("thrust"),
            TEXT("whirl"), TEXT("rise"), TEXT("draw")};
        return Cuts[E.CutIndex];
    }
    case PondCue::Hit:
        if (E.Source == HitSource::Hurl) return NAME_None;
        if (E.Source == HitSource::Parry) return TEXT("hit_parry");
        if (E.Critical) return TEXT("hit_crit");
        if (E.Source == HitSource::Katana) return TEXT("hit_katana");
        if (E.Source == HitSource::Pierce) return TEXT("hit_pierce");
        if (E.Source == HitSource::WheelCut) return TEXT("hitWheel");
        if (E.Source == HitSource::Recall) return TEXT("hit_recall");
        return TEXT("hit_slash");
    case PondCue::Dash: return TEXT("dash");
    case PondCue::Guard: return TEXT("guard");
    case PondCue::Parry: return E.Value ? TEXT("parry_2") : TEXT("parry_1");
    case PondCue::Windup: return Hidden ? FName(TEXT("offscreen")) : NAME_None;
    case PondCue::Killed: return E.Wisp ? TEXT("killWisp") : TEXT("kill");
    case PondCue::PlayerHit: return TEXT("playerHit");
    case PondCue::Dodged: return TEXT("dodge");
    case PondCue::Still: return TEXT("still");
    case PondCue::Collected: return TEXT("devour");
    case PondCue::Died: return TEXT("playerDeath");
    case PondCue::Landed: return TEXT("landed");
    case PondCue::Collision: return E.Value ? TEXT("collision") : TEXT("wall");
    case PondCue::Sheathe: return TEXT("sheathe");
    case PondCue::Sheathed: return TEXT("sheathed");
    case PondCue::Assigned: return TEXT("lock");
    case PondCue::Loosed: return E.Value > 0 ? FName(TEXT("volleyLaunch")) : NAME_None;
    case PondCue::Lock: return E.Foe ? FName(TEXT("lock")) : NAME_None;
    case PondCue::VolleyLaunch: return TEXT("volleyLaunch");
    case PondCue::BladeLaunch:
        if (Signal.Family == hk::BladeKind::Crush) return TEXT("launch_crush");
        return Signal.Family == hk::BladeKind::Pierce ? TEXT("launch_pierce") : TEXT("launch_slash");
    case PondCue::BladeImpact: return Signal.Family == hk::BladeKind::Crush ? TEXT("impact_crush") : TEXT("impact");
    case PondCue::RecallStart: return TEXT("recallStart");
    case PondCue::BladeReturn: return TEXT("bladeReturn");
    case PondCue::Counter:
        if (E.Wisp) return E.Climax ? TEXT("counter_pierce_1") : TEXT("counter_pierce_0");
        return E.Climax ? TEXT("counter_slash_1") : TEXT("counter_slash_0");
    case PondCue::BoltWindup: return Hidden ? FName(TEXT("boltHidden")) : NAME_None;
    case PondCue::Shoot: return TEXT("shoot");
    case PondCue::Turned: return TEXT("boltTurned");
    case PondCue::ReturnEnd: return E.Connected ? FName(TEXT("returnedHit")) : NAME_None;
    case PondCue::EdgeFull: return TEXT("edgeFull");
    case PondCue::Crescent: return TEXT("crescent");
    case PondCue::BladeGained: return TEXT("bladeGained");
    case PondCue::BladeMerged: return TEXT("merge2");
    case PondCue::RecallCleave: return TEXT("recallCleave");
    case PondCue::BambooRise: return TEXT("bambooRise");
    case PondCue::BambooCut:
        if (!E.Broken) return TEXT("bamboo_cut");
        return E.Hostile ? TEXT("bamboo_foe") : TEXT("bamboo_body");
    case PondCue::BambooFall: return E.Contacts > 0 ? TEXT("bambooHits") : TEXT("bambooFall");
    case PondCue::BambooSpring: return TEXT("bambooSpring");
    case PondCue::Toll: return E.Full ? TEXT("fullToll") : TEXT("toll");
    case PondCue::TollReady: return TEXT("tollReady");
    case PondCue::WheelReady: return TEXT("wheelReady");
    case PondCue::WheelForm: return TEXT("wheelForm");
    case PondCue::WheelTurn: return TEXT("wheelTurn");
    case PondCue::WheelRelease: return TEXT("wheelRelease");
    case PondCue::RideStart: return TEXT("rideStart");
    case PondCue::RideEnd: return E.Connected ? TEXT("rideDart") : TEXT("rideEnd");
    case PondCue::MyriadStart: return TEXT("myriad");
    case PondCue::MyriadRise: return TEXT("myriadRise");
    case PondCue::MyriadGather: return TEXT("myriadGather");
    case PondCue::MyriadFall: return TEXT("myriadFall");
    case PondCue::IntentReady: return TEXT("intentReady");
    case PondCue::GroundImpact: return TEXT("groundImpact");
    case PondCue::WaveStart: return TEXT("waveStart");
    case PondCue::WaveClear: return TEXT("waveClear");
    case PondCue::RankUp: return TEXT("rankUp");
    case PondCue::Offer: return TEXT("offer");
    case PondCue::Blessing: return TEXT("blessing");
    case PondCue::FormationChanged: return TEXT("formation");
    case PondCue::BellReady: return TEXT("bellReady");
    case PondCue::BellRing: return TEXT("bellRing");
    case PondCue::Thunder: return TEXT("thunder");
    case PondCue::BoltCaught:
    case PondCue::Skyfall: return TEXT("skyfall");
    case PondCue::Ordeal: return TEXT("ordeal");
    case PondCue::OrdealPassed: return E.Full ? TEXT("flawless") : TEXT("ordealPassed");
    case PondCue::AutoSlash: return E.Value ? TEXT("autoOn") : TEXT("autoOff");
    default: return NAME_None;
    }
}

bool Offscreen(APlayerController* Player, const FVector& At)
{
    if (!Player) return false;
    FVector2D P;
    int32 W, H;
    Player->GetViewportSize(W, H);
    return !Player->ProjectWorldLocationToScreen(At, P) || P.X < 0 || P.Y < 0 || P.X >= W || P.Y >= H;
}
}

bool UPondAudio::Load(APondScene* Scene)
{
    const auto ReadBank = [](const TCHAR* Folder, int32 Clips, int32 Samples) -> TSharedPtr<FJsonObject> {
        FString Data;
        TSharedPtr<FJsonObject> Json;
        const FString File = FPaths::ProjectContentDir() / Folder / TEXT("Data/Cues.json");
        if (!FFileHelper::LoadFileToString(Data, *File) ||
            !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Data), Json) || !Json ||
            Json->GetIntegerField(TEXT("rate")) != 44100) return nullptr;
        const auto Sounds = Json->GetObjectField(TEXT("effects"));
        const auto Triggers = Json->GetObjectField(TEXT("cues"));
        if (!Sounds || !Triggers || Sounds->Values.Num() != Samples || Triggers->Values.Num() != Clips)
            return nullptr;
        for (const auto& Item : Sounds->Values)
        {
            const FString Name(Item.Key.ToView());
            const FString Stem = TEXT("HK_") + Name;
            const FString Object = FString(TEXT("/Game/")) + Folder + TEXT("/") + Stem + TEXT(".") + Stem;
            if (Name.IsEmpty() || !FChar::IsAlpha(Name[0]) || Object.Contains(TEXT("..")) ||
                Object != Item.Value->AsObject()->GetStringField(TEXT("object"))) return nullptr;
        }
        return Json;
    };
    const auto Root = ReadBank(TEXT("PondEffects"), 41, 20);
    const auto Spring = ReadBank(TEXT("PondSpringSounds"), 55, 19);
    if (!Root || !Spring) return false;
    const auto Effects = Root->GetObjectField(TEXT("effects"));
    const auto Cues = Root->GetObjectField(TEXT("cues"));
    for (const auto& Item : Spring->GetArrayField(TEXT("shared")))
        if (!Effects->HasField(Item->AsString())) return false;
    for (const auto& Item : Spring->GetObjectField(TEXT("effects"))->Values)
    {
        if (Effects->HasField(Item.Key)) return false;
        Effects->SetField(Item.Key, Item.Value);
    }
    for (const auto& Item : Spring->GetObjectField(TEXT("cues"))->Values)
    {
        if (Cues->HasField(Item.Key)) return false;
        Cues->SetField(Item.Key, Item.Value);
    }
    for (const auto& Pair : Effects->Values)
    {
        const auto Spec = Pair.Value->AsObject();
        const FString Path = Spec->GetStringField(TEXT("object"));
        auto* Wave = LoadObject<USoundWave>(nullptr, *Path);
        if (!Wave || Wave->bLooping || FMath::Abs(Wave->Duration * 44100.0 - Spec->GetNumberField(TEXT("count"))) > 1)
        {
            UE_LOG(LogTemp, Error, TEXT("Pond effect invalid: %s"), *Pair.Key);
            return false;
        }
        Waves.Add(FName(*Pair.Key), Wave);
    }
    for (const auto& Pair : Cues->Values)
    {
        const auto Cue = Pair.Value->AsObject();
        const FString Sound = Cue->GetStringField(TEXT("sound"));
        const FName Id(*Sound);
        if (!Waves.Contains(Id)) return false;
        const auto Spec = Effects->GetObjectField(Sound);
        if (!Spec) return false;
        Bank.Add(FName(*Pair.Key), FPondClip{Id,
            Spec->GetNumberField(TEXT("gain")) * Cue->GetNumberField(TEXT("gain")),
            Cue->GetNumberField(TEXT("rate")), Spec->GetNumberField(TEXT("rest")),
            Spec->GetNumberField(TEXT("vary")), Spec->GetBoolField(TEXT("vital")), Cue->GetBoolField(TEXT("local"))});
    }
    for (const TCHAR* Name : {TEXT("first"), TEXT("second"), TEXT("fall"), TEXT("thrust"), TEXT("whirl"),
         TEXT("rise"), TEXT("draw"), TEXT("hit_parry"), TEXT("hit_crit"), TEXT("hit_katana"), TEXT("hit_slash"),
         TEXT("hit_pierce"), TEXT("hit_recall"), TEXT("dash"), TEXT("guard"), TEXT("parry_1"), TEXT("parry_2"),
         TEXT("offscreen"), TEXT("kill"), TEXT("playerHit"), TEXT("dodge"), TEXT("still"), TEXT("devour"),
         TEXT("playerDeath"), TEXT("landed"), TEXT("collision"), TEXT("wall"), TEXT("sheathe"), TEXT("sheathed"),
         TEXT("lock"), TEXT("volleyLaunch"), TEXT("launch_slash"), TEXT("launch_pierce"), TEXT("impact"),
         TEXT("recallStart"), TEXT("bladeReturn"), TEXT("counter"), TEXT("autoOn"), TEXT("autoOff")})
    {
        if (!Bank.Contains(FName(Name)))
        {
            UE_LOG(LogTemp, Error, TEXT("Pond cue absent: %s"), Name);
            return false;
        }
    }
    if (Bank.Num() != 96) return false;
    // The training bank already contains both PCM effects. Use the web crush
    // parameters with their base gains, before applying per-voice variation.
    auto Launch = Bank.FindChecked(TEXT("launch_slash"));
    Launch.Rate = 0.7;
    Bank.Add(TEXT("launch_crush"), Launch);
    auto Impact = Bank.FindChecked(TEXT("wall"));
    if (Impact.Sound != TEXT("boom")) return false;
    Impact.Gain = Effects->GetObjectField(TEXT("boom"))->GetNumberField(TEXT("gain"));
    Impact.Rate = 1;
    Bank.Add(TEXT("impact_crush"), Impact);
    for (const auto& Pitch : Root->GetArrayField(TEXT("souls"))) Scale.Add(Pitch->AsNumber());
    UE_LOG(LogTemp, Display, TEXT("Pond audio loaded %d waves %d cues"), Waves.Num(), Bank.Num());
#if !UE_BUILD_SHIPPING
    bMeasure = (FParse::Param(FCommandLine::Get(), TEXT("HonKiemRoundCapture")) ||
                FParse::Param(FCommandLine::Get(), TEXT("HonKiemWaveCapture"))) &&
        FParse::Param(FCommandLine::Get(), TEXT("HonKiemMeasureAudio"));
    if (bMeasure)
    {
        auto* Device = Scene->GetWorld()->GetAudioDeviceRaw();
        if (!Device) return false;
        Device->StartRecording(nullptr, 120);
    }
#endif
    return Waves.Num() == 39 && Bank.Num() == 98 && Scale.Num() == 13;
}

void UPondAudio::SetLevel(float Value)
{
    if (Value == Level) return;
    Level = FMath::Clamp(Value, 0.f, 1.f);
    Stop();
}

void UPondAudio::Stop()
{
    for (UAudioComponent* VoicePtr : Voices) if (IsValid(VoicePtr)) VoicePtr->Stop();
    Queue.Reset();
    Last.Reset();
    LastTick = Step = 0;
    LastSoul = -1;
}

UAudioComponent* UPondAudio::Voice(APondScene* Scene, USoundWave* Wave)
{
    for (UAudioComponent* Slot : Voices)
    {
        if (IsValid(Slot) && !Slot->IsPlaying())
        {
            Slot->SetSound(Wave);
            return Slot;
        }
    }
    auto* Slot = UGameplayStatics::CreateSound2D(Scene, Wave, 1, 1, 0, nullptr, false, false);
    if (Slot) Voices.Add(Slot);
    return Slot;
}

void UPondAudio::Update(APondScene* Scene, const FPondMatch& Match)
{
    if (Match.Round.Tick < LastTick || (Match.Paused && LastTick)) Stop();
    if (Level == 0 || Match.Paused || !Scene->GetWorld()->AllowAudioPlayback()) return;
    LastTick = Match.Round.Tick;
    const double Now = Scene->GetWorld()->GetAudioTimeSeconds();
    int32 Active = Queue.Num();
    for (UAudioComponent* Slot : Voices) if (IsValid(Slot) && Slot->IsPlaying()) ++Active;
    for (const auto& Cue : Match.Cues)
    {
        const auto& E = Cue.Event;
        const bool Unseen = (E.Type == hk::PondCue::Windup || E.Type == hk::PondCue::BoltWindup) &&
            Offscreen(Scene->GetWorld()->GetFirstPlayerController(), Scene->WorldPoint(Cue.At));
        const FName Id = Key(Cue, Unseen);
        if (Id.IsNone()) continue;
        const auto* Entry = Bank.Find(Id);
        if (!ensureMsgf(Entry, TEXT("Missing pond cue %s"), *Id.ToString())) continue;
        const auto& Clip = *Entry;
        const double Due = Now + Match.Frame.CueDelay(Cue.Batch);
        const double* Before = Last.Find(Clip.Sound);
        const int32 Limit = PLATFORM_IOS || PLATFORM_ANDROID ? 12 : 32;
        if ((Before && Due - *Before < Clip.Rest) || Active >= Limit ||
            (Active >= FMath::Min(24, Limit - 2) && !Clip.bVital)) continue;
        Last.Add(Clip.Sound, Due);
        double Rate = Clip.Rate, Gain = Clip.Gain;
        if (E.Type == hk::PondCue::BoltCaught)
        {
            // The same boom source as skyfall, with the web catch envelope.
            Rate = E.Full ? .72 : .95;
            Gain *= 1.4 / 1.35;
        }
        if (E.Type == hk::PondCue::Assigned)
        {
            Rate = 1 + E.Value * 0.12;
            Gain *= 1.2;
        }
        if (E.Type == hk::PondCue::Loosed) Rate = 1.2;
        if (E.Type == hk::PondCue::BladeMerged && Match.Round.Pair)
            for (const auto& Blade : Match.Round.Pair->Blades)
                if (Blade.Id == E.Foe) Rate = 1 + (Blade.Tier - 2) * 0.04;
        if (E.Type == hk::PondCue::Collision && E.Value && E.Contacts > 1)
        {
            Rate = 2.1 - 0.25 * E.Contacts;
            Gain *= (0.45 + 0.1 * E.Contacts) / 0.55;
        }
        if (Clip.Sound == TEXT("soul"))
        {
            Step = Due - LastSoul < 0.9 ? FMath::Min(12, Step + 1) : 0;
            LastSoul = Due;
            Rate = Scale[Step];
        }
        const bool Self = E.Type == hk::PondCue::Cut || E.Type == hk::PondCue::Guard;
        double Source = Cue.At.X * 0.01;
        switch (E.Type)
        {
        case hk::PondCue::Hit:
        case hk::PondCue::Shoot:
        case hk::PondCue::Turned:
        case hk::PondCue::ReturnEnd:
        case hk::PondCue::BambooRise:
        case hk::PondCue::BambooCut:
        case hk::PondCue::BambooFall:
        case hk::PondCue::BambooSpring:
        case hk::PondCue::GroundImpact:
        case hk::PondCue::BoltCaught:
        case hk::PondCue::Skyfall:
        case hk::PondCue::Crescent:
        case hk::PondCue::MyriadFall:
        case hk::PondCue::BellRing:
        case hk::PondCue::Thunder: Source = E.X; break;
        case hk::PondCue::Toll:
        case hk::PondCue::TollReady: Source = hk::Bell.X; break;
        default: break;
        }
        const double Offset = Clip.bLocal && !Self ? Source - Match.Round.Hero.Pose.X : 0;
        Queue.Add({Due, Clip.Sound, float(Gain / (1 + FMath::Abs(Offset) * 0.05)),
                   float(Rate * (1 + (Variation.FRand() * 2 - 1) * Clip.Vary)), Cue.Tick});
        ++Active;
    }
    Queue.RemoveAll([&](const FPondNote& Note) {
        if (Note.Due > Now) return false;
        auto* Slot = Voice(Scene, Waves.FindChecked(Note.Sound));
        if (Slot)
        {
            Slot->SetVolumeMultiplier(Note.Volume * Level);
            Slot->SetPitchMultiplier(Note.Pitch);
            Slot->Play();
            ++Played;
            if (bMeasure) UE_LOG(LogTemp, Display, TEXT("Pond audio tick %d %s late %.2f ms"), Note.Tick,
                                 *Note.Sound.ToString(), (Now - Note.Due) * 1000);
        }
        return true;
    });
}

bool UPondAudio::CheckMix(APondScene* Scene)
{
    if (!bMeasure) return true;
    auto* Device = Scene->GetWorld()->GetAudioDeviceRaw();
    if (!Device) return false;
    float Channels = 0, Hz = 0;
    const auto& Samples = Device->StopRecording(nullptr, Channels, Hz);
    float Peak = 0;
    int32 Audible = 0;
    for (float Value : Samples)
    {
        if (!FMath::IsFinite(Value)) return false;
        Peak = FMath::Max(Peak, FMath::Abs(Value));
        if (FMath::Abs(Value) > 0.001f) ++Audible;
    }
    UE_LOG(LogTemp, Display, TEXT("Pond mixer %d starts %d voices %.0f Hz %.0f ch peak %.5f active %d / %d"),
           Played, Voices.Num(), Hz, Channels, Peak, Audible, Samples.Num());
    return Played > 0 && Channels > 0 && Hz > 0 && Peak > 0.01f && Peak <= 1 && Audible > 1000;
}
