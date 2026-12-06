import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { OutfitSkinItem } from './types.ts';

export const CHIBI_MODEL_FILENAME = 'chibi-aisha.glb';
export const CHIBI_TARGET_STANDING_HEIGHT = 1.55;

export type MaterialSlot =
  | 'skin'
  | 'hair'
  | 'outfit'
  | 'accent'
  | 'eye'
  | 'ear_tail'
  | 'generic';

export interface NormalizedTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
}

export interface LoadedChibiTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  normalizedTransform: NormalizedTransform;
}

export type ChibiAnimState = 'idle' | 'howl' | 'point' | 'slumber' | 'walk';

const templatePromiseCache = new Map<string, Promise<LoadedChibiTemplate | null>>();
const GHOST_SLATE_COLOR = new THREE.Color(0x64748b);
const GLOW_ARCHETYPES = new Set<OutfitSkinItem['archetype']>([
  'CYBER_WOLF',
  'GHOST',
  'GOLDEN_ALPHA',
]);

export function resolveChibiModelUrl(baseUrl?: string): string {
  const rawBase =
    baseUrl !== undefined
      ? baseUrl
      : typeof import.meta !== 'undefined'
        ? ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/')
        : '/';
  const trimmed = rawBase.trim();
  const normalizedBase =
    trimmed.length === 0 ? '/' : trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  return `${normalizedBase}models/${CHIBI_MODEL_FILENAME}`;
}

export function isValidGlbBuffer(buffer: ArrayBuffer): boolean {
  if (!buffer || buffer.byteLength < 20) {
    return false;
  }
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  return magic === 0x46546c67 && version === 2;
}

export function classifyMaterialSlot(materialName: string, meshName = ''): MaterialSlot {
  const combined = `${materialName} ${meshName}`.toLowerCase();
  if (/(eye|iris|pupil|lash|sclera|cornea)/.test(combined)) {
    return 'eye';
  }
  if (/(ear|tail|fox|wolf|kemono)/.test(combined)) {
    return 'ear_tail';
  }
  if (/(hair|bang|ponytail|twin|ahoge|braid)/.test(combined)) {
    return 'hair';
  }
  if (/(skin|face|head|body|cheek|mouth|lip|hand|arm|leg)/.test(combined)) {
    return 'skin';
  }
  if (/(scarf|ribbon|tie|belt|trim|bow|acc|buckle|collar|gem|jewel)/.test(combined)) {
    return 'accent';
  }
  if (
    /(cloth|dress|shirt|jacket|coat|skirt|pants|top|shoe|boot|sock|glove|sleeve|hood|suit|outfit|vest)/.test(
      combined
    )
  ) {
    return 'outfit';
  }
  return 'generic';
}

export function computeNormalizedTransform(
  box: THREE.Box3,
  targetHeight = CHIBI_TARGET_STANDING_HEIGHT
): NormalizedTransform {
  if (box.isEmpty()) {
    return { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  }
  const height = box.max.y - box.min.y;
  if (height <= 1e-5) {
    return { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  }
  const scale = targetHeight / height;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  return {
    scale,
    offsetX: -cx * scale,
    offsetY: -box.min.y * scale,
    offsetZ: -cz * scale,
  };
}

export function resetChibiModelCache(): void {
  templatePromiseCache.clear();
}

export function loadChibiTemplate(customUrl?: string): Promise<LoadedChibiTemplate | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  const url = customUrl ?? resolveChibiModelUrl();
  const cached = templatePromiseCache.get(url);
  if (cached) {
    return cached;
  }

  const promise = (async (): Promise<LoadedChibiTemplate | null> => {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        return null;
      }
      const buf = await res.arrayBuffer();
      if (!isValidGlbBuffer(buf)) {
        return null;
      }
      const loader = new GLTFLoader();
      const gltf = await loader.parseAsync(buf, '');
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene);
      const normalizedTransform = computeNormalizedTransform(box);
      return {
        scene,
        animations: gltf.animations || [],
        normalizedTransform,
      };
    } catch {
      return null;
    }
  })();

  templatePromiseCache.set(url, promise);
  return promise;
}

interface MaterialRecord {
  mat: THREE.Material;
  slot: MaterialSlot;
  origColor: THREE.Color | null;
  origEmissive: THREE.Color | null;
  origEmissiveIntensity: number;
  origOpacity: number;
  origTransparent: boolean;
  origDepthWrite: boolean;
}

type ColorCapableMaterial = THREE.Material & {
  color?: THREE.Color;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
};

export class ChibiGltfInstance {
  public readonly group: THREE.Group;
  public readonly auraRing: THREE.Mesh;

  private readonly modelContainer: THREE.Group;
  private readonly clonedRoot: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly activeAction: THREE.AnimationAction | null = null;
  private readonly animatedBoneNames = new Set<string>();
  private readonly materialRecords: MaterialRecord[] = [];
  private readonly boneRestRotations = new Map<THREE.Bone, THREE.Euler>();

  private headBone?: THREE.Bone;
  private spineBone?: THREE.Bone;
  private rightArmBone?: THREE.Bone;
  private leftArmBone?: THREE.Bone;
  private hipsBone?: THREE.Bone;

  private isDead = false;
  private baseAuraOpacity = 0.45;
  private lastSkinData?: OutfitSkinItem;
  private lastEyeHex = 0xef4444;

  constructor(
    sourceRoot: THREE.Object3D,
    animations: THREE.AnimationClip[] = [],
    shouldClone = true
  ) {
    this.group = new THREE.Group();
    this.modelContainer = new THREE.Group();

    this.clonedRoot = shouldClone ? SkeletonUtils.clone(sourceRoot) : sourceRoot;
    this.clonedRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.clonedRoot);
    const t = computeNormalizedTransform(box);
    this.clonedRoot.scale.setScalar(t.scale);
    this.clonedRoot.position.set(t.offsetX, t.offsetY, t.offsetZ);

    this.modelContainer.add(this.clonedRoot);

    this.clonedRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        const cloneMaterial = (mat: THREE.Material): THREE.Material => {
          const clonedMat = mat.clone();
          const slot = classifyMaterialSlot(clonedMat.name || mat.name || '', mesh.name || '');
          const colorCapable = clonedMat as ColorCapableMaterial;
          this.materialRecords.push({
            mat: clonedMat,
            slot,
            origColor: colorCapable.color ? colorCapable.color.clone() : null,
            origEmissive: colorCapable.emissive ? colorCapable.emissive.clone() : null,
            origEmissiveIntensity:
              typeof colorCapable.emissiveIntensity === 'number'
                ? colorCapable.emissiveIntensity
                : 0,
            origOpacity: clonedMat.opacity,
            origTransparent: clonedMat.transparent,
            origDepthWrite: clonedMat.depthWrite,
          });
          return clonedMat;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(cloneMaterial);
        } else if (mesh.material) {
          mesh.material = cloneMaterial(mesh.material);
        }
      }

      const bone = obj as THREE.Bone;
      if (bone.isBone || obj.type === 'Bone') {
        const name = bone.name.toLowerCase();
        if (!this.headBone && /head/.test(name) && !/end|nub/.test(name)) {
          this.headBone = bone;
        } else if (!this.spineBone && /spine/.test(name)) {
          this.spineBone = bone;
        } else if (!this.hipsBone && /(hips|pelvis)/.test(name)) {
          this.hipsBone = bone;
        } else if (
          !this.rightArmBone &&
          /(right.*arm|arm.*r\b|r_arm|upperarm_r|shoulder_r|rightshoulder)/.test(name)
        ) {
          this.rightArmBone = bone;
        } else if (
          !this.leftArmBone &&
          /(left.*arm|arm.*l\b|l_arm|upperarm_l|shoulder_l|leftshoulder)/.test(name)
        ) {
          this.leftArmBone = bone;
        }
      }
    });

    for (const bone of [
      this.headBone,
      this.spineBone,
      this.rightArmBone,
      this.leftArmBone,
      this.hipsBone,
    ]) {
      if (bone) {
        this.boneRestRotations.set(bone, bone.rotation.clone());
      }
    }

    const ringGeo = new THREE.RingGeometry(0.28, 0.36, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    this.auraRing = new THREE.Mesh(ringGeo, ringMat);
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.02;

    this.group.add(this.modelContainer);
    this.group.add(this.auraRing);

    this.mixer = new THREE.AnimationMixer(this.clonedRoot);
    if (animations.length > 0) {
      const clip = animations[0];
      for (const track of clip.tracks) {
        const nodeName = track.name.split('.')[0];
        if (nodeName) {
          this.animatedBoneNames.add(nodeName);
        }
      }
      this.activeAction = this.mixer.clipAction(clip);
      this.activeAction.setLoop(THREE.LoopRepeat, Infinity);
      this.activeAction.play();
    }
  }

  public applySkinVariant(skinData: OutfitSkinItem, eyeHex: number): void {
    this.lastSkinData = skinData;
    this.lastEyeHex = eyeHex;

    const ringMat = this.auraRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(skinData.hex);

    const hasSplitSlots = this.materialRecords.some(
      (r) => r.slot === 'hair' || r.slot === 'outfit'
    );
    this.baseAuraOpacity = hasSplitSlots ? 0.45 : 0.62;
    ringMat.opacity = this.isDead ? 0.2 : this.baseAuraOpacity;

    const hairColor = new THREE.Color(skinData.hairColor);
    const jacketColor = new THREE.Color(skinData.jacketColor);
    const scarfColor = new THREE.Color(skinData.scarfColor);
    const eyeColor = new THREE.Color(eyeHex);
    const glowColor = new THREE.Color(skinData.hex);
    const hasGlowArchetype = GLOW_ARCHETYPES.has(skinData.archetype);

    for (const rec of this.materialRecords) {
      const mat = rec.mat as ColorCapableMaterial;

      if (!this.isDead) {
        mat.opacity = rec.origOpacity;
        mat.transparent = rec.origTransparent;
        mat.depthWrite = rec.origDepthWrite;
      }

      if (mat.color && rec.origColor) {
        mat.color.copy(rec.origColor);
        switch (rec.slot) {
          case 'skin':
            // Preserve original anime skin/face color
            break;
          case 'hair':
          case 'ear_tail':
            mat.color.lerp(hairColor, 0.72);
            break;
          case 'outfit':
            mat.color.lerp(jacketColor, 0.68);
            break;
          case 'accent':
            mat.color.lerp(scarfColor, 0.75);
            break;
          case 'eye':
            mat.color.lerp(eyeColor, 0.65);
            break;
          case 'generic':
            if (!hasSplitSlots) {
              mat.color.lerp(jacketColor, 0.15);
            }
            break;
        }
      }

      if (mat.emissive && rec.origEmissive) {
        mat.emissive.copy(rec.origEmissive);
        mat.emissiveIntensity = rec.origEmissiveIntensity;

        if (rec.slot === 'eye') {
          mat.emissive.setHex(eyeHex);
          mat.emissiveIntensity = Math.max(rec.origEmissiveIntensity, 0.35);
        } else if (hasGlowArchetype && rec.slot !== 'skin') {
          mat.emissive.lerp(glowColor, 0.65);
          mat.emissiveIntensity = 0.18;
        }
      }

      mat.needsUpdate = true;
    }

    if (this.isDead) {
      this.applyGhostVisuals();
    }
  }

  public setGhostMode(isDead: boolean): void {
    this.isDead = isDead;
    if (isDead) {
      this.applyGhostVisuals();
      return;
    }

    if (this.lastSkinData) {
      this.applySkinVariant(this.lastSkinData, this.lastEyeHex);
    } else {
      const ringMat = this.auraRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = this.baseAuraOpacity;
      for (const rec of this.materialRecords) {
        const mat = rec.mat as ColorCapableMaterial;
        mat.opacity = rec.origOpacity;
        mat.transparent = rec.origTransparent;
        mat.depthWrite = rec.origDepthWrite;
        if (mat.color && rec.origColor) {
          mat.color.copy(rec.origColor);
        }
        if (mat.emissive && rec.origEmissive) {
          mat.emissive.copy(rec.origEmissive);
          mat.emissiveIntensity = rec.origEmissiveIntensity;
        }
        mat.needsUpdate = true;
      }
    }
  }

  private applyGhostVisuals(): void {
    const ringMat = this.auraRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = 0.2;

    for (const rec of this.materialRecords) {
      const mat = rec.mat as ColorCapableMaterial;
      mat.opacity = 0.45;
      mat.transparent = true;
      mat.depthWrite = false;
      if (mat.color) {
        if (rec.origColor) {
          mat.color.copy(rec.origColor);
        }
        mat.color.lerp(GHOST_SLATE_COLOR, 0.7);
      }
      if (typeof mat.emissiveIntensity === 'number') {
        mat.emissiveIntensity = 0.08;
      }
      mat.needsUpdate = true;
    }
  }

  private resetUnanimatedBones(): void {
    for (const [bone, rest] of this.boneRestRotations) {
      if (!this.activeAction || !this.animatedBoneNames.has(bone.name)) {
        bone.rotation.copy(rest);
      }
    }
  }

  public update(
    delta: number,
    anim: ChibiAnimState,
    isStanding: boolean,
    animTime: number
  ): void {
    const speed = anim === 'walk' ? 1.35 : anim === 'slumber' ? 0.35 : 1.0;
    this.mixer.update(delta * speed);

    this.resetUnanimatedBones();

    const walkBob = anim === 'walk' ? Math.abs(Math.sin(animTime * 11)) * 0.055 : 0;
    const baseY = isStanding ? walkBob : -0.2;

    this.modelContainer.rotation.set(0, 0, 0);
    this.modelContainer.position.set(0, baseY, 0);

    switch (anim) {
      case 'idle': {
        this.modelContainer.position.y = baseY + Math.sin(animTime * 2.4) * 0.015;
        this.modelContainer.rotation.z = Math.sin(animTime * 1.2) * 0.018;
        if (this.headBone) {
          this.headBone.rotation.x += Math.sin(animTime * 2.4) * 0.03;
          this.headBone.rotation.z += Math.sin(animTime * 1.2) * 0.025;
        }
        if (this.spineBone) {
          this.spineBone.rotation.x += Math.sin(animTime * 2.4) * 0.015;
        }
        break;
      }
      case 'walk': {
        const cycle = animTime * 11;
        this.modelContainer.rotation.x = 0.06;
        this.modelContainer.rotation.z = Math.sin(cycle * 0.5) * 0.03;
        if (this.hipsBone) {
          this.hipsBone.rotation.y += Math.sin(cycle) * 0.08;
        }
        if (this.leftArmBone) {
          this.leftArmBone.rotation.x += -Math.sin(cycle) * 0.35;
        }
        if (this.rightArmBone) {
          this.rightArmBone.rotation.x += Math.sin(cycle) * 0.35;
        }
        if (this.headBone) {
          this.headBone.rotation.z += Math.sin(cycle * 0.5) * 0.025;
        }
        break;
      }
      case 'howl': {
        this.modelContainer.position.y = baseY + 0.04;
        this.modelContainer.rotation.x = this.headBone ? -0.05 : -0.14;
        if (this.headBone) {
          this.headBone.rotation.x += -0.45 + Math.sin(animTime * 6) * 0.05;
        }
        if (this.leftArmBone) {
          this.leftArmBone.rotation.x += -0.35;
        }
        if (this.rightArmBone) {
          this.rightArmBone.rotation.x += -0.35;
        }
        break;
      }
      case 'point': {
        this.modelContainer.rotation.y = -0.08;
        if (this.rightArmBone) {
          this.rightArmBone.rotation.x += -Math.PI / 2;
        } else {
          this.modelContainer.rotation.x = 0.06;
        }
        if (this.headBone) {
          this.headBone.rotation.x += 0.06;
        }
        break;
      }
      case 'slumber': {
        this.modelContainer.rotation.x = this.headBone ? 0.06 : 0.16;
        if (this.headBone) {
          this.headBone.rotation.x += 0.38 + Math.sin(animTime * 1.4) * 0.02;
        }
        if (this.spineBone) {
          this.spineBone.rotation.x += 0.08;
        }
        break;
      }
    }

    const pulse = 1 + Math.sin(animTime * 2.5) * 0.04;
    this.auraRing.scale.set(pulse, pulse, 1);
    const ringMat = this.auraRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = this.isDead
      ? 0.2
      : this.baseAuraOpacity + Math.sin(animTime * 2.5) * 0.08;
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.clonedRoot);
    for (const rec of this.materialRecords) {
      rec.mat.dispose();
    }
    this.materialRecords.length = 0;
    this.auraRing.geometry.dispose();
    if (Array.isArray(this.auraRing.material)) {
      for (const m of this.auraRing.material) {
        m.dispose();
      }
    } else {
      this.auraRing.material.dispose();
    }
  }
}
