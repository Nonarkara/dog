import { Box3, LoadingManager, Mesh, PerspectiveCamera, Scene, Texture, TextureLoader, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Object3D } from 'three';
import { isLegacyModel, isLocalModel, readLocalModel } from './localModelStore';

const MAX_MODEL_BYTES = 24 * 1024 * 1024;
const DATA_BUFFER = /^data:application\/(?:octet-stream|gltf-buffer);base64,/i;
const DATA_IMAGE = /^data:image\/(?:png|jpeg|webp|avif);base64,/i;

// Local models are single files. Embedded textures use the image decoder,
// which is allowed by img-src. Embedded geometry is decoded directly.
async function parseLocalModel(file: File) {
  if (!file.size || file.size > MAX_MODEL_BYTES) throw new Error('Choose a model file under 24 MB.');
  const bytes = await file.arrayBuffer();
  const embedded = new LoadingManager();
  let resourceFailed = false;
  embedded.onError = () => { resourceFailed = true; };
  embedded.setURLModifier(url => {
    if (/^blob:/i.test(url) || DATA_IMAGE.test(url)) return url;
    throw new Error('Export one self-contained GLB or glTF file with embedded textures.');
  });
  const loader = new GLTFLoader(embedded);
  loader.register(parser => {
    parser.textureLoader = new TextureLoader(embedded);
    const originalLoadBuffer = parser.loadBuffer.bind(parser);
    parser.loadBuffer = index => {
      const uri: unknown = parser.json.buffers[index].uri;
      if (uri === undefined) return originalLoadBuffer(index);
      if (typeof uri !== 'string' || !DATA_BUFFER.test(uri)) {
        return Promise.reject(new Error('Export one self-contained GLB or glTF file with embedded geometry.'));
      }
      const data = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), character => character.charCodeAt(0));
      return Promise.resolve(data.buffer);
    };
    const images: { uri?: unknown; bufferView?: unknown }[] = parser.json.images ?? [];
    if (images.some(image => image.bufferView === undefined &&
        (typeof image.uri !== 'string' || !DATA_IMAGE.test(image.uri)))) {
      throw new Error('Export one self-contained GLB or glTF file with embedded textures.');
    }
    return { name: 'TDC_local_model' };
  });
  const gltf = await loader.parseAsync(bytes, '');
  if (resourceFailed) {
    disposeModel(gltf.scene);
    throw new Error('A texture in this model could not be read.');
  }
  const size = new Box3().setFromObject(gltf.scene).getSize(new Vector3());
  if (!(size.length() > 0 && Number.isFinite(size.length()))) {
    disposeModel(gltf.scene);
    throw new Error('This file does not contain a visible 3D model.');
  }
  return gltf;
}

export async function loadDogModel(url: string) {
  if (isLegacyModel(url)) throw new Error('Attach the original model file again to use it on this device.');
  if (!isLocalModel(url)) {
    const manager = new LoadingManager();
    const loader = new GLTFLoader(manager).register(parser => {
      parser.textureLoader = new TextureLoader(manager);
      return { name: 'TDC_model_images' };
    });
    return loader.loadAsync(url);
  }
  const file = await readLocalModel(url);
  if (!file) throw new Error('The model file is missing on this device. Attach it again from Record.');
  return parseLocalModel(file);
}

export function disposeModel(scene: Object3D) {
  const textures = new Set<Texture>();
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
      material.dispose();
    }
  });
  for (const texture of textures) {
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close();
    texture.dispose();
  }
}

export async function checkDogModel(source: File | string) {
  const model = typeof source === 'string' ? await loadDogModel(source) : await parseLocalModel(source);
  let renderer: WebGLRenderer | undefined;
  try {
    renderer = new WebGLRenderer();
    renderer.setSize(16, 16, false);
    const scene = new Scene();
    scene.add(model.scene);
    const bounds = new Box3().setFromObject(model.scene);
    const center = bounds.getCenter(new Vector3());
    const camera = new PerspectiveCamera(40, 1, 0.01, 100);
    const length = bounds.getSize(new Vector3()).length();
    if (!(length > 0 && Number.isFinite(length))) throw new Error('This file does not contain a visible 3D model.');
    const scale = 1 / length;
    model.scene.scale.multiplyScalar(scale);
    model.scene.position.addScaledVector(center, -scale);
    camera.position.z = 2;
    renderer.render(scene, camera);
  } finally {
    disposeModel(model.scene);
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
}
