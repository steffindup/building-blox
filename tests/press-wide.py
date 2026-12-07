# Makes the 1280x720 press screenshots from the wide raw shots of tests/store-screens.mjs (SHOTS=wide):
# scales each 2560x1440 capture down, writes public/press/images/wide-*.png and a 640-wide thumb for the press page.
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'mobile/store/screenshots/raw')
OUT = os.path.join(ROOT, 'public/press/images')
for n, (src, name) in enumerate([('island', 'bloppitopia'), ('arrival', 'arrival'), ('build', 'build'), ('finish', 'finish'),
                                  ('weekly', 'weekly'), ('blitz', 'blitz'), ('menu', 'home')], 1):
    im = Image.open(os.path.join(RAW, f'wide-{src}.png')).convert('RGB').resize((1280, 720), Image.LANCZOS)
    f = f'wide-{n}-{name}'
    im.save(os.path.join(OUT, f + '.png'), optimize=True)
    im.resize((640, 360), Image.LANCZOS).save(os.path.join(OUT, 'thumbs', f + '.jpg'), quality=85)
    print(f)
