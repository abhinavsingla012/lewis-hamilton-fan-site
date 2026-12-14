// Shared with the Cycles export. Horizontal film gate with an off-axis
// shift so the full car stays centred even at an oblique angle.
export const carAngle = [-.68,.205,1];
export const homeDistance = 10.8;
export const frameMargin = .53;
export const studioAspect = 2.4;

export function frameCar(samples, inverse, distance, aspect, local) {
  let left=Infinity, right=-Infinity, top=-Infinity, bottom=Infinity;
  for (const point of samples) {
    local.copy(point).applyMatrix4(inverse);
    const depth = homeDistance-distance-local.z;
    const x = local.x/depth, y = local.y/depth;
    left=Math.min(left,x);
    right=Math.max(right,x);
    bottom=Math.min(bottom,y);
    top=Math.max(top,y);
  }
  const half = Math.max((right-left)/aspect,top-bottom)*frameMargin;
  return {half, shiftX:(left+right)/(4*half*aspect), shiftY:(top+bottom)/(4*half*aspect)};
}
