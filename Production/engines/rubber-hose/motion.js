const TAU = Math.PI * 2;

function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function pulse(t, start, peak, end) {
  return t < peak ? ease((t - start) / (peak - start)) : ease((end - t) / (end - peak));
}

function hose(ctx, start, end, bend, width, ink) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const normal = Math.hypot(dx, dy) || 1;
  const x = -dy * bend / normal;
  const y = dx * bend / normal;
  ctx.beginPath();
  ctx.moveTo(...start);
  ctx.bezierCurveTo(start[0] + dx / 3 + x, start[1] + dy / 3 + y,
    end[0] - dx / 3 + x, end[1] - dy / 3 + y, ...end);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  ctx.stroke();
}

function squashStretch(amount) {
  const sy = 1 + Math.max(-.16, Math.min(.16, amount));
  return { sx: 1 / sy, sy };
}

function stride(cycle) {
  const phase = ((cycle % 1) + 1) % 1;
  const progress = phase < .5 ? 1 - 4 * phase : 2 * ease(2 * phase - 1) - 1;
  return { x: 27 * progress, y: phase < .5 ? 0 : -28 * Math.sin(TAU * (phase - .5)) };
}

function motion(scene, frame) {
  const time = frame / 30;
  const cue = name => scene.cues.find(item => item.action === name);
  const walk = cue('walk');
  const reaction = cue('reaction');
  const gesture = cue('gesture');
  const pause = cue('pause');
  const within = (item, delay = 0) => item ?
    pulse(frame - delay, item.start_frame, item.peak_frame, item.end_frame) : 0;
  const elapsed = walk ? Math.max(0, Math.min(frame - walk.start_frame, walk.end_frame - walk.start_frame)) : 0;
  const cycling = elapsed / 30;
  const walking = walk && frame >= walk.start_frame ? ease((walk.end_frame - frame) / 9) : 0;
  const anticipation = reaction ? pulse(frame, reaction.start_frame,
    (reaction.start_frame + reaction.peak_frame) / 2, reaction.peak_frame) : 0;
  const recoil = within(reaction);
  const reach = within(gesture);
  const trail = within(gesture, 4);
  const breathe = Math.sin(time * TAU / 1.65);
  const restingBlink = pause ? pulse(frame, Math.max(pause.start_frame, pause.peak_frame - 3),
    pause.peak_frame, Math.min(pause.end_frame, pause.peak_frame + 3)) : 0;
  const blink = Math.max(restingBlink, pulse(time, 1.13, 1.2, 1.27));
  const wave = Math.sin(time * TAU * 3) * trail;
  const left = stride(cycling + .12);
  const right = stride(cycling + .62);
  return {
    travel: elapsed * 3.6,
    bob: -8 * walking * Math.abs(Math.sin(cycling * TAU)) + 2.5 * breathe + 10 * anticipation - 18 * recoil,
    tilt: .07 * walking - .19 * recoil + .1 * reach,
    scale: squashStretch(.025 * breathe - .16 * anticipation + .14 * recoil),
    feet: [[-25 + left.x * walking, left.y * walking], [25 + right.x * walking, right.y * walking]],
    hands: [[-73 - 34 * recoil - walking * right.x, -101 - 40 * recoil],
      [76 + 42 * trail + 9 * wave - walking * left.x, -110 - 175 * reach - 18 * wave]],
    face: { surprise: recoil, smile: .45 + .5 * trail, blink: Math.min(.96, blink), glance: .65 * recoil + .32 * trail },
  };
}

if (typeof module !== 'undefined') module.exports = { ease, pulse, hose, squashStretch, stride, motion };
