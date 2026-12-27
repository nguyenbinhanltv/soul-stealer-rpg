using UnrealBuildTool;

public class HonKiemEditorTarget : TargetRules
{
    public HonKiemEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V8;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_9;
        ExtraModuleNames.Add("HonKiem");
    }
}
