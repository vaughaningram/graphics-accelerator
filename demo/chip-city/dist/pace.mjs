// UI pacing only. The cycle count and simulation inputs are unchanged.
export function tickBatch(scene,slow,carry=0,auto=false){
  const normal=auto?15000:scene==='city'?1050:scene==='mesh'?520:96;
  if(!slow)return {count:normal,carry:0};
  const quota=normal+carry;
  return {count:Math.floor(quota/10),carry:quota%10};
}

// The orbit advances one nearby, fully rendered view at a time. Do not skip
// angles to catch up on a slower device. Slow clock mode still applies.
export const ORBIT_HOLD_MS=1000;
export const ORBIT_MIN_FRAME_MS=44;
export const ORBIT_ANGLE_STEP=.5;
export const orbitWait=elapsed=>Math.max(0, ORBIT_MIN_FRAME_MS-elapsed);
