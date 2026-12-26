using UnrealBuildTool;

public class HonKiemEditorTarget : TargetRules
{
    public HonKiemEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_6;
        ExtraModuleNames.Add("HonKiem");
    }
}
