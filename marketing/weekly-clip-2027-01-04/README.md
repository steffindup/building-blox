# Weekly clips for 14 Dec (Snowman and his hat) and 21 Dec (Christmas tree and its star): drafts for Steff's approval

Same recipe as `../weekly-clip-2026-11-30/` (about 10 s, the launch music, upright and wide): the Weekly built brick by
brick, the special piece last with sparkles, then an end card with that week's Bloppit picture (`../weekly-art/`).
The 21 Dec clip lives in `../weekly-clip-2026-12-21/`.

- Captions: "Save the hat / for last." and "Save the star / for last."; end cards "Top hat on. Let it snow!" and
  "Star on top. Merry Christmas!" (two lines on the wide card so it fits).
- `how-it-was-made/cap.mjs <week> <dir> [count]` captures the build in the phone-sized test browser (`?weekly=<week>`,
  whole-build view); `count` first to learn the brick total (Snowman 39, tree 36). Then
  `CFG=snowman.json python3 compose2.py upright out.mp4`. The composer now matches the zoom between the last two
  pictures (the camera moves in once the last piece is placed) and `align.py` ignores yellow only on the floor, so the
  star isn't cropped. Needs `/home/claude/pwf/` with `Lilita.ttf`, `Nunito800.ttf` (from `mobile/www/vendor/fonts`)
  and `music.wav` (the launch video's track).
