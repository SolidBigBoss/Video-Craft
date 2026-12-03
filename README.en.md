# Video Craft

[Português (Brasil)](README.md) · **English**

Video Craft is a modular, local audiovisual production studio. It organizes research, scripting, art, audio, rendering, and quality assurance into stages with versioned inputs and verifiable deliverables. The goal is to reuse these stages across channels, formats, visual styles, and languages.

## Current status

The studio is in development. The pipeline can export and verify episode candidates from a timeline and local media. The repository includes a local dashboard, a reusable rubber-hose character template, and a short prototype that compares the same cut with and without audience reactions. Layered background generation and the full authoring workflow are still in development. The Emu War episode serves as experimental material.

| Area | Where to look |
| --- | --- |
| Orchestration, scene timelines, and contracts | [Production](Production/README.md) |
| Research and other specialists | [Skills](Production/skills/) |
| Characters and variants | [Character template](Production/characters/character_factory/README.md) |
| Rendering and verification | [Episode pipeline](docs/development/reports/DEVELOPMENT-BATCH-017-REPORT.md) |
| Educational channel prototype | [Alarm-clock proof](Production/proofs/despertador/) |
| Planning and work in progress | [Roadmap](docs/development/roadmap.json) · [Development log](DEVELOPMENT.md) |

## Getting started

The orchestrator and Agent Deck use Python 3.12. Art and rendering modules use Node.js. Media workflows use local tools such as FFmpeg and FFprobe, and some stages use Sharp or Piper. See each prototype for its dependencies. Installed tools, credentials, voice models, generated media, and local episodes stay outside the repository.

From the repository root, in PowerShell:

```powershell
py -3.12 -B -m Dashboard --source-root "$PWD"
node --test Production/characters/character_factory/factory.test.mjs
node --test Production/proofs/despertador/v3/contact.test.mjs
```

Open the dashboard at <http://127.0.0.1:8765/>. To reproduce a render, see the [episode pipeline commands](docs/development/reports/DEVELOPMENT-BATCH-017-REPORT.md). Exported candidates go through editorial and technical review before publication.
