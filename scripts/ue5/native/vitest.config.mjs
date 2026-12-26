// Keep the C++ checks independent from the web install and build.
export default { test: { include: ['scripts/ue5/native/*.check.mjs'], testTimeout: 60000 } };
