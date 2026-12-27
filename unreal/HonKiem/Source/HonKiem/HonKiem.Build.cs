using UnrealBuildTool;

public class HonKiem : ModuleRules
{
    public HonKiem(ReadOnlyTargetRules target) : base(target)
    {
        // Preserve the operation order used by the simulation and the standalone tests.
        FPSemantics = FPSemanticsMode.Precise;
        if (target.Platform == UnrealTargetPlatform.Mac) PublicFrameworks.Add("Metal");
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PrivateDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "RHI", "RenderCore", "Json", "InputCore", "ApplicationCore", "SlateCore", "Slate", "ProceduralMeshComponent" });
    }
}
