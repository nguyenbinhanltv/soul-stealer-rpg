/**
 * Stores a model in no more bytes than its numbers are worth, so that the first visit has less to
 * wait for. Nothing here needs a decoder: the page's security policy would not let one run.
 */
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize } from '@gltf-transform/functions';

/**
 * Metres. Too little to see, and what is left of a number packs well. Places stay full numbers all
 * the same: short ones would need the transform of their node, and shapes are instanced without it.
 */
const GRID = 1 / 8192;
const SHORT = 32767;

const onGrid = (accessor) => accessor.setArray(Float32Array.from(accessor.getArray(), (value) => Math.round(value / GRID) * GRID));

/** The parts of a quaternion never leave -1 to 1. */
const inShorts = (accessor) => accessor.setNormalized(true).setArray(Int16Array.from(accessor.getArray(), (value) => Math.round(Math.min(1, Math.max(-1, value)) * SHORT)));

const isFull = (accessor) => accessor?.getArray() instanceof Float32Array;

export const lighten = () => async (doc) => {
  const root = doc.getRoot();
  for (const mesh of root.listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      // Coordinates that leave the picture cannot be short, so they are rounded like places.
      for (const accessor of [part.getAttribute('POSITION'), part.getAttribute('TEXCOORD_0')]) if (isFull(accessor)) onGrid(accessor);
    }
  }
  for (const animation of root.listAnimations()) {
    for (const channel of animation.listChannels()) {
      const values = channel.getSampler().getOutput();
      if (isFull(values)) (channel.getTargetPath() === 'rotation' ? inShorts : onGrid)(values);
    }
  }
  // Without it, short normals are not allowed.
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  await doc.transform(
    quantize({
      pattern: /^(NORMAL|TEXCOORD|COLOR|WEIGHTS)(_\d)?$/,
      quantizeNormal: 8,
      quantizeTexcoord: 14,
      quantizeColor: 10,
      quantizeWeight: 8,
    }),
  );
};
