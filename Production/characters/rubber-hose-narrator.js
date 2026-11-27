const skin = '#f2bd85';
const coat = '#bb3340';
const cream = '#fff6e3';

function glove(ctx, x, y, lift) {
  ellipse(ctx, x, y, 18, 21, cream, 4, lift);
  ellipse(ctx, x - 13, y - 4, 7, 11, cream, 0, -.6);
  for (const offset of [-5, 4]) {
    hose(ctx, [x + offset, y - 9], [x + offset + 2, y], 2, 2, ink);
  }
}

function face(ctx, expression) {
  const { surprise, smile, blink, glance } = expression;
  ellipse(ctx, 5, -254, 58, 54, skin, 5);
  ellipse(ctx, -50, -247, 13, 16, skin, 4);
  shape(ctx, '#56342e', () => {
    ctx.moveTo(-50, -252);
    ctx.bezierCurveTo(-85, -310, -8, -318, -34, -337);
    ctx.bezierCurveTo(6, -331, 12, -310, 42, -324);
    ctx.bezierCurveTo(47, -309, 43, -296, 59, -285);
    ctx.bezierCurveTo(37, -286, 17, -292, -13, -268);
    ctx.lineTo(-39, -242);
  }, 5);
  for (const x of [-9, 30]) {
    const eye = 17 * (1 + .24 * surprise) * (1 - blink);
    ellipse(ctx, x, -258, 13, eye, cream, 2);
    if (eye > 3) ellipse(ctx, x + 4 + glance * 5, -258, 5, eye * .65, ink);
    hose(ctx, [x - 10, -280 - 8 * surprise], [x + 9, -283 - 8 * surprise], -6, 4, ink);
  }
  ellipse(ctx, 48, -239, 11, 8, skin, 3);
  ellipse(ctx, 15, -219, 20 - 9 * surprise, 5 + smile * 6 + surprise * 9, ink, 0, -.15);
  if (surprise < .5) ellipse(ctx, 17, -222, 12, 3, cream);
}

function drawNarrator(ctx, x, ground, scale, pose) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(scale, scale);
  ellipse(ctx, 6, 8, 82, 12, '#416757');
  const cosine = Math.cos(pose.tilt);
  const sine = Math.sin(pose.tilt);
  function anchor(x, y) {
    const px = x * pose.scale.sx;
    const py = (y + 90) * pose.scale.sy;
    return [px * cosine - py * sine, -90 + pose.bob + px * sine + py * cosine];
  }
  for (const [index, [footX, footY]] of pose.feet.entries()) {
    const hipX = index ? 24 : -24;
    hose(ctx, anchor(hipX, -92), [footX, -14 + footY], index ? -16 : 16, 13, ink);
    ellipse(ctx, footX + 11, footY - 12, 30, 14, coat, 5, footY / 120);
    ellipse(ctx, footX + 22, footY - 16, 10, 3, '#e47666');
  }
  for (const [index, [handX, handY]] of pose.hands.entries()) {
    hose(ctx, anchor(index ? 37 : -37, -169), [handX, handY + pose.bob],
      index ? 34 : -30, 13, ink);
    glove(ctx, handX, handY + pose.bob, index ? -.42 : .24);
  }
  ctx.translate(0, -90 + pose.bob);
  ctx.rotate(pose.tilt);
  ctx.scale(pose.scale.sx, pose.scale.sy);
  ctx.translate(0, 90);
  ellipse(ctx, 0, -144, 56, 70, coat, 5);
  hose(ctx, [-38, -178], [40, -178], 13, 7, cream);
  shape(ctx, cream, () => {
    ctx.moveTo(-14, -153);
    ctx.lineTo(23, -134);
    ctx.lineTo(-14, -115);
  });
  face(ctx, pose.face);
  ctx.restore();
}

if (typeof module !== 'undefined') module.exports = { drawNarrator };
