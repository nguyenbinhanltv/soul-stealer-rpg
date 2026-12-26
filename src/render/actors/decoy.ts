import { CylinderGeometry, Mesh, MeshBasicMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { RenderContext, SceneSystem } from '../contracts';

export function silhouette(color: number) {
  const parts = [
    new CylinderGeometry(.21,.43,1.3,8).translate(0,.68,0),
    new CylinderGeometry(.04,.56,.27,12).translate(0,1.41,0),
    new CylinderGeometry(.018,.03,1.5,4).rotateX(1.24).translate(.3,.9,.68),
  ];
  const mesh = new Mesh(mergeGeometries(parts), new MeshBasicMaterial({color,transparent:true,depthWrite:false}));
  for (const part of parts) part.dispose();
  mesh.visible = false;
  return mesh;
}

export function createDecoy({scene,env}: RenderContext): SceneSystem {
  const echo = silhouette(0x2e6270);
  scene.add(echo);
  return {
    name:'afterimage',
    update(_, {decoy, tick}) {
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
      echo.geometry.dispose();
      echo.material.dispose();
    }
  };
}
