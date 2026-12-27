#include "SchoolSlots.h"

#if WITH_DEV_AUTOMATION_TESTS
#include "Kismet/GameplayStatics.h"
#include "Misc/AutomationTest.h"
#include "Misc/ScopeExit.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHonKiemSchoolSlots, "HonKiem.School.Slots",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FHonKiemSchoolSlots::RunTest(const FString&)
{
    using namespace hk::school;
    static_assert(!Ranked);
    const FGuid Id = FGuid::NewGuid();
    const FString Prefix = TEXT("HK_Test_") + Id.ToString();
    SchoolSlots Store;
    Store.UseTestSlots(Id);
    const Snapshot Fresh;
    if (!TestTrue(TEXT("Empty"), Store.Read() == Fresh)) return false;
    ON_SCOPE_EXIT
    {
        // Only the freshly allocated GUID slots owned by this test.
        for (const TCHAR* Suffix : {TEXT("_A"), TEXT("_B")})
            UGameplayStatics::DeleteGameInSlot(Prefix + Suffix, 0);
    };
    auto Migrated = MigrateV1(56);
    Migrated->Active = 2;
    Migrated->Effects = false;
    Migrated->Presets[2] = Build{{"pursuit", "flow"}, "lunge", "mist", "coal"};
    auto Imported = Store.Import(Fresh, *Migrated);
    if (!TestTrue(TEXT("Initial snapshot"), Imported && Imported->State.Data == *Migrated)) return false;
    const Result Battle{12, 5, 3, 2, 1, 0, 1, 999};
    auto Paid = Store.Award(*Imported, 1, Battle, 1);
    if (!TestTrue(TEXT("Award persisted"), Paid && Paid->State.Data.Last && Paid->State.Data.Xp == 79 &&
        Paid->State.Data.Last->Gained == 23 && Paid->State.LastAward == 1)) return false;
    SchoolSlots Again;
    Again.UseTestSlots(Id);
    TestTrue(TEXT("Reopen"), Again.Read() == Paid);
    TestFalse(TEXT("Stale write"), Store.Import(*Imported, *Migrated).has_value());
    TestFalse(TEXT("Duplicate"), Again.Award(*Paid, 1, Battle, 1).has_value());
    Profile Bad = *Migrated;
    Bad.Xp = 0;
    TestFalse(TEXT("Corrupt preview"), Store.Import(*Paid, Bad).has_value());
    const auto Replaced = Again.Import(*Paid, *Migrated);
    if (!TestTrue(TEXT("Keep local award id"), Replaced && Replaced->State.LastAward == 1)) return false;
    TestFalse(TEXT("No retry after import"), Store.Award(*Replaced, 1, Battle, 1).has_value());

    const FString B = Prefix + TEXT("_B");
    TArray<uint8> Data;
    if (!UGameplayStatics::LoadDataFromSlot(Data, B, 0) || Data.Num() < 10) return false;
    auto Broken = Data;
    Broken[8] ^= 1;
    if (!UGameplayStatics::SaveDataToSlot(Broken, B, 0)) return false;
    TestTrue(TEXT("Checksum fallback"), Store.Read() == Paid);
    auto Future = Data;
    Future[0] = 2;
    if (!UGameplayStatics::SaveDataToSlot(Future, B, 0)) return false;
    TestFalse(TEXT("Newer format disables even a valid older save"), Store.Read().has_value());
    TestFalse(TEXT("Cannot replace a newer save"), Store.Import(*Paid, *Migrated).has_value());
    Broken.SetNum(3);
    if (!UGameplayStatics::SaveDataToSlot(Broken, B, 0)) return false;
    TestTrue(TEXT("Truncated write fallback"), Store.Read() == Paid);
    if (!UGameplayStatics::SaveDataToSlot(Broken, Prefix + TEXT("_A"), 0)) return false;
    TestFalse(TEXT("Both corrupt"), Store.Read().has_value());
    TestFalse(TEXT("No silent reset"), Store.Import(Fresh, *Migrated).has_value());
    return true;
}
#endif
