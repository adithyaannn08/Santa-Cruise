export const CONFIG = {
  radius: 40, worldFlatten: .55, radiansPerBeat: 0.072, lanes: [-0.31, -0.105, 0.105, 0.31],
  colors: [0xff243d, 0x168cff, 0x16ef72, 0xffb315],
  cssColors: ['#ff565e','#55baff','#67ed98','#ffd06a'],
  house: { size: 4.7, scale: 1, rotationOffset: 0, positionOffset: [0,0,0], chimneyOffset: [-0.803,3.50,0.218] },
  sleigh: { size: 3.1, scale: 1, rotationOffset: Math.PI/2, positionOffset: [0,0,0] },
  elf: { size: 1.5, scale: 1, rotationOffset: 0, positionOffset: [0,0,0] },
  pixelRatio: 2
};
export function surface(phi, theta, r = CONFIG.radius) {
  return [r*Math.sin(phi),r*Math.cos(phi)*Math.cos(theta),-r*Math.cos(phi)*Math.sin(theta)];
}
