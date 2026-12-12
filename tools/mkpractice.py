# Builds practice/ from index.html + backend/Code.gs. Run after every app change: python3 tools/mkpractice.py
import re, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
h = open(R + '/index.html').read()
gs = open(R + '/backend/Code.gs').read()
sim = open(R + '/tools/sim_head.js').read().replace('/*CODE_GS*/', gs)
h2, n = re.subn(r"var API_URL = '[^']*';", "var API_URL = 'https://practice.f2c/api';", h, 1); assert n == 1
h2 = h2.replace('<head>', '<head>\n<base href="../">', 1)
h2 = h2.replace('<script>', '<script src="practice/sim.js"></script>\n<script>', 1)
h2 = re.sub(r'<title>([^<]*)</title>', r'<title>PRACTICE · \1</title>', h2, 1)
os.makedirs(R + '/practice', exist_ok=True)
open(R + '/practice/index.html', 'w').write(h2)
open(R + '/practice/sim.js', 'w').write(sim)
print('practice built', len(h2), len(sim))
