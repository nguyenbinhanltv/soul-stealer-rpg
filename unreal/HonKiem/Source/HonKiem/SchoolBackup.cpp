#include "SchoolBackup.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

namespace hk::school
{
namespace
{
bool ReadNatural(const FJsonObject& Obj, FStringView Key, int& Out)
{
    const auto Field = Obj.TryGetField(Key);
    if (!Field || Field->Type != EJson::Number) return false;
    const double N = Field->AsNumber();
    if (!(N >= 0 && N <= MaxXp) || N != static_cast<int>(N)) return false;
    Out = static_cast<int>(N);
    return true;
}

bool ReadId(const TSharedPtr<FJsonValue>& Field, std::string& Out)
{
    if (!Field || Field->Type != EJson::String) return false;
    const FString Id = Field->AsString();
    if (Id.IsEmpty() || Id.Len() > 32) return false;
    for (const TCHAR C : Id) if (C < 'a' || C > 'z') return false;
    Out = TCHAR_TO_UTF8(*Id);
    return true;
}

bool ReadPreset(const TSharedPtr<FJsonValue>& Field, Build& Out)
{
    if (!Field || Field->Type != EJson::Object) return false;
    const auto& Obj = *Field->AsObject();
    const TArray<TSharedPtr<FJsonValue>>* List = nullptr;
    if (!Obj.TryGetArrayField(TEXT("skills"), List) || List->Num() > 6) return false;
    for (const auto& Skill : *List) if (!ReadId(Skill, Out.Skills.emplace_back())) return false;
    return ReadId(Obj.TryGetField(TEXT("weapon")), Out.Weapon) &&
           ReadId(Obj.TryGetField(TEXT("charm")), Out.Charm) &&
           ReadId(Obj.TryGetField(TEXT("augment")), Out.Augment);
}

bool ReadResult(const FJsonObject& Obj, Result& R)
{
    return ReadNatural(Obj, TEXT("kills"), R.Kills) && ReadNatural(Obj, TEXT("wave"), R.Wave) &&
           ReadNatural(Obj, TEXT("perfects"), R.Perfects) && ReadNatural(Obj, TEXT("flanks"), R.Flanks) &&
           ReadNatural(Obj, TEXT("breaks"), R.Breaks) && ReadNatural(Obj, TEXT("cancels"), R.Cancels) &&
           ReadNatural(Obj, TEXT("finishers"), R.Finishers) && ReadNatural(Obj, TEXT("gained"), R.Gained);
}
}

std::optional<Profile> PreviewSchoolBackup(const FString& Portable)
{
    TSharedPtr<FJsonObject> Backup, P;
    if (Portable.IsEmpty() || Portable.Len() > 5'000'000 ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Portable), Backup) || !Backup) return std::nullopt;
    int Version = 0;
    const TSharedPtr<FJsonObject>* Extra = nullptr;
    if (!Backup->HasTypedField<EJson::String>(TEXT("game")) ||
        Backup->GetStringField(TEXT("game")) != TEXT("hon-kiem") ||
        !ReadNatural(*Backup, TEXT("version"), Version) || Version != 2 ||
        !Backup->HasTypedField<EJson::Object>(TEXT("data")) ||
        !Backup->TryGetObjectField(TEXT("extra"), Extra)) return std::nullopt;
    const auto Raw = (*Extra)->TryGetField(TEXT("hon-kiem.school"));
    if (!Raw || Raw->Type != EJson::String ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Raw->AsString()), P) || !P) return std::nullopt;
    Profile Out;
    if (!ReadNatural(*P, TEXT("schemaVersion"), Version) || !ReadNatural(*P, TEXT("xp"), Out.Xp))
        return std::nullopt;
    if (Version == 1) return MigrateV1(Out.Xp);
    const TArray<TSharedPtr<FJsonValue>>* Presets = nullptr;
    if (Version != 2 || !ReadNatural(*P, TEXT("active"), Out.Active) ||
        !ReadNatural(*P, TEXT("bestWave"), Out.BestWave) ||
        !P->HasTypedField<EJson::Boolean>(TEXT("effects")) ||
        !P->TryGetArrayField(TEXT("presets"), Presets) || Presets->Num() != 3) return std::nullopt;
    Out.Effects = P->GetBoolField(TEXT("effects"));
    for (int32 I = 0; I < 3; ++I) if (!ReadPreset((*Presets)[I], Out.Presets[I])) return std::nullopt;
    const auto Last = P->TryGetField(TEXT("last"));
    if (!Last) return std::nullopt;
    if (Last->Type != EJson::Null &&
        (Last->Type != EJson::Object || !ReadResult(*Last->AsObject(), Out.Last.emplace()))) return std::nullopt;
    if (!Valid(Out)) return std::nullopt;
    return Out;
}
}
