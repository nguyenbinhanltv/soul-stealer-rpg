import { MeshStandardMaterial, Vector2, type Texture } from 'three';
import type { RenderContext } from '../contracts';
import { HOSTILE_COLOR } from '../palette';
import { stylize } from '../stylized';

/** Paint lives in the bind pose. Only the eyes, the working edge of the tool,
 * and very lightly the chased brass take the warning hue. No white silhouette. */
export function lacquerFinish(ctx:RenderContext,charge:Vector2,atlas:Texture) {
  const mat=stylize(new MeshStandardMaterial({vertexColors:true,roughness:.71}),ctx.env,
    {rim:.64,lamp:.7,fx:true});
  const shade=mat.onBeforeCompile, key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'/workshop-skin/print';
  mat.onBeforeCompile=(shader,renderer)=>{
    shade.call(mat,shader,renderer);
    shader.uniforms.uCraftPower={value:charge};
    shader.uniforms.uCraftTell={value:HOSTILE_COLOR};
    shader.uniforms.uDyes={value:atlas};
    shader.vertexShader='uniform vec2 uCraftPower; attribute float finish; varying vec4 vPaint; varying vec2 vDyeUv;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvPaint = vec4(position,finish);vDyeUv=uv;'+
      'if(finish>6.5&&finish<7.5){float wind=sin(9.*position.x+uCraftPower.y*4.)+.51*sin(19.*position.z-uCraftPower.y*9.);float lift=smoothstep(.23,.95,position.y);transformed.xy+=vec2(.094,.147)*wind*lift;}');
    shader.fragmentShader='varying vec2 vDyeUv; uniform sampler2D uDyes; varying vec4 vPaint; uniform vec2 uCraftPower; uniform vec3 uCraftTell;\n'+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>',/* glsl */ `
        #include <roughnessmap_fragment>
        float surface=vPaint.a;
        vec3 dye=texture2D(uDyes,vDyeUv).rgb;
        if(surface>7.5){diffuseColor.rgb*=dye;surface-=8.;}
        vec2 printed = vPaint.xz + vec2(.37,1.15)*vPaint.y;
        vec4 coat = texture2D(uNoise,printed*2.26);
        vec4 speck = texture2D(uNoise,printed*vec2(7.,14.));
        float stipple = (coat.r-.5)*.53+(speck.r-.5)*.27;
        if (surface<.5) {
          diffuseColor.rgb *= 1.0+stipple;
          roughnessFactor = .78+stipple*.34;
        } else if (surface<1.5) {
          diffuseColor.rgb *= 1.17+stipple*1.35;
          roughnessFactor = .39+.14*stipple;
          totalEmissiveRadiance += uCraftTell * .16 * uCraftPower.x;
        } else if (surface<2.5) {
          roughnessFactor = .28+.23*stipple;
          diffuseColor.rgb *= 1. + stipple*.36;
        } else if(surface>5.5){
          vec3 fired = diffuseColor.rgb;
          float heat = vPaint.a>7.5?smoothstep(.4,.94,fired.r)*smoothstep(.047,.15,fired.g):1.;
          if(surface>6.5){
            float column=clamp(vPaint.y*1.04+.22*stipple,.0,1.);
            float seams=sin(19.*vPaint.x+uCraftPower.y*5.)*.11;
            diffuseColor.rgb=mix(vec3(1.,.72,.13),vec3(.81,.032,.003),smoothstep(.18,.84,column+seams));
            totalEmissiveRadiance+=diffuseColor.rgb*(1.35+1.26*uCraftPower.x);
          }else{
            float d=max(.18,1.1-vPaint.y*.56);
            totalEmissiveRadiance+=fired*heat*(.61+.62*uCraftPower.x)*(d+.54*stipple);
          }
          roughnessFactor = mix(.84,.31,heat);
        } else {
          roughnessFactor = .23;
          float eyes = 1.-step(3.5,surface);
          totalEmissiveRadiance += eyes * (vec3(1.,.25,.024)+uCraftPower.y*vec3(.46,.16,.04));
          totalEmissiveRadiance += uCraftTell * uCraftPower.x * (1.48 + .68*eyes);
        }
      `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        if (surface>.5 && surface<1.5) metalnessFactor=.39;`);
  };
  return mat;
}
