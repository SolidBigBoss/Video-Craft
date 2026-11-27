"""Versioned speech-lines overlay for Wheatbelt (Huashu 004).

Derives screen-space mouth coordinates from the approved opening composition.
Only the 18 cue frames contain a new effect. The input remains unchanged.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw

FPS = 30
START, PEAK, END = 15, 23, 33
WIDTH, HEIGHT = 1080, 1920

def smooth(x):
    x = min(1, max(0, x))
    return x*x*(3-2*x)

def mouth(frame):
    t = frame / FPS
    alert = min(1, .22 + t * .77)
    call = (smooth((frame-START+1)/(PEAK-START+1)) if frame < PEAK
            else smooth((END-frame)/(END-PEAK)))
    push = 2.1 + 1.1*(1-max(0,1-t/.55)**2)
    hx = 109 + 21*(1-alert) + 2*call
    hy = -237 - 76*alert - 5*call
    # Center of the articulated opening, slightly forward of upper beak tip.
    x = WIDTH/2 + push*(489+1.58*(hx+47)-670)
    y = 870 + push*(1450+1.58*(hy+7+6*call)-974-24*alert)
    return x,y,call,push*1.58

def burst(frame):
    im = Image.new("RGBA",(WIDTH,HEIGHT))
    if not START <= frame < END:
        return im
    x,y,amp,scale = mouth(frame)
    # Three original tapered comic strokes, radial to the beak with a gap.
    draw = ImageDraw.Draw(im)
    for i,(deg,length) in enumerate(((-32,15),(0,19),(32,13))):
        theta=math.radians(deg)
        dx,dy=math.cos(theta),math.sin(theta)
        px,py=-dy,dx
        gap=(6+2*amp)*scale
        reach=length*scale*(.55+.45*amp)
        base=(1.05+1.3*amp)*scale
        a=(x+gap*dx,y+gap*dy)
        b=(a[0]+reach*dx,a[1]+reach*dy)
        alpha=round(245*amp)
        pts=[a,(b[0]+base*px,b[1]+base*py),(b[0]-base*px,b[1]-base*py)]
        draw.polygon(pts,fill=(255,238,190,alpha))
    return im

def run(args):
    return subprocess.check_output([str(v) for v in args],stderr=subprocess.STDOUT)

def sha(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        while b:=f.read(1024*1024): h.update(b)
    return h.hexdigest()

def probe(ffprobe, path):
    return json.loads(run([ffprobe,"-v","error","-count_frames","-show_streams","-show_format","-of","json",path]))

def main():
    p=argparse.ArgumentParser()
    p.add_argument("input",type=Path)
    p.add_argument("output",type=Path)
    p.add_argument("--ffmpeg",type=Path,required=True)
    p.add_argument("--ffprobe",type=Path,required=True)
    a=p.parse_args()
    a.input=a.input.resolve(strict=True)
    a.output=a.output.resolve()
    if a.output.exists(): raise FileExistsError(a.output)
    before=sha(a.input)
    source=probe(a.ffprobe,a.input)
    stream,=source["streams"]
    frames=int(stream["nb_read_frames"])
    assert stream["codec_type"]=="video" and stream["width"]==WIDTH and stream["height"]==HEIGHT
    assert stream["avg_frame_rate"]=="30/1" and frames in (180,1260)
    assert a.output.parent.is_dir()
    with TemporaryDirectory(prefix="speech-lines-",dir=a.output.parent) as tmp:
        temp=Path(tmp)
        for frame in range(START,END):
            burst(frame).save(temp/f"{frame-START:03}.png")
        run([a.ffmpeg,"-nostdin","-v","error","-n","-i",a.input,
             "-framerate","30","-start_number","0","-i",temp/"%03d.png",
             "-filter_complex","[1:v]setpts=PTS+0.5/TB[fx];[0:v][fx]overlay=eof_action=pass:repeatlast=0:enable='between(n,15,32)'[v]",
             "-map","[v]","-an","-c:v","libx264","-preset","fast","-crf","18","-pix_fmt","yuv420p","-movflags","+faststart",a.output])
    result=probe(a.ffprobe,a.output)
    video,=result["streams"]
    assert int(video["nb_read_frames"])==frames and video["avg_frame_rate"]=="30/1"
    assert abs(float(video["duration"])-frames/FPS)<.001
    run([a.ffmpeg,"-nostdin","-v","error","-xerror","-i",a.output,"-f","null","-"])
    assert sha(a.input)==before
    evidence={"status":"draft","qa":"pending","source_sha256":before,"video_sha256":sha(a.output),
              "frames":frames,"fps":FPS,"cue":{"id":"emu-call-01","onset_frame":START,"peak_frame":PEAK,"end_frame_exclusive":END},
              "effect":"three original tapered lines with screen-space mouth anchor"}
    a.output.with_suffix(".speech-lines.json").write_text(json.dumps(evidence,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(evidence))

if __name__=="__main__":
    main()
