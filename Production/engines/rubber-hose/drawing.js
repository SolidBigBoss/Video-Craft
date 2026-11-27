function ellipse(ctx, x, y, rx, ry, fill, outline = 0, angle = 0, stroke = ink) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.lineWidth = outline;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function shape(ctx, fill, draw, line = 0, stroke = ink) {
  ctx.beginPath();
  draw();
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}


const ink = '#25212a';
