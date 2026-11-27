"""Mux verified editorial drafts without overwriting original assets."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess

def sha(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        while b:=f.read(1024*1024): h.update(b)
    return h.hexdigest()

def run(args):
    return subprocess.check_output([str(x) for x in args],stderr=subprocess.STDOUT)

def probe(ffprobe,path):
    return json.loads(run([ffprobe,"-v","error","-count_frames","-show_streams","-show_format","-of","json",path]))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--video",type=Path,required=True)
    p.add_argument("--audio-package",type=Path,required=True)
    p.add_argument("--locale",choices=("pt-BR","en-US"),required=True)
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--ffmpeg",type=Path,required=True)
    p.add_argument("--ffprobe",type=Path,required=True)
    a=p.parse_args()
    pack=a.audio_package.resolve(strict=True)
    video=a.video.resolve(strict=True)
    output=a.output.resolve()
    assert not output.exists()
    assert output.suffix==".mp4" and output.parent.is_dir()
    manifest=pack/"manifest.json"
    m=json.loads(manifest.read_text(encoding="utf-8"))
    handoff=json.loads((pack/"handoff.json").read_text(encoding="utf-8"))
    assert m["status"]=="draft" and m["locales"][a.locale]["status"]=="draft"
    assert sha(manifest)==handoff["manifest_sha256"]
    # Require the visual effect evidence and validate its hash.
    ve=json.loads(video.with_suffix(".speech-lines.json").read_text(encoding="utf-8"))
    assert ve["video_sha256"]==sha(video)
    v,=probe(a.ffprobe,video)["streams"]
    frames=int(v["nb_read_frames"])
    assert frames in (180,1260) and v["avg_frame_rate"]=="30/1"
    assert v["width"]==1080 and v["height"]==1920
    seconds=frames/30
    name=f"{a.locale}/"+("mix-opening.wav" if frames==180 else "mix.wav")
    audio=pack/name
    assert sha(audio)==handoff["assets"][name]
    track,=probe(a.ffprobe,audio)["streams"]
    assert track["codec_type"]=="audio" and abs(float(track["duration"])-seconds)<.001
    run([a.ffmpeg,"-nostdin","-v","error","-n","-i",video,"-i",audio,
         "-map","0:v:0","-map","1:a:0","-c:v","copy","-c:a","aac","-b:a","192k",
         "-movflags","+faststart",output])
    streams=probe(a.ffprobe,output)["streams"]
    vs,= [s for s in streams if s["codec_type"]=="video"]
    au,= [s for s in streams if s["codec_type"]=="audio"]
    assert int(vs["nb_read_frames"])==frames and abs(float(au["duration"])-seconds)<.05
    run([a.ffmpeg,"-nostdin","-v","error","-xerror","-i",output,"-f","null","-"])
    caps=[]
    if frames==1260:
        for suffix in ("srt","vtt"):
            name=f"{a.locale}/captions.{suffix}"
            assert sha(pack/name)==handoff["assets"][name]
            dest=output.with_suffix("."+suffix)
            with dest.open("xb") as f, (pack/name).open("rb") as src:
                shutil.copyfileobj(src,f)
            caps.append({"file":dest.name,"sha256":sha(dest)})
    evidence={"status":"draft","qa":"pending","frames":frames,"seconds":seconds,
      "locale":a.locale,"voice":m["locales"][a.locale]["voice"],"speech_activity":m["locales"][a.locale]["coverage"],
      "video_input_sha256":sha(video),"audio_input_sha256":sha(audio),"output_sha256":sha(output),
      "captions":caps,"cue":ve["cue"]}
    with output.with_suffix(".json").open("x",encoding="utf-8") as f:
        json.dump(evidence,f,ensure_ascii=False,indent=2)
    print(json.dumps({"output":str(output),"frames":frames,"locale":a.locale,"qa":"pending"}))

if __name__=="__main__":
    main()
