import type {RenderContext} from '../contracts';
import type {WorkshopPack} from './art';
import {paperYard} from './paperYard';
import {kilnYard} from './kilnYard';
import {puppetYard} from './puppetYard';
import {drumYard} from './drumYard';

const yards = {paper:paperYard, kiln:kilnYard, puppet:puppetYard, drum:drumYard};

export function workshopFloor(ctx:RenderContext,pack:WorkshopPack) {
  return yards[pack.site](ctx,pack.atlas);
}
