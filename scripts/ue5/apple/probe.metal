#include <metal_stdlib>
using namespace metal;

kernel void meter(device float *distance [[buffer(0)]]) {
    *distance *= 100.0f;
}
