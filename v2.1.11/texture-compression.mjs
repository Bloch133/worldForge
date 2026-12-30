// WorldForge 2.1.6. A KTX2 path is used only when both the GPU and manifest support it.
export function gpuTextureSupport(renderer){
 if(!renderer?.extensions||typeof WebAssembly==='undefined'||typeof Worker==='undefined')return false;
 return ['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_etc1','WEBGL_compressed_texture_s3tc','EXT_texture_compression_bptc','WEBGL_compressed_texture_pvrtc','WEBKIT_WEBGL_compressed_texture_pvrtc'].some(k=>renderer.extensions.has(k));
}
export function compressedFile(kind,entry,enabled){
 return enabled&&entry?.ktx2?.status==='ready'&&entry.ktx2.file===kind+'-ktx2.glb'?entry.ktx2.file:null;
}
export function textureByteEstimate(t,w,h){
 if(t.isCompressedTexture&&t.mipmaps?.length)return t.mipmaps.reduce((n,m)=>n+(m.data?.byteLength||0),0);
 return Math.ceil(w*h*4*(t.generateMipmaps===false?1:4/3));
}
