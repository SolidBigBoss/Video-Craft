STAGES = {
 "content-research": ("research.json", ()),
 "script-engine": ("script.json", ("content-research",)),
 "art-direction": ("style.json", ("script-engine",)),
 "character-design": ("characters.json", ("art-direction",)),
 "audio-engine": ("audio.json", ("script-engine",)),
 "storyboard-engine": ("storyboard.json", ("character-design", "audio-engine")),
 "rendering-engine": ("render.json", ("storyboard-engine",)),
 "quality-assurance": ("qa.json", ("rendering-engine",)),
 "publishing": ("publishing.json", ("quality-assurance",)),
}
