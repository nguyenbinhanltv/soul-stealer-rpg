using UnrealBuildTool;

public class HonKiem : ModuleRules
{
    public HonKiem(ReadOnlyTargetRules target) : base(target)
    {
        // Preserve the operation order used by the simulation and the standalone tests.
        FPSemantics = FPSemanticsMode.Precise;
        if (target.Platform == UnrealTargetPlatform.Mac) PublicFrameworks.AddRange(new string[] { "Metal", "WebKit", "AppKit" });
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PrivateDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "ImageCore", "RHI", "RenderCore", "Json", "InputCore", "ApplicationCore", "SlateCore", "Slate", "ProceduralMeshComponent" });
    }
}
