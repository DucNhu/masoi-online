import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  CHIBI_MODEL_FILENAME,
  CHIBI_TARGET_STANDING_HEIGHT,
  resolveChibiModelUrl,
  isValidGlbBuffer,
  classifyMaterialSlot,
  computeNormalizedTransform,
  loadChibiTemplate,
  resetChibiModelCache,
} from '../src/components/arena3d/ChibiGltfModelManager.ts';
import { WolfCharacter } from '../src/components/arena3d/WolfMeshBuilder.ts';
import {
  DEFAULT_OUTFIT,
  OUTFIT_SKINS,
  OUTFIT_EYES,
  OUTFIT_HATS,
} from '../src/components/arena3d/types.ts';

function createMockRiggedAishaRoot() {
  const root = new THREE.Group();
  root.name = 'MockAishaRoot';

  const hips = new THREE.Bone();
  hips.name = 'Hips';
  const spine = new THREE.Bone();
  spine.name = 'Spine';
  const head = new THREE.Bone();
  head.name = 'Head';
  const leftArm = new THREE.Bone();
  leftArm.name = 'LeftArm';
  const rightArm = new THREE.Bone();
  rightArm.name = 'RightArm';

  hips.add(spine);
  spine.add(head);
  spine.add(leftArm);
  spine.add(rightArm);
  root.add(hips);

  const mkMesh = (meshName, matName, geo, yPos) => {
    const mat = new THREE.MeshStandardMaterial({
      name: matName,
      color: 0xffffff,
      roughness: 0.5,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = meshName;
    mesh.position.set(0, yPos, 0);
    return mesh;
  };

  // Total height from y=0.0 to y=3.1 (centered X/Z at 1.0, -2.0 to verify normalization)
  const offsetGroup = new THREE.Group();
  offsetGroup.position.set(1.0, 0, -2.0);
  offsetGroup.add(
    mkMesh('BodyMesh', 'Skin_Face_Mat', new THREE.BoxGeometry(0.6, 1.0, 0.4), 0.5),
    mkMesh('HeadMesh', 'Face_Skin_Mat', new THREE.BoxGeometry(0.7, 0.8, 0.7), 2.1),
    mkMesh('HairMesh', 'Hair_Twin_Mat', new THREE.BoxGeometry(0.8, 0.9, 0.8), 2.65),
    mkMesh('DressMesh', 'Outfit_Dress_Mat', new THREE.BoxGeometry(0.7, 1.2, 0.5), 1.1),
    mkMesh('RibbonMesh', 'Accent_Ribbon_Mat', new THREE.BoxGeometry(0.2, 0.2, 0.2), 1.5),
    mkMesh('EyeMesh', 'Eye_Iris_Mat', new THREE.BoxGeometry(0.2, 0.1, 0.1), 2.1),
    mkMesh('EarMesh', 'Ear_Wolf_Mat', new THREE.BoxGeometry(0.2, 0.3, 0.1), 2.95)
  );
  root.add(offsetGroup);

  const track = new THREE.QuaternionKeyframeTrack(
    'Hips.quaternion',
    [0, 0.5, 1],
    [0, 0, 0, 1, 0, 0.05, 0, 0.9987, 0, 0, 0, 1]
  );
  const clip = new THREE.AnimationClip('Idle', 1, [track]);

  return { root, clip };
}

test('Sprint 47 - Pure helpers: resolveChibiModelUrl, isValidGlbBuffer, classifyMaterialSlot, computeNormalizedTransform', () => {
  assert.equal(CHIBI_MODEL_FILENAME, 'chibi-aisha.glb');
  assert.equal(CHIBI_TARGET_STANDING_HEIGHT, 1.55);

  assert.equal(resolveChibiModelUrl(''), '/models/chibi-aisha.glb');
  assert.equal(resolveChibiModelUrl('/'), '/models/chibi-aisha.glb');
  assert.equal(resolveChibiModelUrl('/masoi-online'), '/masoi-online/models/chibi-aisha.glb');
  assert.equal(resolveChibiModelUrl('/masoi-online/'), '/masoi-online/models/chibi-aisha.glb');
  assert.equal(resolveChibiModelUrl('./'), './models/chibi-aisha.glb');

  // GLB header checks
  const validBuf = new ArrayBuffer(24);
  const validView = new DataView(validBuf);
  validView.setUint32(0, 0x46546c67, true); // 'glTF'
  validView.setUint32(4, 2, true); // version 2
  assert.equal(isValidGlbBuffer(validBuf), true);

  assert.equal(isValidGlbBuffer(new ArrayBuffer(12)), false);

  const htmlBuf = new ArrayBuffer(24);
  new DataView(htmlBuf).setUint32(0, 0x4f44213c, true);
  assert.equal(isValidGlbBuffer(htmlBuf), false);

  const v1Buf = new ArrayBuffer(24);
  const v1View = new DataView(v1Buf);
  v1View.setUint32(0, 0x46546c67, true);
  v1View.setUint32(4, 1, true);
  assert.equal(isValidGlbBuffer(v1Buf), false);

  // Material slot classification priority
  assert.equal(classifyMaterialSlot('face_eye_iris', 'Head'), 'eye');
  assert.equal(classifyMaterialSlot('Eyelash_Mat', 'Face'), 'eye');
  assert.equal(classifyMaterialSlot('fox_ear_fluff', 'Head'), 'ear_tail');
  assert.equal(classifyMaterialSlot('WolfTail_Mat', ''), 'ear_tail');
  assert.equal(classifyMaterialSlot('Hair_Bangs_Mat', 'Head'), 'hair');
  assert.equal(classifyMaterialSlot('Body_Skin_Mat', 'Aisha'), 'skin');
  assert.equal(classifyMaterialSlot('Neck_Scarf_Trim', ''), 'accent');
  assert.equal(classifyMaterialSlot('Hoodie_Outfit_Mat', ''), 'outfit');
  assert.equal(classifyMaterialSlot('Prop_Base_Mat', 'PropMesh'), 'generic');

  // Normalized transform
  assert.deepEqual(computeNormalizedTransform(new THREE.Box3()), {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
  });

  const flatBox = new THREE.Box3(new THREE.Vector3(0, 1, 0), new THREE.Vector3(2, 1, 2));
  assert.deepEqual(computeNormalizedTransform(flatBox), {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
  });

  const sampleBox = new THREE.Box3(new THREE.Vector3(-1, 2, 3), new THREE.Vector3(1, 5.1, 5));
  const norm = computeNormalizedTransform(sampleBox);
  assert.ok(Math.abs(norm.scale - 0.5) < 1e-6);
  assert.ok(Math.abs(norm.offsetX - 0) < 1e-6);
  assert.ok(Math.abs(norm.offsetY - -1) < 1e-6);
  assert.ok(Math.abs(norm.offsetZ - -2) < 1e-6);
});

test('Sprint 47 - loadChibiTemplate safely returns null in Node headless environment', async () => {
  resetChibiModelCache();
  const res = await loadChibiTemplate();
  assert.equal(res, null);
});

test('Sprint 47 - WolfCharacter.attachExternalGltfRoot hides procedural body, keeps hat/back slots, preserves anime skin across all 14 skins & 10 eyes', () => {
  const char = new WolfCharacter(DEFAULT_OUTFIT);
  assert.equal(char.isUsingGltfModel(), false);

  const { root, clip } = createMockRiggedAishaRoot();
  char.attachExternalGltfRoot(root, [clip], true);
  assert.equal(char.isUsingGltfModel(), true);

  // Procedural body & head children hidden except hatSlot & backSlot
  for (const child of char.headGroup.children) {
    if (child === char.hatSlot) {
      assert.equal(child.visible, true, 'hatSlot must remain visible');
    } else {
      assert.equal(child.visible, false, 'procedural head child must be hidden');
    }
  }
  for (const child of char.bodyGroup.children) {
    if (child === char.backSlot) {
      assert.equal(child.visible, true, 'backSlot must remain visible');
    } else {
      assert.equal(child.visible, false, 'procedural body child must be hidden');
    }
  }
  assert.equal(char.leftArm.visible, false);
  assert.equal(char.rightArm.visible, false);
  assert.equal(char.leftLeg.visible, false);
  assert.equal(char.rightLeg.visible, false);

  // Check hats & back items still populate
  char.updateOutfit({
    skinId: 'WOLF_GRAY',
    hatId: 'CONICAL_HAT',
    eyeGlowId: 'CYAN',
    backItemId: 'ANGEL_WINGS',
  });
  assert.ok(char.hatSlot.children.length > 0, 'hatSlot populated with GLTF attached');
  assert.ok(char.backSlot.children.length > 0, 'backSlot populated with GLTF attached');

  // Collect cloned GLTF materials
  const gltfMeshes = [];
  char.root.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material.name) {
      if (
        obj.material.name === 'Skin_Face_Mat' ||
        obj.material.name === 'Face_Skin_Mat' ||
        obj.material.name === 'Hair_Twin_Mat' ||
        obj.material.name === 'Outfit_Dress_Mat'
      ) {
        gltfMeshes.push(obj);
      }
    }
  });
  assert.ok(gltfMeshes.length >= 4, 'Mock GLTF meshes mounted under WolfCharacter root');

  // Every single skin (14) + eye color (10) keeps anime skin untinted (#ffffff) & keeps procedural tails hidden
  for (const skin of OUTFIT_SKINS) {
    for (const eye of OUTFIT_EYES) {
      char.updateOutfit({
        skinId: skin.id,
        hatId: 'WITCH',
        eyeGlowId: eye.id,
        backItemId: 'CAPE',
      });

      for (const child of char.bodyGroup.children) {
        if (child !== char.backSlot) {
          assert.equal(
            child.visible,
            false,
            `Procedural child (e.g. tail/collar) must stay hidden after switching to ${skin.id}`
          );
        }
      }

      for (const m of gltfMeshes) {
        if (m.material.name === 'Skin_Face_Mat' || m.material.name === 'Face_Skin_Mat') {
          assert.equal(
            m.material.color.getHexString(),
            'ffffff',
            `Skin material must remain #ffffff for ${skin.id} + ${eye.id}`
          );
        }
      }
    }
  }

  // Animations, posture, ghost mode & nameplate clearance
  char.setNameplate('Aisha Test #1', 1, true);
  assert.ok(char.nameplateSprite, 'Nameplate created');

  const anims = ['idle', 'howl', 'point', 'slumber', 'walk'];
  for (const standing of [false, true]) {
    char.setStanding(standing);
    for (const anim of anims) {
      char.setAnimation(anim);
      char.update(0.05);
      char.root.updateMatrixWorld(true);
      const headBox = new THREE.Box3().setFromObject(char.headGroup);
      const spriteBottomY = char.nameplateSprite.position.y - 0.13;
      assert.ok(
        spriteBottomY > headBox.max.y,
        `Nameplate bottom (${spriteBottomY.toFixed(3)}) must exceed head/hat top (${headBox.max.y.toFixed(3)}) when standing=${standing}, anim=${anim}`
      );
    }
  }

  // Hat clearance across multiple hats with GLTF
  for (const hat of OUTFIT_HATS) {
    char.updateOutfit({
      skinId: 'GOLDEN_ALPHA',
      hatId: hat.id,
      eyeGlowId: 'GOLD_ROYAL',
      backItemId: 'NONE',
    });
    char.setStanding(true);
    char.root.updateMatrixWorld(true);
    const headBox = new THREE.Box3().setFromObject(char.headGroup);
    const spriteBottomY = char.nameplateSprite.position.y - 0.13;
    if (hat.id !== 'NONE') {
      assert.ok(
        spriteBottomY > headBox.max.y,
        `Hat ${hat.id}: Nameplate bottom (${spriteBottomY.toFixed(3)}) must exceed headBox.max.y (${headBox.max.y.toFixed(3)})`
      );
    }
  }

  // Ghost mode toggle
  char.setGhostMode(true);
  for (const m of gltfMeshes) {
    assert.equal(m.material.transparent, true);
    assert.equal(m.material.opacity, 0.45);
    assert.equal(m.material.depthWrite, false);
  }
  char.setGhostMode(false);
  for (const m of gltfMeshes) {
    if (m.material.name === 'Skin_Face_Mat' || m.material.name === 'Face_Skin_Mat') {
      assert.equal(m.material.color.getHexString(), 'ffffff');
      assert.equal(m.material.opacity, 1);
    }
  }

  char.dispose();
});

test('Sprint 47 - public/models/README.md exists with chibi-aisha.glb guide and CC BY 4.0 attribution', () => {
  const readmePath = path.resolve(process.cwd(), 'public/models/README.md');
  assert.equal(fs.existsSync(readmePath), true, 'public/models/README.md must exist');
  const content = fs.readFileSync(readmePath, 'utf8');
  assert.ok(content.includes('chibi-aisha.glb'), 'README mentions chibi-aisha.glb');
  assert.ok(content.includes('CC BY 4.0'), 'README includes CC BY 4.0 license');
  assert.ok(content.includes('Seraphim Sarov'), 'README credits Seraphim Sarov (@Songti)');
  assert.ok(content.includes('7740c6c777ba46febdff48a6a1c69dd1'), 'README includes Sketchfab URL');
});
