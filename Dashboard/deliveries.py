"""Project metadata for the approved local deliverables."""

import stat


DELIVERIES = (
    ("012", "ARTE", "Manifesto do narrador", " Art", "tools/rig-batch-012/narrator-candidate/manifest.json"),
    ("012", "ÁUDIO", "Manifesto da voz", " Audio", "outputs/audio-batch-012-narration/manifest.json"),
    ("012", "ÁUDIO", "Voz PT-BR", " Audio", "outputs/audio-batch-012-narration/voice-pt-BR.wav"),
    ("012", "ÁUDIO", "Voz EN-US", " Audio", "outputs/audio-batch-012-narration/voice-en-US.wav"),
    ("013", "CENA", "Timeline PT-BR", "", "tools/scene-batch-013/pt-BR/timeline.json"),
    ("013", "CENA", "Handoff PT-BR", "", "tools/scene-batch-013/pt-BR/handoff.json"),
    ("013", "RENDER", "Prévia PT-BR", " Render", "tools/render-batch-013/preview-pt-BR.mp4"),
    ("013", "CENA", "Timeline mix-review-v2", "", "tools/scene-batch-013/pt-BR-mix-review-v2/timeline.json"),
    ("013", "CENA", "Handoff mix-review-v2", "", "tools/scene-batch-013/pt-BR-mix-review-v2/handoff.json"),
    ("013", "RENDER", "Prévia mix-review-v2", " Render", "tools/render-batch-013/preview-pt-BR-mix-review-v2.mp4"),
    ("013", "QA", "Relatório e checklists", None, "docs/development/reports/DASHBOARD-BATCH-013-REPORT.md"),
    ("014", "ÁUDIO", "Manifesto dos 12 takes", " Audio", "outputs/episode-batch-014-voices/manifest.json"),
    ("014", "ARTE", "Manifesto de arte histórica", " Art", "tools/outputs/art-batch-014/history-candidate/manifest.json"),
    *(
        ("014", task, f"{label} {locale}", sibling, path.format(locale=locale))
        for locale in ("pt-BR", "en-US")
        for task, label, sibling, path in (
            ("CENA", "Timeline", "", "tools/episode-batch-014/{locale}/timeline.json"),
            ("ÁUDIO", "Manifesto do áudio", " Audio", "outputs/episode-batch-014-audio/{locale}/manifest.json"),
            ("ÁUDIO", "Mix", " Audio", "outputs/episode-batch-014-audio/{locale}/mix.wav"),
            ("ÁUDIO", "Legendas SRT", " Audio", "outputs/episode-batch-014-audio/{locale}/captions.srt"),
            ("RENDER", "Episódio", " Render", "tools/render-batch-014/episode-{locale}.mp4"),
            ("RENDER", "Episódio com mix candidato", " Render", "tools/render-batch-014/mix/episode-{locale}.mp4"),
        )
    ),
    ("014", "QA", "Relatório e checklists", None, "docs/development/reports/DASHBOARD-BATCH-014-REPORT.md"),
    ("015", "ARTE", "Prancha de propostas", " Art", "tools/outputs/art-batch-015/scene-concepts.png"),
    ("015", "ARTE", "Manifesto de conceitos", " Art", "tools/outputs/art-batch-015/concept-manifest.json"),
    *(
        ("015", task, f"{label} {locale}", sibling, path.format(locale=locale))
        for locale in ("pt-BR", "en-US")
        for task, label, sibling, path in (
            ("CENA", "Timeline", "", "tools/episode-batch-015/{locale}/timeline.json"),
            ("CENA", "Handoff", "", "tools/episode-batch-015/{locale}/handoff.json"),
            ("CENA", "Legendas SRT", "", "tools/episode-batch-015/{locale}/captions.srt"),
            ("ÁUDIO", "Manifesto do mix opcional", " Audio", "outputs/episode-batch-015-audio/{locale}/manifest.json"),
            ("RENDER", "Master base 015", " Render", "tools/render-batch-015/episode-{locale}.mp4"),
            ("CENA", "Timeline mix-015-review", "", "tools/episode-batch-015/{locale}-mix015-review/timeline.json"),
            ("CENA", "Handoff mix-015-review", "", "tools/episode-batch-015/{locale}-mix015-review/handoff.json"),
            ("CENA", "Legendas SRT mix-015-review", "", "tools/episode-batch-015/{locale}-mix015-review/captions.srt"),
            ("RENDER", "Master candidato mix-015-review", " Render", "tools/render-batch-015/mix-015-review/episode-{locale}.mp4"),
            ("RENDER", "Sidecar técnico mix-015-review", " Render", "tools/render-batch-015/mix-015-review/episode-{locale}.qa.json"),
        )
    ),
    ("015", "QA", "Relatório e checklists", None, "docs/development/reports/DASHBOARD-BATCH-015-REPORT.md"),
    *(
        ("016", task, f"{label} {locale}", sibling, path.format(locale=locale))
        for locale in ("pt-BR", "en-US")
        for task, label, sibling, path in (
            ("CENA", "Plano de movimento", "", "tools/episode-batch-016/{locale}/motion-plan.json"),
            ("RENDER", "Master candidato com movimento", " Render", "tools/render-batch-016/episode-{locale}.mp4"),
        )
    ),
    ("016", "RENDER", "Prova de movimento", " Render", "tools/render-batch-016/motion-proof.mp4"),
    ("016", "RENDER", "Prova de movimento com legendas sustentadas", " Render",
     "tools/render-batch-016/proof-caption-hold/motion-proof.mp4"),
    ("016", "QA", "Gate visual e checklist de movimento", None, "docs/development/reports/DASHBOARD-BATCH-016-REPORT.md"),
)

LEGACY_RENDER_BLOCKER = (
    "Rasterizador Windows legado bloqueado por Code Integrity. "
    "A revisão usa os masters do adaptador static-ffmpeg."
)


def availability(path):
    try:
        if path.resolve(strict=True) != path:
            return "invalid"
        details = path.lstat()
        regular = stat.S_ISREG(details.st_mode) and details.st_nlink == 1
        return "available" if regular and details.st_size else "invalid"
    except FileNotFoundError:
        return "missing"
    except (OSError, RuntimeError):
        return "unknown"


def delivery_snapshot(config, dashboard_root):
    source = config.source_root
    enabled = getattr(config, "include_studio_deliveries", False) and source.name == "Video Craft"
    rows = []
    for cycle, task, label, sibling, relative in DELIVERIES:
        root = dashboard_root if sibling is None else source.with_name("Video Craft" + sibling)
        state = availability(root / relative) if sibling is None or enabled else "not configured"
        rows.append({"cycle": cycle, "task": task, "label": label, "state": state,
                     "path": f"{root.name}/{relative}"})
    return rows
