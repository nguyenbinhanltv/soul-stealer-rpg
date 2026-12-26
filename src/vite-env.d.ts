/// <reference types="vite/client" />

/** The version of the rules this page plays by: see scripts/rules.ts. */
declare module 'virtual:rules' {
  export const RULES: string;
}

declare module 'virtual:meshopt-reference' {
  export const MeshoptDecoder: typeof import('meshoptimizer/decoder').MeshoptDecoder;
}
