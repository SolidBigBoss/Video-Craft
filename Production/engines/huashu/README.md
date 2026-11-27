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
