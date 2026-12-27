#include "PondController.h"

#include "Dom/JsonObject.h"

namespace
{
FKey PhysicalKey(const FString& Code)
{
    if (Code.Len() == 4 && Code.StartsWith(TEXT("Key")) && Code[3] >= 'A' && Code[3] <= 'Z')
        return FKey(FName(*Code.Right(1), FNAME_Find));
    if (Code.Len() == 6 && Code.StartsWith(TEXT("Digit")) && Code[5] >= '0' && Code[5] <= '9')
    {
        static const FKey Digits[] = {EKeys::Zero, EKeys::One, EKeys::Two, EKeys::Three, EKeys::Four,
                                      EKeys::Five, EKeys::Six, EKeys::Seven, EKeys::Eight, EKeys::Nine};
        return Digits[Code[5] - '0'];
    }
    if (Code.Len() == 7 && Code.StartsWith(TEXT("Numpad")) && Code[6] >= '0' && Code[6] <= '9')
    {
        static const FKey Digits[] = {EKeys::NumPadZero, EKeys::NumPadOne, EKeys::NumPadTwo, EKeys::NumPadThree,
            EKeys::NumPadFour, EKeys::NumPadFive, EKeys::NumPadSix, EKeys::NumPadSeven, EKeys::NumPadEight, EKeys::NumPadNine};
        return Digits[Code[6] - '0'];
    }
    static const TMap<FString, FKey> Other = {
        {TEXT("ArrowUp"), EKeys::Up}, {TEXT("ArrowLeft"), EKeys::Left},
        {TEXT("ArrowDown"), EKeys::Down}, {TEXT("ArrowRight"), EKeys::Right},
        {TEXT("ShiftLeft"), EKeys::LeftShift}, {TEXT("ShiftRight"), EKeys::RightShift},
        {TEXT("Space"), EKeys::SpaceBar}, {TEXT("Slash"), EKeys::Slash},
        {TEXT("NumpadAdd"), EKeys::Add}, {TEXT("NumpadSubtract"), EKeys::Subtract},
        {TEXT("NumpadMultiply"), EKeys::Multiply}, {TEXT("NumpadDivide"), EKeys::Divide},
        {TEXT("NumpadDecimal"), EKeys::Decimal}, {TEXT("BracketLeft"), EKeys::LeftBracket},
        {TEXT("BracketRight"), EKeys::RightBracket}, {TEXT("Semicolon"), EKeys::Semicolon},
        {TEXT("Quote"), EKeys::Apostrophe}, {TEXT("Comma"), EKeys::Comma}, {TEXT("Period"), EKeys::Period},
        {TEXT("Backslash"), EKeys::Backslash}, {TEXT("IntlBackslash"), EKeys::Backslash},
        {TEXT("Minus"), EKeys::Hyphen}, {TEXT("Equal"), EKeys::Equals}
    };
    return Other.FindRef(Code);
}
}

void APondController::BindDesktop(const FJsonObject& Map)
{
    static const TMap<FString, FKey> Action = {
        {TEXT("up"), EKeys::W}, {TEXT("left"), EKeys::A}, {TEXT("down"), EKeys::S}, {TEXT("right"), EKeys::D},
        {TEXT("dash"), EKeys::SpaceBar}, {TEXT("volley"), EKeys::E}, {TEXT("wheel"), EKeys::R},
        {TEXT("myriad"), EKeys::X}, {TEXT("formation"), EKeys::C}, {TEXT("slash"), EKeys::J},
        {TEXT("cycleTarget"), EKeys::Q}, {TEXT("toggleAuto"), EKeys::F}
    };
    TMap<FKey, FKey> Next;
    for (const auto& Pair : Action)
    {
        TArray<FString> Codes;
        if (!Map.TryGetStringArrayField(Pair.Key, Codes) || Codes.IsEmpty() || Codes.Num() > 3) return;
        for (const auto& Code : Codes)
        {
            const auto Key = PhysicalKey(Code);
            if (!Key.IsValid() || Next.Contains(Key)) return;
            Next.Add(Key, Pair.Value);
        }
    }
    if (!Bindings.OrderIndependentCompareEqual(Next))
    {
        ResetControls();
        Bindings = MoveTemp(Next);
    }
}

FKey APondController::Logical(FKey Key) const
{
    if (Bindings.IsEmpty() || Key.IsGamepadKey() || Key.IsMouseButton()) return Key;
    return Bindings.FindRef(Key);
}
