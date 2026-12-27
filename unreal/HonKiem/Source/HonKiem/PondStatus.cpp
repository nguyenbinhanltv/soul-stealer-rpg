#include "PondDesktop.h"

#include "Dom/JsonObject.h"
#include "PondMatch.h"
#include "PondSurface.h"

// Same units and phases as GameApp's HUD publication, sampled independently of the fixed clock.
void FPondDesktop::Hud(const FPondMatch& Match, const TSharedRef<FJsonObject>& Patch)
{
    const auto& C = Match.Round;
    const auto& P = C.Hero;
    Patch->SetNumberField(TEXT("hp"), C.Health);
    Patch->SetNumberField(TEXT("maxHp"), C.MaxHealth);
    Patch->SetNumberField(TEXT("gauge"), C.Training ? C.Collected : C.Arsenal.Gauge);
    Patch->SetNumberField(TEXT("need"), C.Arsenal.Need);
    Patch->SetNumberField(TEXT("fervor"), C.Fervor);
    Patch->SetNumberField(TEXT("edge"), C.Arsenal.Edge / 12.);
    Patch->SetBoolField(TEXT("wheelReady"), C.WheelReady);
    Patch->SetNumberField(TEXT("intent"), C.Intent);
    Patch->SetNumberField(TEXT("laden"), C.Laden);
    Patch->SetBoolField(TEXT("calls"), C.Intent >= 1 && !C.Call.Active);
    Patch->SetBoolField(TEXT("autoSlash"), P.AutoSlash);
    Patch->SetNumberField(TEXT("dash"), FMath::Clamp(1 - P.DashLeft / C.DashCooldown(), 0., 1.));
    Patch->SetNumberField(TEXT("ride"), P.Act == hk::Action::Ride && P.Duration > 0 ? 1 - P.Age / P.Duration : 0);
    const auto& Storm = C.Storm;
    // The web advances the wave number before announcing the intermission.
    const bool bOrdeal = Match.bFinishOrdeal && Storm.Phase != hk::SpringOrdeal::Stage::Clear;
    const int32 Wave = bOrdeal ? Match.Session.Wave : FMath::Min(Match.Session.Wave, Match.WaveLimit);
    Patch->SetNumberField(TEXT("wave"), Match.FirstWave ? Wave : 1);
    const bool Incoming = Storm.Phase == hk::SpringOrdeal::Stage::Gathers || Storm.Phase == hk::SpringOrdeal::Stage::Falls;
    Patch->SetNumberField(TEXT("bolts"), Incoming ? Storm.Bolts - int32(Storm.Struck.size()) : 0);
    Patch->SetStringField(TEXT("wavePhase"), C.State == hk::RoundState::Victory ? TEXT("cleared") :
        C.Training || Match.Session.Fighting ? TEXT("fighting") : TEXT("intermission"));
    Patch->SetNumberField(TEXT("remaining"), C.Training ? 2 - C.Kills : Match.Session.Director.Remaining);
    const auto& Gifts = C.Gifts;
    TArray<TSharedPtr<FJsonValue>> Flowers, Levels;
    int32 Near = INDEX_NONE;
    if (Gifts.Open && C.State == hk::RoundState::Playing)
    {
        for (const auto& B : Gifts.Flowers)
        {
            if (Near == INDEX_NONE && hk::Length(P.Pose.X - B.X, P.Pose.Z - B.Z) < 1.1 * 1.6)
                Near = Flowers.Num();
            Flowers.Add(MakeShared<FJsonValueNumber>(int32(B.Kind)));
        }
    }
    for (int Level : Gifts.Levels) Levels.Add(MakeShared<FJsonValueNumber>(Level));
    Patch->SetArrayField(TEXT("flowers"), Flowers);
    Patch->SetArrayField(TEXT("levels"), Levels);
    Patch->SetNumberField(TEXT("near"), Near);
    Patch->SetNumberField(TEXT("rank"), C.Rank);
    Patch->SetNumberField(TEXT("rankPoints"), C.Points);
    Patch->SetNumberField(TEXT("rankFloor"), C.Threshold(C.Rank));
    Patch->SetNumberField(TEXT("rankNext"), C.Threshold(C.Rank + 1));
    Patch->SetNumberField(TEXT("power"), (1 + C.Rank * 0.06) * (1 + C.Tempered * 0.03));
    Patch->SetNumberField(TEXT("time"), C.Tick * hk::TickSeconds);
    Patch->SetNumberField(TEXT("kills"), C.Kills);
    if (const auto* Prey = C.Target.Find(C.Foes))
        Patch->SetStringField(TEXT("answer"), Prey->Wisp ? TEXT("pierce") : TEXT("slash"));
    else Patch->SetField(TEXT("answer"), MakeShared<FJsonValueNull>());
    if (!bBellShown && C.Chime.Charge >= 1 && C.Foes.size() >= 5)
    {
        bBellShown = true;
        Surface->Script(TEXT("window.honkiem.signal('toll')"));
    }
    TArray<TSharedPtr<FJsonValue>> Swords;
    if (C.Pair)
    {
        const auto& Fan = *C.Pair;
        static const TCHAR* States[] = {TEXT("ready"), TEXT("flying"), TEXT("recalling"), TEXT("cooldown"), TEXT("wheel"), TEXT("pointing")};
        static const TCHAR* Families[] = {TEXT("slash"), TEXT("pierce"), TEXT("crush")};
        static const TCHAR* Phases[] = {TEXT("orbit"), TEXT("aim"), TEXT("flight"), TEXT("hold"),
            TEXT("recall"), TEXT("wheel"), TEXT("ride"), TEXT("dart")};
        static const TCHAR* Layouts[] = {TEXT("peacock"), TEXT("bell"), TEXT("geese")};
        Patch->SetStringField(TEXT("formation"), Layouts[int32(Fan.Fan.Current)]);
        Patch->SetNumberField(TEXT("bell"), 1 - Fan.Fan.Rest / 12);
        Patch->SetStringField(TEXT("volley"), States[int32(Fan.Phase)]);
        Patch->SetNumberField(TEXT("volleyReady"), Fan.Phase == hk::PairPhase::Cooldown ? 1 - Fan.Cooldown / C.Flying().Cooldown() : 1);
        for (const auto& B : Fan.Blades)
        {
            auto Blade = MakeShared<FJsonObject>();
            Blade->SetNumberField(TEXT("id"), B.Id);
            Blade->SetNumberField(TEXT("tier"), B.Tier);
            Blade->SetStringField(TEXT("archetype"), Families[int32(B.Kind)]);
            Blade->SetStringField(TEXT("phase"), Phases[int32(B.Phase)]);
            Swords.Add(MakeShared<FJsonValueObject>(Blade));
        }
    }
    Patch->SetArrayField(TEXT("blades"), Swords);
}
