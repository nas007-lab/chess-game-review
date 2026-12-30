"""Recolor licensed Staunty vectors for the independent Chess Game Review board.
Origin: sadsnake1, Lichess public/piece/staunty; CC BY-NC-SA 4.0.
Geometry is unchanged; palette, main outline thickness and shading opacity are adjusted.
"""
from pathlib import Path
folder=Path('app/assets/flat-pieces')
for p in (folder/'original').glob('*.svg'):
    s=p.read_text()
    s=s.replace('#5f5955','#444644').replace('#1e1e1e','#181a18').replace('#f0f0f0','#fffefa').replace('#3c3c3c','#333533').replace('stroke-width="1.2"','stroke-width="1.65"')
    if p.name.startswith('b'):
        s=s.replace('opacity=".25"','opacity=".14"').replace('opacity=".18"','opacity=".14"')
    else:
        s=s.replace('opacity=".15"','opacity=".10"')
    s=s.replace('<svg ', '<!-- Staunty by sadsnake1, CC BY-NC-SA 4.0. Palette and outlines adjusted for Chess Game Review. -->\n<svg ',1)
    (folder/p.name).write_text(s)
