import { afterEach, expect, it, vi } from 'vitest';
import { Float32BufferAttribute, SRGBColorSpace, Texture } from 'three';
import { SealPrint } from '../src/render/vfx/sealPrint';

const plate = new Float32BufferAttribute([.00586,.29372,.11328,.54221],2);
function image() {
  const whole = {width:2048,height:2048,close:vi.fn()};
  const atlas = new Texture(whole as unknown as ImageBitmap);
  atlas.colorSpace=SRGBColorSpace;
  atlas.flipY=false;
  const patch={width:320,height:704,close:vi.fn()};
  const trim=vi.fn(async()=>patch);
  vi.stubGlobal('createImageBitmap',trim);
  return {atlas,whole,patch,trim};
}
afterEach(()=>{vi.unstubAllGlobals()});

it('uses the original texel coordinates including their mip alignment in both layers',async()=>{
  const {atlas,whole,patch,trim}=image();
  const base=SealPrint.take(atlas,plate), deep=SealPrint.take(atlas,plate);
  expect(deep).toBe(base);
  expect(base.picture.value).toBe(atlas);
  await Promise.resolve();
  expect(trim).toHaveBeenCalledTimes(1);
  expect(trim).toHaveBeenCalledWith(whole,0,512,320,704,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const tile=base.picture.value!;
  expect(tile.image).toBe(patch);
  expect(tile.colorSpace).toBe(atlas.colorSpace);
  expect(tile.flipY).toBe(false);
  const v=base.trim.value;
  for(let i=0;i<plate.count;i++){
    const x=plate.getX(i), y=plate.getY(i);
    expect((x-v.x)*v.z*patch.width).toBeCloseTo(x*2048,7);
    expect((y-v.y)*v.w*patch.height+512).toBeCloseTo(y*2048,7);
  }
  const drop=vi.spyOn(tile,'dispose');
  base.release();
  expect(drop).not.toHaveBeenCalled();
  deep.release();
  expect(drop).toHaveBeenCalledTimes(1);
  expect(patch.close).toHaveBeenCalledTimes(1);
  expect(whole.close).not.toHaveBeenCalled();
});
it('closes a late patch after leaving and keeps the atlas intact on a failed crop',async()=>{
  const {atlas,whole,patch,trim}=image();
  const late=SealPrint.take(atlas,plate);
  late.release();
  await Promise.resolve();
  expect(patch.close).toHaveBeenCalledTimes(1);
  trim.mockRejectedValueOnce(new Error('unsupported'));
  const next=SealPrint.take(atlas,plate);
  await Promise.resolve();
  expect(next.picture.value).toBe(atlas);
  expect(next.trim.value.toArray()).toEqual([0,0,1,1]);
  next.release();
  expect(whole.close).not.toHaveBeenCalled();
});
