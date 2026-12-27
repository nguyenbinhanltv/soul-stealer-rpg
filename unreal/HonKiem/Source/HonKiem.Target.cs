using UnrealBuildTool;

public class HonKiemTarget : TargetRules
{
    public HonKiemTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V8;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_9;
        ExtraModuleNames.Add("HonKiem");
    }
}
