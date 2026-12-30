#!/usr/bin/env python3
from pathlib import Path
import json,re
root=Path('app/assets')
data={}
for theme, folder in [('staunty','flat-pieces'),('cardinal','cardinal'),('classic','pieces')]:
    entries={}
    for c in 'wb':
        for p in 'KQRBNP':
            s=(root/folder/(c+p+'.svg')).read_text()
            s=s[s.index('<svg'):s.rindex('</svg>')+6]
            # Inline paths render at the native display pixel ratio rather than a cached image size.
            # Remove the Cardinal drop-shadow, leaving the original outlines, gradients and shapes.
            if theme=='cardinal':
                s=re.sub(r'<filter\b[^>]*>.*?</filter>','',s,flags=re.S)
                s=re.sub(r'\sfilter="[^"]*"','',s)
            # Unique local fragment references are allocated for every inserted SVG.
            for id in set(re.findall(r'\bid="([^"]+)"',s)):
                s=s.replace('id="'+id+'"','id="__PID__'+id+'"').replace('url(#'+id+')','url(#__PID__'+id+')').replace('href="#'+id+'"','href="#__PID__'+id+'"')
            s=re.sub(r'^<svg\b','<svg class="piece" aria-hidden="true" focusable="false"',s,count=1)
            entries[c+p]=s
    data[theme]=entries
(root/'piece-vectors.js').write_text('// Generated from licensed local vector artwork; see asset attribution files.\nwindow.PIECE_VECTORS='+json.dumps(data,separators=(',',':'))+';\n')
