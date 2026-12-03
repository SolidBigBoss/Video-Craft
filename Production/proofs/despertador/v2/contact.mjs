export function alignToFloor(data, info, floor, left, threshold = 140) {
  const { width, height, channels } = info;
  const opaque = (x, y) => data[(y * width + x) * channels + channels - 1] >= threshold;
  let bottom = height - 1;
  while (bottom >= 0 && !Array.from({length: width}, (_, x) => opaque(x, bottom)).some(Boolean)) bottom--;
  if (bottom < 0) throw new Error('Pose sem pixels de apoio');
  const points = [];
  for (let x = 0; x < width; x++) {
    for (let y = bottom; y > Math.max(-1, bottom - 15); y--) {
      if (opaque(x, y)) { points.push(x); break; }
    }
  }
  const groups = [];
  for (const x of points) {
    const group = groups.at(-1);
    if (!group || x - group.right > 6) groups.push({ left: x, right: x });
    else group.right = x;
  }
  return { top: floor - bottom, contacts: groups.filter(group => group.right - group.left > 7)
    .map(group => ({ left: left + group.left, right: left + group.right, x: left + (group.left + group.right) / 2 })) };
}
