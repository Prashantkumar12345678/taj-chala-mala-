# HI02H02_L01_S01 · तेज़ चला मेले में (SwiftPAL FLN game)

Built on the same engine, chrome and pipeline as बिन्दु और चंद्र बिन्दु (HI03H11_L01_S01).

```
HI02H02_L01_S01/      the game - the only folder that is deployed (vercel.json outputDirectory)
  index.html          page + engine + lesson data (card JSON inlined)
  card.json           the same lesson data
  assets/Images       story scenes (scn_*), option crops (scn_q_*), stickers (obj_*), overlays (fx_*)  (WebP)
  assets/Audio        voiceovers + sound effects (.ogg)
  assets/UI           Swiftee, buttons, celebration
_tools/   _masters/                     dev-side only (not deployed)
```

Flow: landing (cover) → «चलिए, शुरू करें!» → R1–R13 read-along story (tap the mic, read, hear the narration)
→ «चलिए, साथ में करें!» → Q1–Q2 → «अब आपकी बारी!» → Q3–Q7 evidence questions → Q8 picture order → celebration.

- **Run:** `cd HI02H02_L01_S01 && python3 -m http.server 8767`, then open http://127.0.0.1:8767/ (add `?nav=1` for the screen navigator). Open it over http, not by double-clicking.
- **Rebuild everything:** `_tools/rebuild.sh`
- **Change content:** edit `_tools/build_skill_HI02H02_L01_S01.py` (story lines, questions, every VO line), then run `_tools/rebuild.sh`.
- **Story assets:** `_masters/tcmm_repo/` holds the source repo. `_tools/prepare_assets.py` makes the scenes, crops, stickers, studio narration windows and SFX from it.
- **Engine:** `_tools/engine/`. This lesson's own code is in `tcmm_modules.js` (STORY_READALONG, EVIDENCE_QA, PICTURE_ORDER) and `tcmm_styles.css`.
- **Recording VO:** put the studio WAV at `_masters/voiceovers/<vo_id>.wav` and run `_tools/rebuild.sh`. It replaces the placeholder (macOS Lekha) for that id. `VO_Manifest_HI02H02_L01_S01.xlsx` lists every line, with the ids still on placeholder in `_tools/_placeholder_vo.txt`.
