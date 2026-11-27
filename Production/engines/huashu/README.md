# Huashu
Native runtime: ../../../Huashu-Motion/huashu-motion-main/cli/om.js.

From the repository root, render the internal, six-second Wheatbelt study to a new local directory:

```powershell
& .\tools\b6-venv\Scripts\python.exe Production/engines/huashu_sample.py --sample 'Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/huashu-sample-next'
```

The adapter stages the original composition and local runtime, runs native `om check`
and `om render`, then checks the output with FFprobe and records the hash and exact argv.
The command creates no production manifest. The sample contains no audio track.

The sample can also be submitted as a draft through the standard runner after the
rendering dependencies are ready. From `Production`, run:

```powershell
& '..\tools\b6-venv\Scripts\python.exe' -m orchestrator.agent_runner canal-historia guerra-dos-emus --stage rendering-engine --config templates/huashu-sample-provider.json --timeout 600
```

The provider binds to this episode and this composition. Its result remains a draft
and cannot unlock QA or publishing. Native render logs and probe results persist
in standalone mode. Worker mode installs the hashed MP4 through the runner.

## Pilot 004

Use the installed Node and a new output directory. Run `opening` first and
inspect the opening sheet and native QA before running `finish` on the same
directory. Both commands use the installed Huashu CLI and FFmpeg.

```powershell
$node = './tools/node-v26.13.1-win-x64/node.exe'
$out = 'Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-004/visual'
& $node Production/engines/huashu/render-pilot-004.mjs opening $out
& $node Production/engines/huashu/render-pilot-004.mjs finish $out
& $node --test Production/engines/huashu/test-pilot-004.mjs
```

`emu-pilot-004-cues.json` supplies the frame grid for all six scenes and the
separate audio handoff. `finish` joins the verified scenes and checks the
master's presentation timestamps, exact frame count, video-only stream and
complete decode. The package is a draft with editorial QA pending.
