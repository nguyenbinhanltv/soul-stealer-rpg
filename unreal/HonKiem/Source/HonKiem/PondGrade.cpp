#include "PondScene.h"

#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/CommandLine.h"
#include "PondMatch.h"

bool APondScene::PrepareFilm()
{
#if PLATFORM_MAC || PLATFORM_WINDOWS
    if (!FApp::CanEverRender()) return true;
#if !UE_BUILD_SHIPPING
    if (FParse::Param(FCommandLine::Get(), TEXT("HonKiemEngineTone"))) return true;
#endif
    auto* Pass = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/PondGrade/PondFilm.PondFilm"));
    if (!Pass) return false;
    Film = UMaterialInstanceDynamic::Create(Pass, this);
    if (!Film) return false;
    UE_LOG(LogTemp, Display, TEXT("Pond desktop colour pass ready"));
#endif
    return true;
}

void APondScene::Grade(double Elapsed)
{
    if (!Film || !Match) return;
    const auto& Round = Match->Round;
    if (Match->Intro || Round.Tick == 0) Hurt = Drain = 0;
    for (const auto& Cue : Match->Cues)
        if (Cue.Event.Type == hk::PondCue::PlayerHit) Hurt = 1;
    const float Dt = float(Elapsed);
    Hurt = FMath::Max(0.f, Hurt - Dt * 1.8f);
    const double HP = Round.Health / double(Round.MaxHealth);
    const float Target = Round.State == hk::RoundState::Defeat ? .75f :
        (!Match->Intro && !Match->Paused && HP < .3 ? float((.3 - HP) * 1.4) : 0.f);
    Drain += (Target - Drain) * FMath::Min(1.f, Dt * 3);
    Film->SetScalarParameterValue(TEXT("uHurt"), Hurt);
    Film->SetScalarParameterValue(TEXT("uDrain"), Drain);
    Film->SetScalarParameterValue(TEXT("uBloom"), Match->Quality == 0 ? 0.f : .8f);
}
