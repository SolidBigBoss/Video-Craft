STAGES = {
    "content-research": ("research.json", ()),
    "script-engine": ("script.json", ("content-research",)),
    "art-direction": ("style.json", ("script-engine",)),
    "character-design": ("characters.json", ("script-engine", "art-direction")),
    "audio-engine": ("audio.json", ("script-engine",)),
    "storyboard-engine": ("storyboard.json", ("script-engine", "art-direction", "character-design", "audio-engine")),
    "rendering-engine": ("render.json", ("art-direction", "character-design", "audio-engine", "storyboard-engine")),
    "quality-assurance": ("qa.json", ("content-research", "script-engine", "audio-engine", "storyboard-engine", "rendering-engine")),
    "publishing": ("publishing.json", ("content-research", "script-engine", "rendering-engine", "quality-assurance")),
}

ACTIONABLE = {"available", "stale", "needs-repair", "blocked", "draft", "invalid"}
