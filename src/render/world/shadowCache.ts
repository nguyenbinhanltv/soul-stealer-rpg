import { DepthTexture, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, UnsignedIntType, WebGLRenderTarget, type DirectionalLight, type Group } from 'three';
import type { RenderContext } from '../contracts';

// The diorama is the first caster group. Snapshot its depth before the animated
// casters are visited. On a stationary light, seed that same PCF map instead.
// The two empty draw ranges delimit this pass without another scene traversal.
export function cacheDiorama(ctx: RenderContext, group: Group, key: DirectionalLight) {
  const solids = group.children.slice();
  const shape = new PlaneGeometry();
  shape.setDrawRange(0,0);
  const material = new MeshBasicMaterial({ colorWrite:false, depthWrite:false });
  const begin = new Mesh(shape,material), end = new Mesh(shape,material);
  begin.frustumCulled = end.frustumCulled = false;
  begin.visible = end.visible = false;
  begin.castShadow = end.castShadow = true;
  group.add(begin,end);
  group.children.splice(group.children.indexOf(begin),1);
  group.children.unshift(begin);
  let target: WebGLRenderTarget | null = null;
  const previous = new Matrix4();
  let stable = 0, valid = false;
  const reset = () => {
    target?.dispose();
    target = null;
    stable = 0;
    valid = false;
    begin.visible = end.visible = false;
    for (const mesh of solids) mesh.castShadow = true;
  };
  const copy = (restore: boolean) => {
    const { renderer } = ctx;
    const map = key.shadow.map;
    if (!map?.depthTexture || !target?.depthTexture || renderer.getRenderTarget() !== map) return;
    const a = target.depthTexture, b = map.depthTexture;
    try {
      renderer.copyTextureToTexture(restore ? a : b, restore ? b : a);
      valid = true;
    } finally { renderer.setRenderTarget(map as WebGLRenderTarget); }
  };
  begin.onBeforeShadow = () => copy(true);
  end.onAfterShadow = () => copy(false);
  return {
    reset,
    update() {
      const { shadow } = key;
      if (!ctx.env.staticShadows || ctx.quality.level === 'high' || !shadow.map?.depthTexture) {
        if (target) reset();
        return;
      }
      if (target && target.width !== shadow.map.width) reset();
      if (!previous.equals(shadow.matrix)) {
        previous.copy(shadow.matrix);
        valid = false;
        stable = 0;
      } else stable++;
      if (!target && stable >= 2) {
        const { width, height } = shadow.map;
        target = new WebGLRenderTarget(width,height, { depthTexture:new DepthTexture(width,height,UnsignedIntType) });
        ctx.renderer.initRenderTarget(target);
      }
      begin.visible = valid;
      end.visible = !valid && !!target && stable >= 2;
      for (const mesh of solids) mesh.castShadow = !valid;
    },
    dispose() { reset(); shape.dispose(); material.dispose(); },
  };
}
