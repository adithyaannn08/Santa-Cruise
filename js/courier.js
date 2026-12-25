export const REFILL_SECONDS=8;
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function courierFlight(progress){
  const t=Math.max(0,Math.min(1,progress));
  const approach=ease(t/.48),depart=ease((t-.62)/.38);
  const drop=ease((t-.40)/.22);
  const x=-12+11.2*approach-14.2*depart;
  const z=-14+14.4*approach-17.4*depart;
  const y=46.3+Math.sin(Math.PI*approach)*1.3+Math.sin(Math.PI*depart)*1.7;
  // The elf faces local +Z; align it with each leg of the flight.
  const inYaw=Math.atan2(11.2,14.4),outYaw=Math.atan2(-14.2,-17.4);
  const turn=Math.atan2(Math.sin(outYaw-inYaw),Math.cos(outYaw-inYaw));
  const yaw=inYaw+turn*ease((t-.48)/.14);
  return {x,y,z,yaw,drop};
}
