#!/usr/bin/env python3
"""Build Basis Universal variants from existing GLBs. Requires gltf-transform 4.2.1 and toktx 4.4.0."""
import json, struct, pathlib, tempfile, subprocess
ROOT=pathlib.Path(__file__).resolve().parents[2]
WORLD=ROOT/'v2.1.6/assets/world'
ORIGINAL=ROOT/'v2.1/assets/world'
NORMALS={'house','rock','bridge','portal','barrel','stall'}
MAGIC=b'\xabKTX 20\xbb\r\n\x1a\n'
def read_glb(p):
    data=p.read_bytes()
    magic,version,total,length,typ=struct.unpack_from('<5I',data)
    assert magic==0x46546c67 and version==2 and total==len(data) and typ==0x4e4f534a,p
    doc=json.loads(data[20:20+length])
    size,typ=struct.unpack_from('<2I',data,20+length)
    assert typ==0x004e4942 and 28+length+size==len(data),p
    return doc,data[28+length:]
def triangles(doc):
    return sum(doc['accessors'][p['indices']]['count']//3 if 'indices' in p else doc['accessors'][p['attributes']['POSITION']]['count']//3 for m in doc['meshes'] for p in m['primitives'])
def source_with_normal(src,out):
    d,b=read_glb(src)
    # Strip the metallic/roughness slot; retain normal UV and sampler info.
    for m in d['materials']:
        p=m['pbrMetallicRoughness'];p.pop('metallicRoughnessTexture',None);p['metallicFactor']=0;p['roughnessFactor']=.85
        assert 'normalTexture' in m
    keep_tex=sorted({m['pbrMetallicRoughness']['baseColorTexture']['index'] for m in d['materials']}|{m['normalTexture']['index'] for m in d['materials']})
    keep_images=sorted({d['textures'][i]['source'] for i in keep_tex})
    for m in d['materials']:
        for t in (m['pbrMetallicRoughness']['baseColorTexture'],m['normalTexture']):t['index']=keep_tex.index(t['index'])
    d['textures']=[dict(d['textures'][i],source=keep_images.index(d['textures'][i]['source'])) for i in keep_tex]
    d['images']=[d['images'][i] for i in keep_images]
    keep_views=sorted({i['bufferView'] for i in d['images']}|{a['bufferView'] for a in d['accessors'] if 'bufferView' in a})
    for a in d['accessors']:
        if 'bufferView' in a:a['bufferView']=keep_views.index(a['bufferView'])
    for i in d['images']:i['bufferView']=keep_views.index(i['bufferView'])
    old=d['bufferViews'];d['bufferViews']=[];binary=bytearray()
    for i in keep_views:
        view=old[i].copy();off=view.get('byteOffset',0);size=view['byteLength'];view['byteOffset']=len(binary)
        binary.extend(b[off:off+size]);binary.extend(b'\0'*((-len(binary))%4));d['bufferViews'].append(view)
    d['buffers'][0]['byteLength']=len(binary)
    js=json.dumps(d,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
    out.write_bytes(struct.pack('<5I',0x46546c67,2,28+len(js)+len(binary),len(js),0x4e4f534a)+js+struct.pack('<2I',len(binary),0x004e4942)+binary)
def run(*a):subprocess.run(a,check=True)
def verify(p,source,normal):
    d,b=read_glb(p)
    assert triangles(d)==triangles(read_glb(source)[0]),'Geometry triangle count changed'
    assert 'KHR_texture_basisu' in d.get('extensionsRequired',[]),'Missing required Basis extension'
    for m in d['materials']:
        assert bool(m.get('normalTexture'))==normal,'Unexpected normal slot'
        for t in [m['pbrMetallicRoughness']['baseColorTexture']]+([m['normalTexture']] if normal else []):
            i=d['textures'][t['index']]['extensions']['KHR_texture_basisu']['source']
            image=d['images'][i];assert image['mimeType']=='image/ktx2'
            v=d['bufferViews'][image['bufferView']];off=v.get('byteOffset',0)
            assert b[off:off+12]==MAGIC
            w,h=struct.unpack_from('<2I',b,off+20);levels=struct.unpack_from('<I',b,off+40)[0]
            assert 0<w<=1024 and 0<h<=1024 and levels>1,(w,h,levels)
    return triangles(d)
def main():
    manifest=json.loads((WORLD/'manifest.json').read_text())
    with tempfile.TemporaryDirectory() as tmp:
        tmp=pathlib.Path(tmp)
        updates={}
        for kind,entry in manifest['models'].items():
            normal=kind in NORMALS;source=WORLD/entry['file'];input_file=source
            if normal:
                input_file=tmp/(kind+'-normal-source.glb')
                source_with_normal(ORIGINAL/('WorldForge_v2_1___'+kind+'.glb'),input_file)
            resized=tmp/(kind+'-resized.glb');color=tmp/(kind+'-color.glb');out=tmp/(kind+'-ktx2.glb')
            run('gltf-transform','resize',str(input_file),str(resized),'--width','1024','--height','1024')
            run('gltf-transform','etc1s',str(resized),str(color),'--slots','baseColorTexture','--quality','220','--compression','2','--jobs','1')
            if normal:run('gltf-transform','uastc',str(color),str(out),'--slots','normalTexture','--level','2','--jobs','1')
            else:out=color
            count=verify(out,source,normal)
            updates[kind]=(out.read_bytes(),{'file':kind+'-ktx2.glb','status':'ready','bytes':out.stat().st_size,'baseColorSize':1024,'normalMap':normal,'triangleCount':count})
        # Publish only after all assets validate.
        for kind,(data,meta) in updates.items():
            (WORLD/meta['file']).write_bytes(data);manifest['models'][kind]['ktx2']=meta
        (WORLD/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
        print('Validated',len(updates),'KTX2 GLBs;',sum(len(x[0]) for x in updates.values()),'bytes')
if __name__=='__main__':main()
