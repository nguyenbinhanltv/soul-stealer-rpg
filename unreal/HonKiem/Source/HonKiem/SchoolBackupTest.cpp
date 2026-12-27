#include "SchoolBackup.h"

#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHonKiemSchoolPreview, "HonKiem.School.Backup",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FHonKiemSchoolPreview::RunTest(const FString&)
{
    using namespace hk::school;
    static_assert(!Ranked);
    const auto Wrap = [](const FString& Inner)
    {
        const auto Extra = MakeShared<FJsonObject>();
        Extra->SetStringField(TEXT("hon-kiem.school"), Inner);
        Extra->SetStringField(TEXT("hon-kiem.settings"), TEXT("ignored"));
        const auto Root = MakeShared<FJsonObject>();
        Root->SetStringField(TEXT("game"), TEXT("hon-kiem"));
        Root->SetNumberField(TEXT("version"), 2);
        Root->SetObjectField(TEXT("data"), MakeShared<FJsonObject>());
        Root->SetObjectField(TEXT("extra"), Extra);
        FString Out;
        FJsonSerializer::Serialize(Root, TJsonWriterFactory<>::Create(&Out));
        return Out;
    };
    const FString Old = Wrap(TEXT("{\"schemaVersion\":1,\"xp\":56}"));
    TestTrue(TEXT("V1 XP and three defaults"), PreviewSchoolBackup(Old) == MigrateV1(56));
    const FString Current = TEXT(R"({"schemaVersion":2,"xp":25,"active":1,"effects":false,"bestWave":7,
        "last":{"kills":16,"wave":1,"perfects":2,"flanks":4,"breaks":0,"cancels":0,"finishers":3,"gained":25},
        "presets":[{"skills":[],"augment":"plain","weapon":"reed","charm":"cord"},
                   {"skills":["pursuit","flow"],"augment":"lunge","weapon":"sun","charm":"coal"},
                   {"skills":["anchor"],"augment":"plain","weapon":"mist","charm":"pearl"}]})");
    const auto Actual = PreviewSchoolBackup(Wrap(Current));
    Profile Expected;
    Expected.Xp = 25;
    Expected.Active = 1;
    Expected.Effects = false;
    Expected.BestWave = 7;
    Expected.Last = Result{16, 1, 2, 4, 0, 0, 3, 25};
    Expected.Presets[1] = Build{{"pursuit", "flow"}, "lunge", "sun", "coal"};
    Expected.Presets[2] = Build{{"anchor"}, "plain", "mist", "pearl"};
    TestTrue(TEXT("V2 result, presets and preferences"), Actual == Expected);
    TestFalse(TEXT("Unwrapped school"), PreviewSchoolBackup(Current).has_value());
    TestFalse(TEXT("No school"), PreviewSchoolBackup(TEXT("{}")).has_value());
    TestFalse(TEXT("Different game"), PreviewSchoolBackup(Old.Replace(TEXT("hon-kiem"), TEXT("other"))).has_value());
    TestFalse(TEXT("Truncated inner"), PreviewSchoolBackup(Wrap(Current.LeftChop(1))).has_value());
    const auto Reject = [this, &Current, &Wrap](const TCHAR* From, const TCHAR* To)
    {
        TestFalse(From, PreviewSchoolBackup(Wrap(Current.Replace(From, To))).has_value());
    };
    Reject(TEXT("\"schemaVersion\":2"), TEXT("\"schemaVersion\":3"));
    Reject(TEXT("\"xp\":25"), TEXT("\"xp\":24"));
    Reject(TEXT("\"xp\":25"), TEXT("\"xp\":\"25\""));
    Reject(TEXT("\"xp\":25"), TEXT("\"xp\":25.1"));
    Reject(TEXT("\"active\":1"), TEXT("\"active\":3"));
    Reject(TEXT("\"gained\":25"), TEXT("\"gained\":-1"));
    Reject(TEXT("false"), TEXT("0"));
    Reject(TEXT("pursuit"), TEXT("anchor"));
    Reject(TEXT("flow"), TEXT("pursuit"));
    Reject(TEXT("mist"), TEXT("cord"));
    return true;
}
#endif
