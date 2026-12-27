#include "CoreTypes.h"
#if PLATFORM_MAC && !UE_BUILD_SHIPPING
#include "Mac/MacSystemIncludes.h"
#import <Metal/Metal.h>

// The active adapter is unambiguous on a single-GPU Mac. On multi-GPU
// systems leave this channel unknown instead of guessing the game's adapter.
int64 PondMetalAllocations()
{
    @autoreleasepool
    {
        NSArray<id<MTLDevice>>* Devices = MTLCopyAllDevices();
        const int64 Bytes = Devices.count == 1 ? static_cast<int64>(Devices.firstObject.currentAllocatedSize) : 0;
#if !__has_feature(objc_arc)
        [Devices release];
#endif
        return Bytes;
    }
}
#endif
