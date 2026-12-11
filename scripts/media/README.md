# Media sources

* `hero/hero.html`: the README hero. Screenshot at 1280x640, device scale 2.
* `overview/index.html`: the 69-second overview as one deterministic HTML timeline (`render(t)`).
  `node overview/render.js` steps it frame by frame with Playwright and pipes the frames to ffmpeg.
  Scene lengths live in the `D` array at the top of the script; they are retimed to the voiceover.
* Background renders: Gemini 3 Pro Image (Nano Banana Pro), prompts kept free of text and logos.
  Console frames: the live Trust Gate console, presets 1, 5 and 6.
