#pragma once

#include "CoreMinimal.h"

#if !UE_BUILD_SHIPPING
class FPondMatch;

// Opt-in workload. Keep samples in memory until the last frame so file I/O
// and diagnostic formatting don't appear as combat or restart hitches.
class FPondMetrics
{
public:
    enum class Result { Continue, Complete, Failed };
    bool Begin();
    Result Record(FPondMatch& Game, int32 Width, int32 Height);
    bool Automatic() const { return Round % 4 != 3; }

private:
    struct FSample
    {
        double Time = 0;
        float FrameMs = 0, GameMs = 0, RenderMs = 0, GPUMs = 0;
        int32 Draws = 0, Primitives = 0, Match = 0, Tick = 0, Casts = 0;
        int32 Width = 0, Height = 0;
        int64 Process = 0, Textures = 0, Metal = 0;
    };
    TArray<FSample> Rows;
    double Warmup = 120, Duration = 600, Start = 0, Last = 0, NextMemory = 0;
    int32 Round = 0;
    bool Write() const;
};
#endif
