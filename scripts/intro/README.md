# CAMICK rendered opening

The website plays a pre-rendered H.264 ident instead of calculating the light
effects in the browser. Desktop and portrait versions are original Blender
scenes using the site's bundled Futura Heavy font and Alabama crimson.

The 4.2-second sequence is rendered at 60 frames per second with centered
motion blur. Camera motion and light expansion are sampled from continuous
curves, and optical bloom is baked into the frames. The first and final frames
are black. Playback contains no audio.

Requires Blender 5.2 and FFmpeg with libx264. From the repository root:

```sh
blender -b --factory-startup --python scripts/intro/render_intro.py -- --proof
blender -b --factory-startup --python scripts/intro/render_intro.py -- --format desktop
blender -b --factory-startup --python scripts/intro/render_intro.py -- --format mobile
python3 scripts/intro/encode_intro.py
```

The renderer uses a new factory scene and does not open the user's live Blender
project. Generated PNG sequences remain outside the repository in the workspace's
`work/intro-render/` directory. Editable `.blend` files with the font packed inside
and copies of the finished videos are written to the workspace's `outputs/`
directory. The encoder writes the two deployable clips to `public/assets/intro/`.

The desktop composition is 1920×1080. The phone composition is 1080×1920, with a
centered wordmark occupying about 70% of the frame width so normal phone aspect
ratios can crop the edges without clipping the name.
