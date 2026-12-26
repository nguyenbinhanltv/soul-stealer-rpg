using UnrealBuildTool;

public class HonKiemTarget : TargetRules
{
    public HonKiemTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        ExtraModuleNames.Add("HonKiem");
    }
}
