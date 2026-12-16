import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WheelFinishId } from '../types';
import { computeScrollChoreography, getFinishPreset } from '../utils/wheelLogic';

interface AlloyWheelCanvasProps {
  activeFinish: WheelFinishId;
  customGlbUrl: string | null;
}

export const AlloyWheelCanvas: React.FC<AlloyWheelCanvasProps> = ({
  activeFinish,
  customGlbUrl,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeFinishRef = useRef<WheelFinishId>(activeFinish);

  // Store material refs so finish changes apply smoothly without rebuilding the scene
  const materialsRef = useRef<{
    meshMat: THREE.MeshPhysicalMaterial | null;
    pocketMat: THREE.MeshPhysicalMaterial | null;
    lipMat: THREE.MeshPhysicalMaterial | null;
    rivetMat: THREE.MeshPhysicalMaterial | null;
  }>({
    meshMat: null,
    pocketMat: null,
    lipMat: null,
    rivetMat: null,
  });

  const proceduralGroupRef = useRef<THREE.Group | null>(null);
  const customModelGroupRef = useRef<THREE.Group | null>(null);

  // Target colors/values for smooth material damping
  const targetFinishValuesRef = useRef({
    meshColor: new THREE.Color('#C8A24A'),
    pocketColor: new THREE.Color('#8E6F28'),
    lipColor: new THREE.Color('#F5F7FA'),
    rivetColor: new THREE.Color('#D4AF37'),
    meshMetalness: 0.85,
    meshRoughness: 0.24,
    meshClearcoat: 0.35,
    lipMetalness: 1.0,
    lipRoughness: 0.06,
  });

  useEffect(() => {
    activeFinishRef.current = activeFinish;
    const preset = getFinishPreset(activeFinish);
    targetFinishValuesRef.current.meshColor.set(preset.meshColor);
    targetFinishValuesRef.current.pocketColor.set(preset.pocketColor);
    targetFinishValuesRef.current.lipColor.set(preset.lipColor);
    targetFinishValuesRef.current.rivetColor.set(preset.rivetColor);
    targetFinishValuesRef.current.meshMetalness = preset.meshMetalness;
    targetFinishValuesRef.current.meshRoughness = preset.meshRoughness;
    targetFinishValuesRef.current.meshClearcoat = preset.meshClearcoat;
    targetFinishValuesRef.current.lipMetalness = preset.lipMetalness;
    targetFinishValuesRef.current.lipRoughness = preset.lipRoughness;

    // Also update live material instances immediately so finish switch is instantaneous
    const mats = materialsRef.current;
    if (mats.meshMat) {
      mats.meshMat.color.set(preset.meshColor);
      mats.meshMat.metalness = preset.meshMetalness;
      mats.meshMat.roughness = preset.meshRoughness;
      mats.meshMat.clearcoat = preset.meshClearcoat;
    }
    if (mats.pocketMat) {
      mats.pocketMat.color.set(preset.pocketColor);
    }
    if (mats.lipMat) {
      mats.lipMat.color.set(preset.lipColor);
      mats.lipMat.metalness = preset.lipMetalness;
      mats.lipMat.roughness = preset.lipRoughness;
    }
    if (mats.rivetMat) {
      mats.rivetMat.color.set(preset.rivetColor);
    }
  }, [activeFinish]);

  // Handle optional custom .GLB model upload in Owner Mode
  useEffect(() => {
    const procGroup = proceduralGroupRef.current;
    const customGroup = customModelGroupRef.current;
    if (!procGroup || !customGroup) return;

    if (!customGlbUrl) {
      customGroup.clear();
      customGroup.visible = false;
      procGroup.visible = true;
      return;
    }

    const loader = new GLTFLoader();
    loader.load(
      customGlbUrl,
      (gltf) => {
        customGroup.clear();
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        model.position.sub(center);
        model.scale.setScalar(4.0 / maxDim);
        customGroup.add(model);
        customGroup.visible = true;
        procGroup.visible = false;
      },
      undefined,
      () => {
        customGroup.visible = false;
        procGroup.visible = true;
      }
    );
  }, [customGlbUrl]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader/llvmpipe) per threejs skill guidelines
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Bright White Automotive Photography Studio Scene (NO fog, crystal clear)
    const scene = new THREE.Scene();
    scene.fog = null;

    // Build high-contrast automotive studio environment via PMREMGenerator + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const darkStripMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
    const brightStripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const warmStripMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });

    const stripGeo = new THREE.BoxGeometry(0.2, 6.5, 14);
    const negFillLeft = new THREE.Mesh(stripGeo, darkStripMat);
    negFillLeft.position.set(-4.8, 0.5, 0);
    roomEnv.add(negFillLeft);

    const negFillRight = new THREE.Mesh(stripGeo, darkStripMat);
    negFillRight.position.set(4.8, -0.5, 0);
    roomEnv.add(negFillRight);

    const negFillTopArc = new THREE.Mesh(new THREE.BoxGeometry(10, 0.25, 2.4), darkStripMat);
    negFillTopArc.position.set(0, 4.4, 1.5);
    roomEnv.add(negFillTopArc);

    const overheadSoftboxStrip = new THREE.Mesh(new THREE.BoxGeometry(9, 0.2, 5.5), brightStripMat);
    overheadSoftboxStrip.position.set(0, 5.2, -1.0);
    roomEnv.add(overheadSoftboxStrip);

    const sideWarmStrip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.5, 6.0), warmStripMat);
    sideWarmStrip.position.set(5.4, 1.8, 2.2);
    roomEnv.add(sideWarmStrip);

    scene.environment = pmremGenerator.fromScene(roomEnv, 0.025).texture;
    pmremGenerator.dispose();
    stripGeo.dispose();
    darkStripMat.dispose();
    brightStripMat.dispose();
    warmStripMat.dispose();

    // True 3D PerspectiveCamera (FOV 39) for clear 3D perspective foreshortening across barrel & spokes
    const camera = new THREE.PerspectiveCamera(
      39,
      window.innerWidth / window.innerHeight,
      0.1,
      50
    );
    camera.position.set(0, 0, 7.25);

    // Bright White Photography Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x27272a, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 3.0);
    keyLight.position.set(4.5, 6.4, 5.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf1f5f9, 1.5);
    fillLight.position.set(-5.5, 2.4, 4.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe08a, 2.6);
    rimLight.position.set(-4.2, -2.5, -3.5);
    scene.add(rimLight);

    const sideBarrelLight = new THREE.DirectionalLight(0xffffff, 2.2);
    sideBarrelLight.position.set(-6.0, 0.5, 2.0);
    scene.add(sideBarrelLight);

    const topEdgeLight = new THREE.DirectionalLight(0xffffff, 2.1);
    topEdgeLight.position.set(0, 6.8, 2.6);
    scene.add(topEdgeLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxOverhead = new THREE.RectAreaLight(0xffffff, 5.0, 6, 4);
      softboxOverhead.position.set(0, 5.6, 3.2);
      softboxOverhead.lookAt(0, 0, 0);
      scene.add(softboxOverhead);

      const softboxSideRim = new THREE.RectAreaLight(0xfff7e0, 4.2, 4, 6);
      softboxSideRim.position.set(5.2, 1.8, 3.8);
      softboxSideRim.lookAt(0, 0, 0);
      scene.add(softboxSideRim);
    }

    // Generate subtle procedural radial brushed normal/bump map for machined metal realism
    const createRadialMachinedBumpTexture = () => {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, size, size);
        const cx = size / 2;
        const cy = size / 2;
        for (let r = 8; r < size / 2; r += 2) {
          const v = 115 + Math.round(Math.sin(r * 1.7) * 22);
          ctx.strokeStyle = `rgb(${v},${v},${v})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    };

    // Procedural Studio Floor & Backdrop Contact Shadow Texture
    const createStudioShadowTexture = (innerAlpha: number, midAlpha: number) => {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      if (ctx) {
        const grad = ctx.createRadialGradient(
          size / 2,
          size / 2,
          size * 0.04,
          size / 2,
          size / 2,
          size * 0.5
        );
        grad.addColorStop(0, `rgba(15, 23, 42, ${innerAlpha})`);
        grad.addColorStop(0.45, `rgba(15, 23, 42, ${midAlpha})`);
        grad.addColorStop(0.78, 'rgba(15, 23, 42, 0.04)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }
      const tex = new THREE.CanvasTexture(c);
      return tex;
    };

    const machinedBumpMap = createRadialMachinedBumpTexture();
    const floorShadowTex = createStudioShadowTexture(0.46, 0.20);
    const backdropShadowTex = createStudioShadowTexture(0.24, 0.10);

    // ============================================================================
    // PROCEDURAL 3D 9.5J WIDE DEEP-DISH BBS-STYLE MULTI-PIECE ALLOY WHEEL
    // ============================================================================
    const initialPreset = getFinishPreset(activeFinishRef.current);

    // 1. Stepped Mirror-Polished Chrome / Machined Silver Lip Material
    const lipMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPreset.lipColor),
      metalness: initialPreset.lipMetalness,
      roughness: initialPreset.lipRoughness,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      bumpMap: machinedBumpMap,
      bumpScale: 0.0035,
      envMapIntensity: 2.25,
      side: THREE.DoubleSide,
    });

    // 2. Satin Champagne Gold Center Mesh Face Material
    const meshMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPreset.meshColor),
      metalness: initialPreset.meshMetalness,
      roughness: initialPreset.meshRoughness,
      clearcoat: initialPreset.meshClearcoat,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.85,
    });

    // 3. Recessed Spoke Pocket & Flank Material (gives strong 3D depth on spoke sides)
    const pocketMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPreset.pocketColor),
      metalness: 0.80,
      roughness: 0.24,
      clearcoat: 0.8,
      envMapIntensity: 1.35,
    });

    // 4. Metallic Gold Perimeter Rivets & Valve Stem Material
    const rivetMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPreset.rivetColor),
      metalness: 0.96,
      roughness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 2.4,
    });

    // 5. Brushed Aluminum Outer Cylindrical Rim Wall Material (so the 9.5J side wall gleams in 3D when tilted)
    const outerCylinderWallMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4dae3,
      metalness: 0.95,
      roughness: 0.18,
      clearcoat: 0.7,
      bumpMap: machinedBumpMap,
      bumpScale: 0.004,
      envMapIntensity: 1.75,
      side: THREE.DoubleSide,
    });

    // 6. Dark Gunmetal Inner Barrel Drum & Brake Socket Materials (creates high-contrast depth inside the rim)
    const innerBarrelMat = new THREE.MeshStandardMaterial({
      color: 0x16181f,
      metalness: 0.86,
      roughness: 0.28,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
    });

    const darkSocketMat = new THREE.MeshStandardMaterial({
      color: 0x0d0f14,
      metalness: 0.82,
      roughness: 0.32,
    });

    materialsRef.current = {
      meshMat,
      pocketMat,
      lipMat,
      rivetMat,
    };

    // Root Pivot Group (tracks scroll choreography + mouse cursor tilt)
    const wheelRootGroup = new THREE.Group();
    scene.add(wheelRootGroup);

    // Realistic White Studio Floor Contact Shadow (sits directly beneath the 9.5J wide wheel barrel)
    const floorShadowGeo = new THREE.PlaneGeometry(5.6, 2.8);
    const floorShadowMat = new THREE.MeshBasicMaterial({
      map: floorShadowTex,
      transparent: true,
      depthWrite: false,
    });
    const floorShadowMesh = new THREE.Mesh(floorShadowGeo, floorShadowMat);
    floorShadowMesh.rotation.x = -Math.PI / 2 + 0.14;
    floorShadowMesh.position.set(0.05, -2.20, -0.45);
    wheelRootGroup.add(floorShadowMesh);

    // Soft Cyclorama Ambient Backdrop Shadow behind the wheel for physical studio presence
    const backdropShadowGeo = new THREE.PlaneGeometry(5.8, 5.8);
    const backdropShadowMat = new THREE.MeshBasicMaterial({
      map: backdropShadowTex,
      transparent: true,
      depthWrite: false,
    });
    const backdropShadowMesh = new THREE.Mesh(backdropShadowGeo, backdropShadowMat);
    backdropShadowMesh.position.set(0.22, -0.22, -1.55);
    wheelRootGroup.add(backdropShadowMesh);

    // Spin Group (rotates around Z axis)
    const wheelSpinGroup = new THREE.Group();
    wheelRootGroup.add(wheelSpinGroup);

    const proceduralWheelGroup = new THREE.Group();
    proceduralGroupRef.current = proceduralWheelGroup;
    wheelSpinGroup.add(proceduralWheelGroup);

    const customModelGroup = new THREE.Group();
    customModelGroup.visible = false;
    customModelGroupRef.current = customModelGroup;
    wheelSpinGroup.add(customModelGroup);

    // ----------------------------------------------------------------------------
    // PART A: Full-Width 9.5J Deep-Dish Stepped Outer Lip & 3D Cylindrical Barrel
    // ----------------------------------------------------------------------------
    // 1. Deep-Dish Stepped Mirror-Polished Chrome Front Lip (curves deeply backward from z = +0.66 to z = -0.12)
    const lipProfile: THREE.Vector2[] = [
      new THREE.Vector2(2.12, 0.54), // Outer flange back lip meet point
      new THREE.Vector2(2.13, 0.60), // Outer rim flange edge
      new THREE.Vector2(2.12, 0.65), // Front lip crest
      new THREE.Vector2(2.05, 0.66), // Rounded front lip bevel
      new THREE.Vector2(1.99, 0.62), // Outer lip inner roll
      new THREE.Vector2(1.95, 0.44), // Deep-dish primary polished wall (steep Z drop)
      new THREE.Vector2(1.86, 0.38), // First deep-dish chrome shelf
      new THREE.Vector2(1.83, 0.24), // Sharp machined step riser 1
      new THREE.Vector2(1.72, 0.20), // Second stepped chrome shelf
      new THREE.Vector2(1.69, 0.11), // Sharp machined step riser 2
      new THREE.Vector2(1.64, 0.08), // Rivet flange outer shoulder
      new THREE.Vector2(1.42, 0.07), // Flat machined rivet seat ledge (underlaps outerMeshRing at r=1.41..1.495)
      new THREE.Vector2(1.41, -0.14), // Solid inner step collar behind mesh perimeter ring (zero gap)
    ];
    const radialSegments = isSoftwareGl ? 72 : 112;
    const lipGeo = new THREE.LatheGeometry(lipProfile, radialSegments);
    lipGeo.rotateX(Math.PI / 2);
    lipGeo.computeVertexNormals();
    const lipMesh = new THREE.Mesh(lipGeo, lipMat);
    proceduralWheelGroup.add(lipMesh);

    // 2. Full-Width 9.5J Outer Cylindrical Rim Barrel Wall (visible from the outside when the wheel tilts!)
    // Extends seamlessly from the front flange back at z = +0.54 all the way to the rear bead flange at z = -1.38
    const outerBarrelWallProfile: THREE.Vector2[] = [
      new THREE.Vector2(2.12, 0.54),  // Meets front lip flange back seamlessly
      new THREE.Vector2(2.04, 0.46),  // Front tire bead seat ledge
      new THREE.Vector2(2.05, 0.38),  // Front safety bead hump
      new THREE.Vector2(1.98, 0.28),  // Slope into drop-center well
      new THREE.Vector2(1.90, 0.14),  // Deep drop-center well front
      new THREE.Vector2(1.90, -0.32), // Deep drop-center well rear
      new THREE.Vector2(1.98, -0.44), // Rise out of drop-center well
      new THREE.Vector2(1.98, -1.16), // Wide cylindrical rear barrel wall (9.5J width)
      new THREE.Vector2(2.05, -1.22), // Rear safety bead hump
      new THREE.Vector2(2.03, -1.30), // Rear tire bead seat
      new THREE.Vector2(2.12, -1.34), // Rear rim flange outer crest
      new THREE.Vector2(2.12, -1.39), // Rear rim flange back edge
      new THREE.Vector2(1.82, -1.39), // Rear rim inner lip turn-in
    ];
    const outerBarrelGeo = new THREE.LatheGeometry(
      outerBarrelWallProfile,
      isSoftwareGl ? 64 : 96
    );
    outerBarrelGeo.rotateX(Math.PI / 2);
    outerBarrelGeo.computeVertexNormals();
    const outerBarrelMesh = new THREE.Mesh(outerBarrelGeo, outerCylinderWallMat);
    proceduralWheelGroup.add(outerBarrelMesh);

    // 3. Solid Dark Gunmetal Inner Drum Wall & Rear Barrel Chamber (visible through the gold mesh windows)
    const innerDrumProfile: THREE.Vector2[] = [
      new THREE.Vector2(1.41, -0.10),
      new THREE.Vector2(1.74, -0.14),
      new THREE.Vector2(1.82, -0.26),
      new THREE.Vector2(1.82, -1.38),
      new THREE.Vector2(1.38, -1.38),
      new THREE.Vector2(0.50, -1.18),
    ];
    const innerDrumGeo = new THREE.LatheGeometry(innerDrumProfile, isSoftwareGl ? 56 : 80);
    innerDrumGeo.rotateX(Math.PI / 2);
    innerDrumGeo.computeVertexNormals();
    const innerDrumMesh = new THREE.Mesh(innerDrumGeo, innerBarrelMat);
    proceduralWheelGroup.add(innerDrumMesh);

    // Crisp outer rim definition rings (front and rear flanges) so the 3D cylinder edges pop against white studio
    const frontRimEdgeGeo = new THREE.TorusGeometry(2.125, 0.013, 12, radialSegments);
    frontRimEdgeGeo.translate(0, 0, 0.62);
    const frontRimEdgeMesh = new THREE.Mesh(frontRimEdgeGeo, innerBarrelMat);
    proceduralWheelGroup.add(frontRimEdgeMesh);

    const rearRimEdgeGeo = new THREE.TorusGeometry(2.115, 0.014, 12, radialSegments);
    rearRimEdgeGeo.translate(0, 0, -1.36);
    const rearRimEdgeMesh = new THREE.Mesh(rearRimEdgeGeo, innerBarrelMat);
    proceduralWheelGroup.add(rearRimEdgeMesh);

    // ----------------------------------------------------------------------------
    // PART B: 30 Protruding 3D Metallic Gold Assembly Bolts/Rivets + 3D Valve Stem
    // ----------------------------------------------------------------------------
    const rivetCount = 30;
    const rivetRadius = 1.56;

    // 3D Washer Collar + Protruding Hex Bolt Head + Threaded Stud Core
    const rivetCollarGeo = new THREE.CylinderGeometry(0.042, 0.048, 0.045, 16);
    rivetCollarGeo.rotateX(Math.PI / 2);
    const rivetCrownGeo = new THREE.CylinderGeometry(0.030, 0.033, 0.088, 6);
    rivetCrownGeo.rotateX(Math.PI / 2);
    rivetCrownGeo.translate(0, 0, 0.024);
    const rivetCoreGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.105, 10);
    rivetCoreGeo.rotateX(Math.PI / 2);
    rivetCoreGeo.translate(0, 0, 0.026);

    const rivetCollarInstanced = new THREE.InstancedMesh(rivetCollarGeo, rivetMat, rivetCount);
    const rivetCrownInstanced = new THREE.InstancedMesh(rivetCrownGeo, rivetMat, rivetCount);
    const rivetCoreInstanced = new THREE.InstancedMesh(rivetCoreGeo, darkSocketMat, rivetCount);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < rivetCount; i++) {
      const angle = (i / rivetCount) * Math.PI * 2 + Math.PI / rivetCount;
      const rx = Math.cos(angle) * rivetRadius;
      const ry = Math.sin(angle) * rivetRadius;

      dummy.position.set(rx, ry, 0.095);
      dummy.rotation.set(0, 0, angle);
      dummy.updateMatrix();

      rivetCollarInstanced.setMatrixAt(i, dummy.matrix);
      rivetCrownInstanced.setMatrixAt(i, dummy.matrix);
      rivetCoreInstanced.setMatrixAt(i, dummy.matrix);
    }
    rivetCollarInstanced.instanceMatrix.needsUpdate = true;
    rivetCrownInstanced.instanceMatrix.needsUpdate = true;
    rivetCoreInstanced.instanceMatrix.needsUpdate = true;
    rivetCollarInstanced.computeBoundingSphere();
    rivetCrownInstanced.computeBoundingSphere();
    rivetCoreInstanced.computeBoundingSphere();

    proceduralWheelGroup.add(rivetCollarInstanced);
    proceduralWheelGroup.add(rivetCrownInstanced);
    proceduralWheelGroup.add(rivetCoreInstanced);

    // Protruding 3D Gold Valve Stem at 6 O'Clock (mounted on the stepped dish wall)
    const valveGroup = new THREE.Group();
    valveGroup.position.set(0, -1.74, 0.22);
    valveGroup.rotation.x = -0.48;

    const valveHexNutGeo = new THREE.CylinderGeometry(0.066, 0.072, 0.06, 6);
    valveHexNutGeo.rotateX(Math.PI / 2);
    const valveHexNutMesh = new THREE.Mesh(valveHexNutGeo, rivetMat);
    valveGroup.add(valveHexNutMesh);

    const valveShaftGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.19, 20);
    valveShaftGeo.rotateX(Math.PI / 2);
    valveShaftGeo.translate(0, 0, 0.09);
    const valveShaftMesh = new THREE.Mesh(valveShaftGeo, rivetMat);
    valveGroup.add(valveShaftMesh);

    const valveCapGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.075, 16);
    valveCapGeo.rotateX(Math.PI / 2);
    valveCapGeo.translate(0, 0, 0.19);
    const valveCapMesh = new THREE.Mesh(valveCapGeo, rivetMat);
    valveGroup.add(valveCapMesh);

    const valveTipRingGeo = new THREE.TorusGeometry(0.048, 0.012, 12, 24);
    valveTipRingGeo.translate(0, 0, 0.16);
    const valveTipRingMesh = new THREE.Mesh(valveTipRingGeo, darkSocketMat);
    valveGroup.add(valveTipRingMesh);

    proceduralWheelGroup.add(valveGroup);

    // ----------------------------------------------------------------------------
    // PART C: 3D Extruded Concave Center Mesh Face — BBS-Style Cross-Lace Lattice
    // ----------------------------------------------------------------------------
    const meshFaceGroup = new THREE.Group();
    proceduralWheelGroup.add(meshFaceGroup);

    // 1. Thick 3D Outer Gold Mesh Perimeter Ring (connects all 20 spoke tips at r = 1.405..1.495)
    const outerMeshRingShape = new THREE.Shape();
    outerMeshRingShape.absarc(0, 0, 1.495, 0, Math.PI * 2, false);
    const outerMeshRingHole = new THREE.Path();
    outerMeshRingHole.absarc(0, 0, 1.405, 0, Math.PI * 2, true);
    outerMeshRingShape.holes.push(outerMeshRingHole);

    const outerMeshRingGeo = new THREE.ExtrudeGeometry(outerMeshRingShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.016,
      bevelSegments: 3,
      curveSegments: isSoftwareGl ? 48 : 72,
    });
    outerMeshRingGeo.translate(0, 0, -0.05);
    const outerMeshRing = new THREE.Mesh(outerMeshRingGeo, meshMat);
    meshFaceGroup.add(outerMeshRing);

    // 2. Build the 10-Sector / 20-Spoke 3D Concave Cross-Lace Mesh Lattice
    // Each spoke is a thick 3D beam with beveled front/side/back faces sweeping along a concave Z curve
    const createSculptedSpokeGeometry = (
      samples: Array<{ r: number; theta: number; zFront: number; zBack: number; halfWidth: number }>
    ): THREE.BufferGeometry => {
      const positions: number[] = [];
      const indices: number[] = [];
      const vertsPerRing = 6;

      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const cosT = Math.cos(s.theta);
        const sinT = Math.sin(s.theta);
        const tx = -sinT;
        const ty = cosT;

        const cx = cosT * s.r;
        const cy = sinT * s.r;

        const wFront = s.halfWidth * 0.74;
        const wMid = s.halfWidth * 1.08;
        const wBack = s.halfWidth * 0.96;
        const zMid = s.zFront - (s.zFront - s.zBack) * 0.26;

        positions.push(cx - tx * wFront, cy - ty * wFront, s.zFront);
        positions.push(cx + tx * wFront, cy + ty * wFront, s.zFront);
        positions.push(cx + tx * wMid, cy + ty * wMid, zMid);
        positions.push(cx + tx * wBack, cy + ty * wBack, s.zBack);
        positions.push(cx - tx * wBack, cy - ty * wBack, s.zBack);
        positions.push(cx - tx * wMid, cy - ty * wMid, zMid);
      }

      for (let i = 0; i < samples.length - 1; i++) {
        const a = i * vertsPerRing;
        const b = (i + 1) * vertsPerRing;
        for (let k = 0; k < vertsPerRing; k++) {
          const kNext = (k + 1) % vertsPerRing;
          indices.push(a + k, b + k, b + kNext);
          indices.push(a + k, b + kNext, a + kNext);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const numSectors = 10;
    const stepsPerSpoke = 16;

    // Spokes sweep along a pronounced 3D CONCAVE profile:
    // Deeply recessed at the inner hub (zFront = -0.05, zBack = -0.22)
    // and rising forward in 3D space to meet the outer rim ring (zFront = +0.135, zBack = -0.035)
    const buildSpokeSamples = (direction: 1 | -1) => {
      const list: Array<{
        r: number;
        theta: number;
        zFront: number;
        zBack: number;
        halfWidth: number;
      }> = [];

      const rStart = 0.625;
      const rEnd = 1.46;

      for (let s = 0; s <= stepsPerSpoke; s++) {
        const t = s / stepsPerSpoke;
        const r = rStart + (rEnd - rStart) * t;
        const angleCurve = 0.052 + 0.4192 * Math.pow(t, 0.94);
        const theta = direction * angleCurve;

        // Pronounced 3D concave dish curve (0.185 units of Z rise from hub to outer mesh ring + 0.17 spoke beam depth)
        const concaveRise = Math.pow(t, 0.82) * 0.185;
        const dishArc = Math.sin(t * Math.PI) * 0.024;
        const zFront = -0.05 + concaveRise + dishArc;
        const zBack = zFront - 0.165;

        const halfWidth = 0.046 - 0.007 * Math.sin(t * Math.PI) + 0.005 * (1 - t);

        list.push({ r, theta, zFront, zBack, halfWidth });
      }
      return list;
    };

    const spokeAGeo = createSculptedSpokeGeometry(buildSpokeSamples(1));
    const spokeBGeo = createSculptedSpokeGeometry(buildSpokeSamples(-1));

    // Recessed 3D spoke side-flank pockets for rich two-tone depth when tilted
    const buildPocketSamples = (direction: 1 | -1) =>
      buildSpokeSamples(direction).map((s) => ({
        ...s,
        zFront: s.zFront - 0.022,
        zBack: s.zBack - 0.015,
        halfWidth: s.halfWidth * 1.26,
      }));

    const pocketAGeo = createSculptedSpokeGeometry(buildPocketSamples(1));
    const pocketBGeo = createSculptedSpokeGeometry(buildPocketSamples(-1));

    // Inner 3D V-arch bridge between each root pair around the recessed hub
    const buildInnerArchSamples = () => {
      const list: Array<{
        r: number;
        theta: number;
        zFront: number;
        zBack: number;
        halfWidth: number;
      }> = [];
      const steps = 8;
      for (let s = 0; s <= steps; s++) {
        const u = (s / steps) * 2 - 1;
        const theta = u * 0.145;
        const r = 0.79 - (1 - u * u) * 0.045;
        list.push({
          r,
          theta,
          zFront: -0.008,
          zBack: -0.175,
          halfWidth: 0.035,
        });
      }
      return list;
    };
    const innerArchGeo = createSculptedSpokeGeometry(buildInnerArchSamples());

    for (let i = 0; i < numSectors; i++) {
      const sectorAngle = (i / numSectors) * Math.PI * 2 + Math.PI / numSectors;
      const sectorGroup = new THREE.Group();
      sectorGroup.rotation.z = sectorAngle;

      const spokeAMesh = new THREE.Mesh(spokeAGeo, meshMat);
      const spokeBMesh = new THREE.Mesh(spokeBGeo, meshMat);
      const pocketAMesh = new THREE.Mesh(pocketAGeo, pocketMat);
      const pocketBMesh = new THREE.Mesh(pocketBGeo, pocketMat);
      const archMesh = new THREE.Mesh(innerArchGeo, meshMat);

      sectorGroup.add(spokeAMesh, spokeBMesh, pocketAMesh, pocketBMesh, archMesh);
      meshFaceGroup.add(sectorGroup);
    }

    // ----------------------------------------------------------------------------
    // PART D: Deeply Recessed 3D Center Hub Bowl, 8 3D Lug Tunnels & Deep Center Bore
    // ----------------------------------------------------------------------------
    const hubGroup = new THREE.Group();
    meshFaceGroup.add(hubGroup);

    // 1. Sculpted 3D Concave Hub Collar Ring sloping down into the recessed lug bowl
    const hubCollarProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.52, -0.14),
      new THREE.Vector2(0.55, -0.06),
      new THREE.Vector2(0.59, -0.01),
      new THREE.Vector2(0.64, -0.03),
      new THREE.Vector2(0.67, -0.19),
    ];
    const hubCollarGeo = new THREE.LatheGeometry(hubCollarProfile, isSoftwareGl ? 48 : 72);
    hubCollarGeo.rotateX(Math.PI / 2);
    hubCollarGeo.computeVertexNormals();
    const hubCollarMesh = new THREE.Mesh(hubCollarGeo, meshMat);
    hubGroup.add(hubCollarMesh);

    // 2. Deeply Recessed thick 3D Hub Plate (z = -0.10 to -0.26) with 8 dual-drilled lug holes
    const hubPlateShape = new THREE.Shape();
    hubPlateShape.absarc(0, 0, 0.56, 0, Math.PI * 2, false);

    const centerBoreHole = new THREE.Path();
    centerBoreHole.absarc(0, 0, 0.245, 0, Math.PI * 2, true);
    hubPlateShape.holes.push(centerBoreHole);

    const lugCount = 8;
    const lugCircleRadius = 0.405;
    const lugHoleRadius = 0.056;

    for (let i = 0; i < lugCount; i++) {
      const angle = (i / lugCount) * Math.PI * 2 + Math.PI / 8;
      const lx = Math.cos(angle) * lugCircleRadius;
      const ly = Math.sin(angle) * lugCircleRadius;
      const lugHole = new THREE.Path();
      lugHole.absarc(lx, ly, lugHoleRadius, 0, Math.PI * 2, true);
      hubPlateShape.holes.push(lugHole);
    }

    const hubPlateGeo = new THREE.ExtrudeGeometry(hubPlateShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 3,
      curveSegments: isSoftwareGl ? 36 : 56,
    });
    hubPlateGeo.translate(0, 0, -0.26);
    const hubPlateMesh = new THREE.Mesh(hubPlateGeo, meshMat);
    hubGroup.add(hubPlateMesh);

    // 3. 8 Deep 3D Countersunk Lug Bolt Tunnels + Chamfered Seats
    const lugSeatGeo = new THREE.TorusGeometry(lugHoleRadius + 0.014, 0.014, 12, 24);
    const lugTunnelGeo = new THREE.CylinderGeometry(
      lugHoleRadius,
      lugHoleRadius * 0.85,
      0.19,
      20,
      1,
      false
    );
    lugTunnelGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < lugCount; i++) {
      const angle = (i / lugCount) * Math.PI * 2 + Math.PI / 8;
      const lx = Math.cos(angle) * lugCircleRadius;
      const ly = Math.sin(angle) * lugCircleRadius;

      const seatMesh = new THREE.Mesh(lugSeatGeo, meshMat);
      seatMesh.position.set(lx, ly, -0.09);
      hubGroup.add(seatMesh);

      const tunnelMesh = new THREE.Mesh(lugTunnelGeo, darkSocketMat);
      tunnelMesh.position.set(lx, ly, -0.20);
      hubGroup.add(tunnelMesh);
    }

    // 4. Deep 3D Center Bore Bevel & Machined Cylinder Sleeve extending back to the rotor hat
    const centerBoreRingGeo = new THREE.TorusGeometry(0.254, 0.022, 16, 48);
    centerBoreRingGeo.translate(0, 0, -0.085);
    const centerBoreRingMesh = new THREE.Mesh(centerBoreRingGeo, meshMat);
    hubGroup.add(centerBoreRingMesh);

    const boreSleeveGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.34, 40, 1, false);
    boreSleeveGeo.rotateX(Math.PI / 2);
    boreSleeveGeo.translate(0, 0, -0.26);
    const boreSleeveMesh = new THREE.Mesh(boreSleeveGeo, darkSocketMat);
    hubGroup.add(boreSleeveMesh);

    // ----------------------------------------------------------------------------
    // PART E: 3D Multi-Layer Parallax Rear Ventilated Brake Rotor, Hat & 6-Piston Caliper
    // ----------------------------------------------------------------------------
    const brakeGroup = new THREE.Group();
    proceduralWheelGroup.add(brakeGroup);

    const rotorSteelMat = new THREE.MeshStandardMaterial({
      color: 0x262a33,
      metalness: 0.88,
      roughness: 0.30,
      bumpMap: machinedBumpMap,
      bumpScale: 0.008,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide,
    });

    // 1. 3D Machined Rotor Mounting Bell / Hat (steps back from center hub to rotor friction disc)
    const rotorHatProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.24, -0.32),
      new THREE.Vector2(0.54, -0.34),
      new THREE.Vector2(0.62, -0.52),
      new THREE.Vector2(0.66, -0.52),
    ];
    const rotorHatGeo = new THREE.LatheGeometry(rotorHatProfile, isSoftwareGl ? 40 : 64);
    rotorHatGeo.rotateX(Math.PI / 2);
    rotorHatGeo.computeVertexNormals();
    const rotorHatMesh = new THREE.Mesh(rotorHatGeo, darkSocketMat);
    brakeGroup.add(rotorHatMesh);

    // 2. Thick 3D Ventilated Brake Rotor Disc (LatheGeometry with front plate, rear plate, and outer thickness wall)
    const rotorDiscProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.62, -0.64),
      new THREE.Vector2(1.24, -0.64),
      new THREE.Vector2(1.25, -0.62),
      new THREE.Vector2(1.25, -0.50),
      new THREE.Vector2(1.24, -0.48),
      new THREE.Vector2(0.62, -0.48),
      new THREE.Vector2(0.62, -0.64),
    ];
    const rotorDiscGeo = new THREE.LatheGeometry(rotorDiscProfile, isSoftwareGl ? 56 : 72);
    rotorDiscGeo.rotateX(Math.PI / 2);
    rotorDiscGeo.computeVertexNormals();
    const rotorDiscMesh = new THREE.Mesh(rotorDiscGeo, rotorSteelMat);
    brakeGroup.add(rotorDiscMesh);

    // 3. 3D Slotted & Cross-Drilled Rotor Friction Grooves
    const slotGeo = new THREE.BoxGeometry(0.28, 0.018, 0.035);
    const slotCount = 16;
    const slotInstanced = new THREE.InstancedMesh(slotGeo, darkSocketMat, slotCount);
    for (let i = 0; i < slotCount; i++) {
      const a = (i / slotCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, -0.472);
      dummy.rotation.set(0, 0, a + 0.38);
      dummy.updateMatrix();
      slotInstanced.setMatrixAt(i, dummy.matrix);
    }
    slotInstanced.instanceMatrix.needsUpdate = true;
    slotInstanced.computeBoundingSphere();
    brakeGroup.add(slotInstanced);

    // 4. Chunky 3D 6-Piston Performance Brake Caliper (fixed to wheelRootGroup so rotor spins through it)
    const caliperMat = new THREE.MeshPhysicalMaterial({
      color: 0x181a20,
      metalness: 0.78,
      roughness: 0.22,
      clearcoat: 0.92,
      envMapIntensity: 1.4,
    });
    const caliperShape = new THREE.Shape();
    caliperShape.absarc(0, 0, 1.32, 2.22, 3.38, false);
    caliperShape.absarc(0, 0, 0.76, 3.38, 2.22, true);
    const caliperGeo = new THREE.ExtrudeGeometry(caliperShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.032,
      bevelSegments: 3,
    });
    caliperGeo.translate(0, 0, -0.68);
    const caliperMesh = new THREE.Mesh(caliperGeo, caliperMat);
    wheelRootGroup.add(caliperMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ============================================================================
    // LIVE 3D CURSOR TILT & 5-STAGE SCROLL CHOREOGRAPHY LOOP
    // ============================================================================
    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let scrollProgressTarget = 0;
    let scrollProgressCurrent = 0;

    const updateScrollTarget = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      scrollProgressTarget = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    };
    updateScrollTarget();

    const onPointerMove = (e: PointerEvent) => {
      pointerTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    const onScroll = () => {
      updateScrollTarget();
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      updateScrollTarget();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let frameId = 0;
    let isDisposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      if (isDisposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (isDisposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      const dampFactor = 1 - Math.exp(-6.5 * dt);
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * dampFactor;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * dampFactor;
      scrollProgressCurrent +=
        (scrollProgressTarget - scrollProgressCurrent) * (1 - Math.exp(-7.5 * dt));

      const isMobile = window.innerWidth < 768;
      const choreo = computeScrollChoreography(scrollProgressCurrent, isMobile);

      // Apply scroll choreography + subtle 3D spatial parallax
      wheelRootGroup.position.x = choreo.positionX + pointerCurrent.x * 0.10;
      wheelRootGroup.position.y = choreo.positionY + pointerCurrent.y * 0.08;
      wheelRootGroup.position.z = choreo.positionZ;

      // Compensate for camera-to-wheel off-axis viewing ray and add a true 3/4 showroom angle
      // so the 9.5J cylindrical barrel wall, stepped deep-dish lip, and concave spokes are always visible in 3D,
      // plus full 3D cursor tilt up to ±0.35 rad around X and Y axes
      const offAxisShowroomAngleY = choreo.positionX >= 0 ? -0.26 : 0.26;
      const subtle3DBreathingY = Math.sin(elapsed * 0.55) * 0.06;
      const subtle3DBreathingX = Math.cos(elapsed * 0.45) * 0.04;

      wheelRootGroup.rotation.x =
        choreo.rotationX + 0.06 + subtle3DBreathingX - pointerCurrent.y * 0.35;
      wheelRootGroup.rotation.y =
        choreo.rotationY + offAxisShowroomAngleY + subtle3DBreathingY + pointerCurrent.x * 0.35;

      wheelRootGroup.scale.setScalar(choreo.scale);

      // Continuous slow showroom spin + scroll-driven rotation
      wheelSpinGroup.rotation.z = -choreo.rotationZ - elapsed * 0.18;

      // Glide overhead studio key light and side barrel light with cursor so specular reflections
      // sweep across the 3D stepped lip, outer cylinder wall, and concave gold spokes
      keyLight.position.x = 4.5 + pointerCurrent.x * 2.6;
      keyLight.position.y = 6.4 + pointerCurrent.y * 2.1;
      sideBarrelLight.position.z = 2.0 + pointerCurrent.x * 2.2;
      rimLight.intensity = choreo.rimLightIntensity;

      // Smoothly damp material finish colors & properties
      const targetMat = targetFinishValuesRef.current;
      meshMat.color.lerp(targetMat.meshColor, dampFactor);
      pocketMat.color.lerp(targetMat.pocketColor, dampFactor);
      lipMat.color.lerp(targetMat.lipColor, dampFactor);
      rivetMat.color.lerp(targetMat.rivetColor, dampFactor);

      meshMat.metalness += (targetMat.meshMetalness - meshMat.metalness) * dampFactor;
      meshMat.roughness += (targetMat.meshRoughness - meshMat.roughness) * dampFactor;
      meshMat.clearcoat += (targetMat.meshClearcoat - meshMat.clearcoat) * dampFactor;
      lipMat.metalness += (targetMat.lipMetalness - lipMat.metalness) * dampFactor;
      lipMat.roughness += (targetMat.lipRoughness - lipMat.roughness) * dampFactor;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      machinedBumpMap.dispose();
      floorShadowTex.dispose();
      backdropShadowTex.dispose();
      floorShadowGeo.dispose();
      floorShadowMat.dispose();
      backdropShadowGeo.dispose();
      backdropShadowMat.dispose();
      lipGeo.dispose();
      outerBarrelGeo.dispose();
      innerDrumGeo.dispose();
      frontRimEdgeGeo.dispose();
      rearRimEdgeGeo.dispose();
      rivetCollarGeo.dispose();
      rivetCrownGeo.dispose();
      rivetCoreGeo.dispose();
      valveHexNutGeo.dispose();
      valveShaftGeo.dispose();
      valveCapGeo.dispose();
      valveTipRingGeo.dispose();
      outerMeshRingGeo.dispose();
      spokeAGeo.dispose();
      spokeBGeo.dispose();
      pocketAGeo.dispose();
      pocketBGeo.dispose();
      innerArchGeo.dispose();
      hubCollarGeo.dispose();
      hubPlateGeo.dispose();
      lugSeatGeo.dispose();
      lugTunnelGeo.dispose();
      centerBoreRingGeo.dispose();
      boreSleeveGeo.dispose();
      rotorHatGeo.dispose();
      rotorDiscGeo.dispose();
      slotGeo.dispose();
      caliperGeo.dispose();
      lipMat.dispose();
      meshMat.dispose();
      pocketMat.dispose();
      rivetMat.dispose();
      outerCylinderWallMat.dispose();
      innerBarrelMat.dispose();
      darkSocketMat.dispose();
      rotorSteelMat.dispose();
      caliperMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="alloy-wheel-3d-canvas"
      data-active-finish={activeFinish}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none studio-cyclorama-bg"
    />
  );
};
