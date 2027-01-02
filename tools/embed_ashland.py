# تبدیل ashland.glb (three r170 + EXT_mesh_gpu_instancing) به نسخه‌ی سازگار با three r128
# و بسته‌بندی آن به‌صورت base64 تا بازی با file:// (دوبارکلیک) کار کند.
# استفاده: python3 tools/embed_ashland.py
import base64, json, os, struct

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = os.path.join(root, 'ashland', 'ashland.glb')
out_glb = os.path.join(root, 'ashland', 'ashland-r128.glb')
out_js = os.path.join(root, 'js', 'ashland-data.js')

buf = open(src, 'rb').read()
assert buf[:4] == b'glTF', 'not a GLB'
off, js, bin_chunk = 12, None, b''
while off < len(buf):
    n, t = struct.unpack_from('<II', buf, off)
    data = buf[off + 8:off + 8 + n]
    if t == 0x4E4F534A:
        js = json.loads(data.decode('utf8'))
    elif t == 0x004E4942:
        bin_chunk = data
    off += 8 + n

def accessor_bytes(ai):
    a = js['accessors'][ai]
    bv = js['bufferViews'][a['bufferView']]
    ncomp = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride', ncomp * 4)
    out = bytearray()
    for i in range(a['count']):
        p = start + i * stride
        out += bin_chunk[p:p + ncomp * 4]
    return base64.b64encode(bytes(out)).decode('ascii')

# KHR_materials_emissive_strength → extras
for m in js.get('materials', []):
    ext = m.pop('extensions', None)
    if ext and 'KHR_materials_emissive_strength' in ext:
        m.setdefault('extras', {})['emissiveStrength'] = ext['KHR_materials_emissive_strength'].get('emissiveStrength', 1)
        ext.pop('KHR_materials_emissive_strength')
        if not ext:
            continue
        m['extensions'] = ext
    elif ext:
        m['extensions'] = ext

# EXT_mesh_gpu_instancing → extras.inst (داده‌ها به‌صورت Float32 base64)
inst_count = 0
for node in js.get('nodes', []):
    ext = node.pop('extensions', None)
    if not ext:
        continue
    g = ext.pop('EXT_mesh_gpu_instancing', None)
    if g:
        a = g['attributes']
        node.setdefault('extras', {})['inst'] = {
            't': accessor_bytes(a['TRANSLATION']),
            'q': accessor_bytes(a['ROTATION']),
            's': accessor_bytes(a['SCALE']),
            'c': js['accessors'][a['TRANSLATION']]['count'],
        }
        inst_count += 1
    if ext:
        node['extensions'] = ext

js.pop('extensionsUsed', None)
js.pop('extensionsRequired', None)

jbytes = json.dumps(js, separators=(',', ':'), ensure_ascii=False).encode('utf8')
jbytes += b' ' * ((4 - len(jbytes) % 4) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jbytes) + 8 + len(bin_chunk))
glb += struct.pack('<II', len(jbytes), 0x4E4F534A) + jbytes
glb += struct.pack('<II', len(bin_chunk), 0x004E4942) + bin_chunk
open(out_glb, 'wb').write(glb)
open(out_js, 'w').write('/* سرزمین خاکستر (مپ ۲) به‌صورت base64 برای file://؛ بازسازی: python3 tools/embed_ashland.py */\n'
                        + 'const ASHLAND_DATA="' + base64.b64encode(glb).decode('ascii') + '";\n')
print('ok', inst_count, 'instanced nodes,', round(len(glb) / 1048576, 2), 'MB')
