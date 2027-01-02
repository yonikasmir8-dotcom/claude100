"""Recompress the textures inside finished .glb files: python3 shrink.py ../assets/ruins.glb ... (needs Pillow).
Normal and roughness maps go to half size; the colour map keeps its size. Running it twice does nothing more."""
import io, json, struct, sys
from PIL import Image
for path in sys.argv[1:]:
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]; was = len(d)
    if j['asset'].get('extras', {}).get('shrunk'): print(path, 'already done'); continue
    new = {}
    for im in j.get('images', []):
        v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); p = Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB'); colour = im['name'].endswith('_c')
        if not colour and p.width > 512: p = p.resize((p.width // 2, p.height // 2), Image.LANCZOS)
        q = io.BytesIO(); p.save(q, 'WEBP', quality=80 if colour else 86, method=6); new[im['bufferView']] = q.getvalue(); im['mimeType'] = 'image/webp'
    out = bytearray()
    for i, v in enumerate(j['bufferViews']):
        o = v.get('byteOffset', 0); c = new.get(i, b[o:o + v['byteLength']]); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(c); out += c
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); j['asset']['extras'] = {'shrunk': 1}; s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(out)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(out), b'BIN\0') + out); print(f'{path} {was / 1e6:.2f} -> {(28 + len(s) + len(out)) / 1e6:.2f} MB')
