"""Generate Chess Game Review's original matte Staunton-inspired vectors.
Each piece is drawn in a 100x100 coordinate system; not traced from artwork.
All silhouettes use conventional chess symbology, custom proportions and detail.
"""
from pathlib import Path
out=Path('app/assets/staunton');out.mkdir(exist_ok=True)
# (body path, secondary panels, linework); base separately rendered.
pieces={
'P':('M50 9 C61 9 69 17 69 28 C69 38 62 45 58 47 C61 53 69 54 68 60 L62 64 C63 71 72 77 78 82 L22 82 C28 77 37 71 38 64 L32 60 C31 54 39 53 42 47 C36 43 31 36 31 28 C31 17 39 9 50 9Z',
 '<path d="M56 12 Q69 19 67 31 Q66 40 56 46 L62 53 L67 58 L60 63 Q62 73 73 80 H58 Q50 71 52 62 L56 57 Q48 51 49 46 Q61 37 56 12Z" fill="{shade}" stroke="none"/>',
 '<path d="M42 47 Q50 50 58 47 M38 64 H62" fill="none" stroke="{edge}" stroke-width="2.2"/>'),
'R':('M18 10 H34 V22 H42 V10 H58 V22 H66 V10 H82 L80 30 Q80 37 70 40 L66 42 Q67 60 76 80 H24 Q33 60 34 42 L30 40 Q20 37 20 30Z',
 '<path d="M66 41 L75 80 H55 Q59 58 56 43 Q63 40 66 41Z" fill="{shade}" stroke="none"/><path d="M72 12 H80 L78 31 Q77 36 68 38 H61 Q68 31 68 24 H72Z" fill="{shade}" stroke="none"/>',
 '<path d="M29 40 Q50 44 71 40 M34 46 H66" fill="none" stroke="{edge}" stroke-width="2.2"/>'),
'N':('M27 81 Q27 67 39 57 L51 46 Q45 43 40 46 L32 54 Q26 57 21 51 L15 44 Q13 39 17 34 L32 16 Q37 10 46 12 L49 4 Q57 7 62 17 Q79 28 81 49 Q84 66 76 81Z',
 '<path d="M62 19 Q79 35 78 53 Q79 70 72 80 H55 Q65 62 62 49 Q59 34 52 28 L47 15 Q55 15 62 19Z" fill="{shade}" stroke="none"/><path d="M18 39 Q25 35 29 38 Q31 41 27 44 L20 47Z" fill="{shade}" stroke="none"/>',
 '<path d="M45 25 Q40 22 36 27 L33 31 Q38 34 43 30Z" fill="{edge}" stroke="none"/><path d="M28 52 Q31 44 38 42 Q43 37 43 34 M61 20 Q73 30 74 47" fill="none" stroke="{edge}" stroke-width="2.2" stroke-linecap="round"/>'),
'B':('M50 5 C55 5 59 9 59 14 C59 19 56 22 54 24 Q74 40 76 55 Q76 69 64 79 H36 Q24 70 24 55 Q25 39 46 24 C43 22 41 19 41 14 C41 9 45 5 50 5Z',
 '<path d="M58 25 Q76 42 73 57 Q71 70 62 78 H49 Q62 65 62 53 Q63 43 58 25Z" fill="{shade}" stroke="none"/>',
 '<path d="M50 25 Q41 42 42 56 L51 56 Q52 43 59 32" fill="none" stroke="{edge}" stroke-width="3.1" stroke-linejoin="round"/><path d="M33 76 Q50 70 67 76" fill="none" stroke="{edge}" stroke-width="2.1"/>'),
'Q':('M13 30 Q8 21 14 17 Q22 11 26 19 Q28 23 25 28 L37 46 L42 22 Q35 17 38 10 Q40 4 47 5 Q54 6 55 12 Q56 18 51 22 L57 45 L69 25 Q64 19 68 13 Q73 7 79 11 Q86 16 81 23 L71 49 L86 31 Q82 25 86 21 Q93 15 97 23 Q99 29 92 34 L76 77 H24 L8 35 Q5 29 9 25Z',
 '<path d="M91 34 L76 77 H58 L70 49 L82 19 Q86 19 81 25 L71 49 L86 31Z" fill="{shade}" stroke="none"/><path d="M50 24 L57 45 L49 63 L43 44Z" fill="{shade}" stroke="none"/>',
 '<path d="M24 70 Q50 65 76 70 M23 77 H77" fill="none" stroke="{edge}" stroke-width="2.4"/>'),
'K':('M44 4 H56 V15 H67 V26 H56 V34 Q68 24 80 32 Q92 41 85 56 L68 79 H32 L15 56 Q8 41 20 32 Q32 24 44 34 V26 H33 V15 H44Z',
 '<path d="M65 35 Q77 29 83 39 Q87 48 78 62 L67 78 H56 L65 60 Q75 43 65 35Z" fill="{shade}" stroke="none"/><path d="M50 6 H54 V17 H65 V24 H54 V35 L50 40Z" fill="{shade}" stroke="none"/>',
 '<path d="M50 34 V65 M25 43 Q30 37 39 44 M75 43 Q70 37 61 44 M30 75 Q50 70 70 75" stroke="{edge}" fill="none" stroke-width="2.8" stroke-linecap="round"/>'),
}
for side in ('w','b'):
    main,shade,edge,highlight = ('#faf9f2','#d3d5ca','#444944','#ffffff') if side=='w' else ('#555656','#3c3d3f','#27292a','#707273')
    for symbol,(body,shading,details) in pieces.items():
        svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img">
<title>{'White' if side=='w' else 'Black'} {symbol} — Chess Game Review matte set</title>
<g stroke="{edge}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.2">
<path fill="{main}" d="{body}"/>
{shading.format(shade=shade,edge=edge)}
{details.format(shade=shade,edge=edge)}
<path d="M27 78 Q23 78 20 82 L17 90 V94 H83 V90 L80 82 Q77 78 73 78Z" fill="{main}"/>
<path d="M21 88 H79 L82 94 H18Z" fill="{shade}" stroke="none"/>
<path d="M25 81 H75" stroke="{highlight}" stroke-width="1.7" fill="none" opacity=".8"/>
<path d="M17 94 H83" fill="none" stroke="{edge}" stroke-width="2.8"/>
</g></svg>'''
        (out/(side+symbol+'.svg')).write_text(svg,encoding='utf-8')
(out/'README.txt').write_text('Chess Game Review Matte Staunton set: original vector artwork generated specifically for this app. No Chess.com assets or tracing.\n')
