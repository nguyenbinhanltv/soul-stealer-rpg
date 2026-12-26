using UnrealBuildTool;

public class HonKiemEditorTarget : TargetRules
{
    public HonKiemEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        ExtraModuleNames.Add("HonKiem");
    }
}
