// SDK smoke test only. No engine headers, provisioning or game content.
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <bit>
#include <cstdio>

static_assert(std::bit_cast<unsigned long long>(1.0) == 0x3ff0000000000000ULL);

int main(int argc, char** argv) {
    @autoreleasepool {
        if (argc != 2) return 2;
        id<MTLDevice> gpu = MTLCreateSystemDefaultDevice();
        if (!gpu) return 3;
        NSError* error = nil;
        NSURL* url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:argv[1]]];
        id<MTLLibrary> lib = [gpu newLibraryWithURL:url error:&error];
        if (!lib) { NSLog(@"%@", error); return 4; }
        id<MTLFunction> kernel = [lib newFunctionWithName:@"meter"];
        if (!kernel) return 5;
        id<MTLComputePipelineState> pipeline = [gpu newComputePipelineStateWithFunction:kernel error:&error];
        if (!pipeline) { NSLog(@"%@", error); return 6; }

        float meter = 1.0f;
        id<MTLBuffer> buffer = [gpu newBufferWithBytes:&meter length:sizeof(meter) options:MTLResourceStorageModeShared];
        id<MTLCommandQueue> queue = [gpu newCommandQueue];
        id<MTLCommandBuffer> command = [queue commandBuffer];
        id<MTLComputeCommandEncoder> encoder = [command computeCommandEncoder];
        if (!buffer || !encoder) return 7;
        [encoder setComputePipelineState:pipeline];
        [encoder setBuffer:buffer offset:0 atIndex:0];
        const auto one = MTLSizeMake(1, 1, 1);
        [encoder dispatchThreadgroups:one threadsPerThreadgroup:one];
        [encoder endEncoding];
        [command commit];
        [command waitUntilCompleted];
        if (command.status != MTLCommandBufferStatusCompleted) { NSLog(@"%@", command.error); return 8; }
        const float cm = *static_cast<float*>(buffer.contents);
        if (cm != 100.0f) return 9;
        std::printf("C++20 + Metal on %s: 1 m -> %.0f cm\n", gpu.name.UTF8String, cm);
    }
    return 0;
}
