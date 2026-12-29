import { CylinderGeometry, Mesh, MeshBasicMaterial, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cuts } from '../callings';
import type { RenderContext, SceneSystem } from '../contracts';

/** A coat, a hat and a sword; or a bare head and two arms that are held up, for whoever has neither. */
function outline(armed: boolean) {
  const parts = armed ? [
    new CylinderGeometry(.21,.43,1.3,8).translate(0,.68,0),
    new CylinderGeometry(.04,.56,.27,12).translate(0,1.41,0),
    new CylinderGeometry(.018,.03,1.5,4).rotateX(1.24).translate(.3,.9,.68),
  ] : [
    new CylinderGeometry(.27,.36,1.3,8).translate(0,.68,0),
    new CylinderGeometry(.13,.11,.27,8).translate(0,1.5,.04),
    ...[-1, 1].map((side) => new CylinderGeometry(.06,.08,.5,5).rotateX(1).translate(.2 * side,1.24,.3)),
  ];
  const whole = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return whole;
}
export function silhouette(color: number) {
  const mesh = new Mesh(outline(true), new MeshBasicMaterial({color,transparent:true,depthWrite:false}));
  mesh.visible = false;
  return mesh;
}

export function createDecoy({scene,env}: RenderContext): SceneSystem {
  const echo = silhouette(0x2e6270);
  const armed = echo.geometry;
  let bare: BufferGeometry | null = null;
  scene.add(echo);
  return {
    name:'afterimage',
    update(_, {calling, decoy, tick}) {
      if (decoy || env.ghost) echo.geometry = cuts({calling}) ? armed : (bare ??= outline(false));
      if(env.ghost) {
        echo.visible=true;
        echo.material.color.setHex(0x86efec);
        echo.material.opacity=.54;
        echo.position.set(env.ghost.x,0,env.ghost.z);
        echo.rotation.y=env.ghost.facing;
        return;
      }
      echo.visible = !!decoy;
      if (!decoy) return;
      echo.material.color.setHex(0x2e6270);
      echo.position.set(decoy.x,0,decoy.z);
      echo.rotation.y = decoy.facing;
      echo.material.opacity = Math.min(.64,(decoy.until-tick)/32);
    },
    dispose() {
      echo.removeFromParent();
      armed.dispose();
      bare?.dispose();
      echo.material.dispose();
    }
  };
}
