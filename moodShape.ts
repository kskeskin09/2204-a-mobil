// Each part passes through a sad, a calm and a happy pose along one quadratic curve,
// so every slider position has its own expression and nothing jumps in between.
function pose(sad: number, calm: number, happy: number) {
  return (t: number) => calm + ((happy - sad) / 2) * t + ((happy + sad) / 2 - calm) * t * t;
}

const mouthHalf = pose(14, 14.5, 19);
const mouthEnd = pose(72, 67, 62);
const mouthBend = pose(58, 68.5, 81);
const eyeHeight = pose(5.8, 6.2, 5.6);
const eyeY = pose(48.5, 47, 46);
const browOuter = pose(37.5, 33, 30.5);
const browInner = pose(28.5, 32, 29.5);
const browArch = pose(31, 29.5, 23.5);
const cheekGlow = pose(0.05, 0.2, 0.55);
const cheekY = pose(65, 63, 61);

/** Geometry on a 100 x 100 canvas for a mood from 1 (saddest) to 5 (happiest). */
export function moodShape(mood: number) {
  const t = Math.min(1, Math.max(-1, (mood - 3) / 2));
  const n = (value: number) => Number(value.toFixed(3));
  const half = mouthHalf(t);
  const end = n(mouthEnd(t));
  const bend = n(mouthBend(t));
  const brow = (outer: number, middle: number, inner: number) =>
    `M${outer} ${n(browOuter(t))} Q${middle} ${n(browArch(t))} ${inner} ${n(browInner(t))}`;
  return {
    mouth: `M${n(50 - half)} ${end} C${n(50 - half * 0.5)} ${bend} ${n(50 + half * 0.5)} ${bend} ${n(50 + half)} ${end}`,
    leftBrow: brow(26, 33.5, 41),
    rightBrow: brow(74, 66.5, 59),
    eyeY: n(eyeY(t)),
    eyeHeight: n(eyeHeight(t)),
    cheekY: n(cheekY(t)),
    cheekGlow: n(cheekGlow(t)),
  };
}
