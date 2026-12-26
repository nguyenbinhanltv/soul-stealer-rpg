using UnrealBuildTool;

public class HonKiemTarget : TargetRules
{
    public HonKiemTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_6;
        ExtraModuleNames.Add("HonKiem");
    }
}
