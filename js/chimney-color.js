import * as T from 'three';
import { CONFIG as C } from './config.js';

const snowWhite=new T.Color(0xffffff);
// Match the softly lit chimney smoke used by each house.
export function chimneySmokeColor(lane,out=new T.Color()){
  return out.set(C.colors[lane]).lerp(snowWhite,.12);
}
