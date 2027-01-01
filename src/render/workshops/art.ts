import {BufferGeometry, Mesh, SkinnedMesh, SRGBColorSpace, Texture, Uint8BufferAttribute} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {Site} from '../../game/workshops/types';
import library from './library.json';

const urls=import.meta.glob<string>('./models/*.{glb,webp}',{query:'?url',import:'default',eager:true});
export interface WorkshopPack{
  site:Site;
  skins:Map<string,BufferGeometry>;
  atlas:Texture;
}

/** The source nodes have served their purpose after import. All live instances
 * use the original game skeleton, one indexed draw per actor, one atlas per site. */
export async function readSkins(bytes:ArrayBuffer, site:Site){
  const {MeshoptDecoder}=await import('virtual:meshopt-reference');
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,'');
  const skins=new Map<string,BufferGeometry>();
  scene.traverse(obj=>{
    if(!(obj instanceof Mesh))return;
    const materials=Array.isArray(obj.material)?obj.material:[obj.material];
    for(const m of materials)m.dispose();
    if(obj instanceof SkinnedMesh)obj.skeleton.dispose();
    const g=obj.geometry;
    // _FINISH is a flat per-face ID. Compact the scalar after decoding:
    // the GLB representation has a minimum vertex stride of four bytes.
    const finish=g.getAttribute('_finish');
    if(finish){
      const codes=new Uint8Array(finish.count);
      for(let i=0;i<finish.count;i++)codes[i]=finish.getX(i);
      g.setAttribute('finish',new Uint8BufferAttribute(codes,1));
    }
    g.deleteAttribute('_finish');
    skins.set(obj.name,g);
  });
  const expected = [...library[site].skins,...library[site].props];
  if(skins.size!==expected.length||expected.some(name=>!skins.has(name)||!skins.get(name)!.hasAttribute('finish'))){
    for(const g of skins.values())g.dispose();
    throw new Error('skins:'+site);
  }
  return skins;
}

function release(pack:WorkshopPack){
  for(const g of pack.skins.values())g.dispose();
  pack.atlas.dispose();
  (pack.atlas.image as ImageBitmap).close();
}

async function load(site:Site,signal:AbortSignal):Promise<WorkshopPack>{
  async function get(ext:string){
    const url=urls['./models/'+site+'.'+ext];
    if(!url)throw new Error('asset:'+site+'.'+ext);
    const response=await fetch(url,{signal});
    if(!response.ok)throw new Error(url+' '+response.status);
    return response;
  }
  const [body,paint]=await Promise.all([get('glb').then(r=>r.arrayBuffer()), get('webp').then(r=>r.blob())]);
  signal.throwIfAborted();
  const skins=await readSkins(body,site);
  try{
    signal.throwIfAborted();
    const atlas=new Texture(await createImageBitmap(paint,{colorSpaceConversion:'none',premultiplyAlpha:'none'}));
    atlas.name='workshop-'+site;
    atlas.flipY=false;
    atlas.colorSpace=SRGBColorSpace;
    atlas.needsUpdate=true;
    return {site,skins,atlas};
  }catch(error){
    for(const g of skins.values())g.dispose();
    throw error;
  }
}

/** Defer each pack until the corresponding floor. A rapid replay seek or a
 * return home can supersede the request even during image/mesh decode. */
export class WorkshopArt{
  private controller?:AbortController;
  private requested:Site|null=null;
  pack?:WorkshopPack;

  constructor(private readonly fail:(error:unknown)=>void,private readonly bring=load){}
  waiting(site:Site|null|undefined){
    return !!site&&site!==this.pack?.site;
  }
  select(site:Site|null|undefined){
    if(this.requested===(site??null))return;
    this.dispose();
    if(!site||!this.waiting(site))return;
    this.requested=site;
    const controller=this.controller=new AbortController();
    const {signal}=controller;
    const timer=setTimeout(()=>{
      if(this.controller!==controller)return;
      controller.abort();
      this.fail(new DOMException(site,'TimeoutError'));
    },45000);
    signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    void this.bring(site,signal).then(pack=>{
      if(signal.aborted)release(pack);
      else this.pack=pack;
    },error=>{
      if(!signal.aborted){controller.abort();this.fail(error);}
    }).finally(()=>clearTimeout(timer));
  }
  dispose(){
    this.controller?.abort();
    this.controller=undefined;
    this.requested=null;
    if(this.pack)release(this.pack);
    this.pack=undefined;
  }
}
