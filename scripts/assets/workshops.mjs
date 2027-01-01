/** Pack the artist GLBs separately from the opening manifest. Skin space and all
 * pivot locations stay in metres. No node transform is introduced by quantization. */
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { validateBytes } from 'gltf-validator';

const dest = 'src/render/workshops/models/';
const source = 'artifacts/workshop-art/';
const names=JSON.parse(await readFile('src/render/workshops/library.json','utf8'));
const rigs = JSON.parse(await readFile('src/render/workshops/pivots.json'));
const { MeshoptDecoder } = await import(new URL('meshopt_decoder_reference.js', import.meta.resolve('meshoptimizer')));
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression,KHRMeshQuantization])
  .registerDependencies({'meshopt.encoder':MeshoptEncoder, 'meshopt.decoder':MeshoptDecoder});

async function validate(bytes){
  const report = await validateBytes(bytes, {maxIssues:20});
  assert.equal(report.issues.numErrors,0,JSON.stringify(report.issues.messages));
}

function check(doc,site){
  const root=doc.getRoot();
  assert.deepEqual(root.listNodes().filter(n=>n.getSkin()).map(n=>n.getMesh().getName()).sort(),[...names[site].skins].sort());
  assert.deepEqual(root.listMeshes().map(m=>m.getName()).sort(),[...names[site].props,...names[site].skins].sort());
  for(const node of root.listNodes()){
    const mesh=node.getMesh();
    if(!mesh)continue;
    const name=mesh.getName();
    assert.equal(node.getName(),name);
    assert.equal(mesh.listPrimitives().length,1,name);
    const primitive=mesh.listPrimitives()[0];
    const normal=primitive.getAttribute('NORMAL');
    const finish=primitive.getAttribute('_FINISH');
    assert.equal(normal.getNormalized(),true,name);
    assert.ok(normal.getArray() instanceof Int8Array,name);
    assert.ok(finish.getArray().every(x=>Number.isInteger(x)&&x>=0&&x<=15),name);
    if(!node.getSkin()){
      assert(name.startsWith('prop-'));
      const p=mesh.listPrimitives()[0];
      for(const attr of ['POSITION','NORMAL','COLOR_0','TEXCOORD_0','_FINISH'])assert(p.getAttribute(attr),name);
      console.log(name,p.getIndices().getCount()/3,'triangles');
      continue;
    }
    const rig=rigs[name.split('-')[0]], joints=node.getSkin().listJoints();
    assert.equal(joints.length,rig.joints.length);
    for(const [i,bone] of joints.entries()){
      assert.equal(bone.getName(),name+'_'+String(i).padStart(2,'0'));
      const [parent,...origin]=rig.joints[i];
      if(parent>=0)assert.equal(bone.getParentNode(),joints[parent]);
      bone.getWorldTranslation().forEach((v,k)=>assert(Math.abs(v-origin[k])<1e-5,name+' bone '+i));
    }
    const p=mesh.listPrimitives()[0], faces=p.getIndices().getCount()/3;
    assert(faces<30000,name+' triangle budget');
    const count=p.getAttribute('POSITION').getCount();
    for(const key of ['NORMAL','COLOR_0','TEXCOORD_0','_FINISH','JOINTS_0','WEIGHTS_0']){
      const a=p.getAttribute(key);
      assert.equal(a.getCount(),count);
      assert(a.getArray().every(Number.isFinite));
    }
    assert(p.getAttribute('JOINTS_0').getArray().every(x=>x<joints.length));
    const v=[];
    for(let i=0;i<count;i++){
      p.getAttribute('WEIGHTS_0').getElement(i,v);
      assert(Math.abs(v[0]+v[1]+v[2]+v[3]-1)<.0001);
    }
    console.log(name,count,'verts',faces,'triangles',joints.length,'bones');
  }
}

function pack(primitive){
  // Keep the same space as the simulation. A round-off of 1/65536 m is
  // smaller than the visible seams at both the close and battle cameras.
  const a=primitive.getAttribute('POSITION');
  a.setArray(a.getArray().map(v=>Math.round(v*32768)/32768));
  // Signed normalized normals, stored at a four-byte stride. The maximum
  // component error is 0.5 / 127. No position or joint transform is needed.
  const normal=primitive.getAttribute('NORMAL');
  normal.setArray(Int8Array.from(normal.getArray(),v=>Math.round(v*127))).setNormalized(true);
  const finish=primitive.getAttribute('_FINISH');
  assert(finish.getArray().every(x=>Number.isInteger(x)&&x>=0&&x<=15));
  const uv=primitive.getAttribute('TEXCOORD_0');
  uv.setArray(Uint16Array.from(uv.getArray(),v=>Math.round(Math.max(0,Math.min(1,v))*65535))).setNormalized(true);
  const weights=primitive.getAttribute('WEIGHTS_0');
  if(weights){
  const packed=Uint8Array.from(weights.getArray(),v=>Math.round(v*255));
  for(let i=0;i<packed.length;i+=4){
    packed[i]=255-packed[i+1]-packed[i+2]-packed[i+3];
  }
  weights.setArray(packed).setNormalized(true);
  }
  const c=primitive.getAttribute('COLOR_0');
  c.setArray(Uint8Array.from(c.getArray(),v=>Math.round(v/257))).setNormalized(true);
}

const list=process.argv.slice(2).filter(x=>x!=='--check');
for(const site of list.length?list:Object.keys(names)){
  assert(site in names);
  const target=dest+site+'.glb';
  if(!process.argv.includes('--check')){
    const input=await readFile(source+site+'.glb');
    await validate(input);
    const doc=await io.readBinary(input);
    for(const mesh of doc.getRoot().listMeshes()) pack(mesh.listPrimitives()[0]);
    await doc.transform(reorder({encoder:MeshoptEncoder,target:'performance'}));
    doc.createExtension(KHRMeshQuantization).setRequired(true);
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
    const output=await io.writeBinary(doc);
    check(await io.readBinary(output),site);
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i','docs/tower/concepts/'+site+'-dyes.png',
      '-vf','scale=1024:1024:flags=lanczos','-c:v','libwebp','-quality','91','-compression_level','6',dest+site+'.webp']);
    await writeFile(target,output);
    console.log(site, input.length, '->',output.length);
  }
  const bytes=await readFile(target);
  const webp=await readFile(dest+site+'.webp');
  assert.equal(webp.toString('ascii',8,12),'WEBP');
  const doc = await io.readBinary(bytes);
  check(doc,site);
  // Validate the fully decoded geometry. The Khronos validator does not decode EXT_meshopt_compression.
  doc.getRoot().listExtensionsUsed().filter(ext=>ext instanceof EXTMeshoptCompression).forEach(ext=>ext.dispose());
  await validate(await io.writeBinary(doc));
  console.log(site,bytes.length+webp.length,'bytes incl. atlas');
}
