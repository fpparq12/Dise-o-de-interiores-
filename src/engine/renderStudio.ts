import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { RenderAtmosphere } from '../types/cad';

interface AtmosphereConfig {
  zenithColor: string;
  horizonColor: string;
  groundColor: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunDirection: THREE.Vector3;
  sunIntensity: number;
  sunDiscIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  bounceColor: string;
  bounceIntensity: number;
  interiorGlowIntensity: number;
  envIntensity: number;
  exposure: number;
  cloudOpacity: number;
  starOpacity: number;
  bloomStrength: number;
  groundTint: string;
  contrast: number;
  vibrance: number;
  sharpness: number;
}

const ArchitecturalPolishShader = {
  name: 'ArchitecturalPolishShader',
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uSharpness: { value: 0.28 },
    uContrast: { value: 1.08 },
    uVibrance: { value: 1.15 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpness;
    uniform float uContrast;
    uniform float uVibrance;
    varying vec2 vUv;

    void main() {
      vec4 center = texture2D(tDiffuse, vUv);
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));

      // Subtle architectural micro-contrast / unsharp clarity (linear HDR)
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
      vec3 blur = (n + s + e + w) * 0.25;
      vec3 detail = clamp(center.rgb - blur, vec3(-0.22), vec3(0.22));
      vec3 col = max(center.rgb + detail * uSharpness, vec3(0.0));

      // Gentle midtone contrast around 0.18 middle gray
      float pivot = 0.18;
      col = max(pivot * pow(max(col / pivot, vec3(0.0)), vec3(uContrast)), vec3(0.0));

      // Natural vibrance (boosts muted materials without oversaturating brights)
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC > 0.0001 ? (maxC - minC) / maxC : 0.0;
      float vibAmt = (uVibrance - 1.0) * (1.0 - sat * 0.65);
      col = max(mix(vec3(lum), col, 1.0 + vibAmt), vec3(0.0));

      gl_FragColor = vec4(col, center.a);
    }
  `,
};

export function getAtmosphereConfig(atmosphere: RenderAtmosphere): AtmosphereConfig {
  switch (atmosphere) {
    case 'sunset':
      return {
        zenithColor: '#1E3663',
        horizonColor: '#F2935A',
        groundColor: '#3B3034',
        fogColor: '#DE8F6A',
        fogDensity: 0.0017,
        sunColor: '#FF9E52',
        sunDirection: new THREE.Vector3(-0.72, 0.23, 0.65).normalize(),
        sunIntensity: 3.75,
        sunDiscIntensity: 2.0,
        hemiSky: '#F8BA8B',
        hemiGround: '#3E3238',
        hemiIntensity: 0.38,
        bounceColor: '#7FA2E4',
        bounceIntensity: 0.26,
        interiorGlowIntensity: 6.2,
        envIntensity: 0.5,
        exposure: 1.05,
        cloudOpacity: 0.7,
        starOpacity: 0.08,
        bloomStrength: 0.2,
        groundTint: '#556544',
        contrast: 1.09,
        vibrance: 1.18,
        sharpness: 0.28,
      };
    case 'studio':
      return {
        zenithColor: '#D6E1EE',
        horizonColor: '#F3F6FA',
        groundColor: '#DDE2EA',
        fogColor: '#EDF1F6',
        fogDensity: 0.0008,
        sunColor: '#FFFDF7',
        sunDirection: new THREE.Vector3(0.48, 0.69, 0.54).normalize(),
        sunIntensity: 2.95,
        sunDiscIntensity: 0.0,
        hemiSky: '#F8FBFF',
        hemiGround: '#C5CCD6',
        hemiIntensity: 0.54,
        bounceColor: '#DCE8FC',
        bounceIntensity: 0.34,
        interiorGlowIntensity: 1.6,
        envIntensity: 0.65,
        exposure: 1.02,
        cloudOpacity: 0.0,
        starOpacity: 0.0,
        bloomStrength: 0.08,
        groundTint: '#E4E8EE',
        contrast: 1.06,
        vibrance: 1.08,
        sharpness: 0.26,
      };
    case 'night':
      return {
        zenithColor: '#060D1E',
        horizonColor: '#1B2E52',
        groundColor: '#0D131F',
        fogColor: '#13223D',
        fogDensity: 0.0021,
        sunColor: '#92BAFA',
        sunDirection: new THREE.Vector3(-0.48, 0.52, -0.71).normalize(),
        sunIntensity: 1.4,
        sunDiscIntensity: 0.9,
        hemiSky: '#2E4A7A',
        hemiGround: '#241C16',
        hemiIntensity: 0.36,
        bounceColor: '#3D5F96',
        bounceIntensity: 0.24,
        interiorGlowIntensity: 11.5,
        envIntensity: 0.42,
        exposure: 1.14,
        cloudOpacity: 0.22,
        starOpacity: 0.92,
        bloomStrength: 0.26,
        groundTint: '#323F33',
        contrast: 1.1,
        vibrance: 1.14,
        sharpness: 0.26,
      };
    case 'daylight':
    default:
      return {
        zenithColor: '#1D5AB0',
        horizonColor: '#99C5ED',
        groundColor: '#566A42',
        fogColor: '#B8D6F0',
        fogDensity: 0.0012,
        sunColor: '#FFF4DE',
        sunDirection: new THREE.Vector3(0.56, 0.58, 0.59).normalize(),
        sunIntensity: 3.65,
        sunDiscIntensity: 1.4,
        hemiSky: '#B8DAFA',
        hemiGround: '#4A5240',
        hemiIntensity: 0.4,
        bounceColor: '#BED6FA',
        bounceIntensity: 0.26,
        interiorGlowIntensity: 2.4,
        envIntensity: 0.52,
        exposure: 1.04,
        cloudOpacity: 0.72,
        starOpacity: 0.0,
        bloomStrength: 0.13,
        groundTint: '#5B7546',
        contrast: 1.08,
        vibrance: 1.16,
        sharpness: 0.28,
      };
  }
}

export function createAtmosphericSkyDome(atmosphere: RenderAtmosphere): THREE.Mesh {
  const cfg = getAtmosphereConfig(atmosphere);
  const geo = new THREE.SphereGeometry(220, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(cfg.zenithColor) },
      uHorizon: { value: new THREE.Color(cfg.horizonColor) },
      uGround: { value: new THREE.Color(cfg.groundColor) },
      uSunDir: { value: cfg.sunDirection.clone() },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uSunDisc: { value: cfg.sunDiscIntensity },
      uCloudOpacity: { value: cfg.cloudOpacity },
      uStarOpacity: { value: cfg.starOpacity },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunDisc;
      uniform float uCloudOpacity;
      uniform float uStarOpacity;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise2(p);
          p = rot * p * 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 col;
        if (h >= 0.0) {
          // Fast transition from horizon to crisp azure sky visible in eye-level cameras
          float skyT = pow(clamp(h, 0.0, 1.0), 0.28);
          col = mix(uHorizon, uZenith, skyT);
        } else {
          float gT = pow(clamp(-h, 0.0, 1.0), 0.38);
          col = mix(uHorizon, uGround, gT);
        }

        // Volumetric sunlit cumulus clouds visible in horizon-to-mid sky band
        if (uCloudOpacity > 0.001 && h > 0.01) {
          vec2 cloudUv = dir.xz / (h + 0.14) * 1.15;
          float baseN = fbm(cloudUv + vec2(2.4, 5.1));
          float detailN = fbm(cloudUv * 2.3 - vec2(1.8, 0.7));
          float density = baseN * 0.74 + detailN * 0.26;
          float cloudMask = smoothstep(0.47, 0.76, density)
            * smoothstep(0.01, 0.14, h)
            * (1.0 - smoothstep(0.62, 0.96, h));

          float sunAlign = max(dot(dir, normalize(uSunDir)), 0.0);
          float litFactor = clamp(0.45 + 0.45 * detailN + 0.3 * sunAlign, 0.0, 1.0);
          vec3 cloudShadow = mix(uHorizon * 0.85, uZenith * 0.92, 0.45);
          vec3 cloudLit = mix(vec3(1.0), uSunColor, 0.25);
          vec3 cloudCol = mix(cloudShadow, cloudLit, litFactor);
          col = mix(col, cloudCol, cloudMask * uCloudOpacity);
        }

        // Crisp starfield on night sky
        if (uStarOpacity > 0.001 && h > 0.06) {
          vec2 starGrid = floor(dir.xz / (h + 0.25) * 150.0);
          float s = hash21(starGrid);
          if (s > 0.991) {
            float twinkle = (s - 0.991) / 0.009;
            col += vec3(0.86, 0.93, 1.0) * twinkle * uStarOpacity * smoothstep(0.06, 0.42, h);
          }
        }

        // Sun / Moon Mie scattering halo + disc
        if (uSunDisc > 0.001) {
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 10.0) * 0.28 + pow(sunDot, 72.0) * 0.52;
          float disc = smoothstep(0.9992, 0.9997, sunDot) * 1.65;
          col += uSunColor * (halo + disc) * uSunDisc;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}

export function createRenderGroundMesh(
  atmosphere: RenderAtmosphere,
  maxAnisotropy: number
): THREE.Mesh {
  const cfg = getAtmosphereConfig(atmosphere);
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (ctx && bCtx) {
    const c = new THREE.Color(cfg.groundTint);
    const r = Math.round(c.r * 255);
    const g = Math.round(c.g * 255);
    const b = Math.round(c.b * 255);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, size, size);

    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, size, size);

    if (atmosphere === 'studio') {
      // Subtle matte architectural plinth micro-grain
      for (let i = 0; i < 4200; i++) {
        const px = Math.abs((Math.sin(i * 19.7) * 8192.3) % 1) * size;
        const py = Math.abs((Math.cos(i * 41.3) * 6311.7) % 1) * size;
        const d = ((i % 5) - 2) * 2.5;
        ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + d))},${Math.max(
          0,
          Math.min(255, g + d)
        )},${Math.max(0, Math.min(255, b + d))},0.35)`;
        ctx.fillRect(px, py, 2, 2);
        const bv = Math.round(128 + d * 4);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(px, py, 2, 2);
      }
    } else {
      // Organic landscaped lawn patches + multi-tone grass blades & relief bump
      for (let i = 0; i < 48; i++) {
        const px = Math.abs((Math.sin(i * 23.1) * 4371.9) % 1) * size;
        const py = Math.abs((Math.cos(i * 37.7) * 2913.3) % 1) * size;
        const rad = 28 + (i % 5) * 18;
        const tone = i % 2 === 0 ? 14 : -14;
        const grad = ctx.createRadialGradient(px, py, 2, px, py, rad);
        grad.addColorStop(
          0,
          `rgba(${Math.max(0, Math.min(255, r + tone))},${Math.max(
            0,
            Math.min(255, g + tone + 4)
          )},${Math.max(0, Math.min(255, b + tone - 3))},0.28)`
        );
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }

      for (let i = 0; i < 11000; i++) {
        const px = Math.abs((Math.sin(i * 17.31) * 9143.7) % 1) * size;
        const py = Math.abs((Math.cos(i * 29.83) * 7419.1) % 1) * size;
        const len = 3 + (i % 5);
        const ang = ((i % 9) - 4) * 0.14;
        const shade = ((i % 7) - 3) * 8;
        const cr = Math.max(0, Math.min(255, r + shade - 4));
        const cg = Math.max(0, Math.min(255, g + shade + 5));
        const cb = Math.max(0, Math.min(255, b + shade - 6));
        ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.55)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.sin(ang) * len, py - Math.cos(ang) * len);
        ctx.stroke();

        const bv = Math.max(0, Math.min(255, 128 + shade * 4));
        bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.moveTo(px, py);
        bCtx.lineTo(px + Math.sin(ang) * len, py - Math.cos(ang) * len);
        bCtx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(colorCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(58, 58);
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.colorSpace = THREE.NoColorSpace;
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(58, 58);
  bumpTex.anisotropy = Math.min(8, maxAnisotropy || 4);

  const geo = new THREE.CircleGeometry(210, 72);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: bumpTex,
    bumpScale: atmosphere === 'studio' ? 0.008 : 0.032,
    roughness: atmosphere === 'studio' ? 0.8 : 0.9,
    metalness: 0.0,
    envMapIntensity: atmosphere === 'studio' ? 0.45 : 0.25,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.004;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

export function buildAtmospherePMREM(
  renderer: THREE.WebGLRenderer,
  atmosphere: RenderAtmosphere
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const dome = createAtmosphericSkyDome(atmosphere);
  envScene.add(dome);

  const cfg = getAtmosphereConfig(atmosphere);
  const bouncePlane = new THREE.Mesh(
    new THREE.CircleGeometry(80, 24),
    new THREE.MeshBasicMaterial({ color: cfg.groundColor })
  );
  bouncePlane.rotation.x = -Math.PI / 2;
  bouncePlane.position.y = -2;
  envScene.add(bouncePlane);

  const rt = pmrem.fromScene(envScene, 0.03);
  dome.geometry.dispose();
  (dome.material as THREE.Material).dispose();
  bouncePlane.geometry.dispose();
  (bouncePlane.material as THREE.Material).dispose();
  pmrem.dispose();
  return rt;
}

export interface RenderRigCleanup {
  restore: () => void;
}

/**
 * Configures photorealistic sky dome, landscaped ground, IBL reflections,
 * high-contrast 4K directional shadows, warm interior accents, and hides
 * CAD wireframe edges & blue selection emissive highlights for clean rendering.
 */
export function preparePhotorealisticRenderRig(params: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  entitiesGroup: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  atmosphere: RenderAtmosphere;
  isSoftwareGl: boolean;
  includeGround?: boolean;
}): RenderRigCleanup {
  const {
    renderer,
    scene,
    entitiesGroup,
    sunLight,
    hemiLight,
    atmosphere,
    isSoftwareGl,
    includeGround = true,
  } = params;
  const cfg = getAtmosphereConfig(atmosphere);

  // Save previous scene & light state
  const prevEnv = scene.environment;
  const prevEnvInt = scene.environmentIntensity;
  const prevFog = scene.fog;
  const prevBg = scene.background;
  const prevExposure = renderer.toneMappingExposure;
  const prevSunColor = sunLight.color.clone();
  const prevSunInt = sunLight.intensity;
  const prevSunPos = sunLight.position.clone();
  const prevSunCast = sunLight.castShadow;
  const prevSunTargetPos = sunLight.target.position.clone();
  const prevShadowMapSize = sunLight.shadow.mapSize.clone();
  const prevShadowBounds = {
    left: sunLight.shadow.camera.left,
    right: sunLight.shadow.camera.right,
    top: sunLight.shadow.camera.top,
    bottom: sunLight.shadow.camera.bottom,
    near: sunLight.shadow.camera.near,
    far: sunLight.shadow.camera.far,
    radius: sunLight.shadow.radius,
    bias: sunLight.shadow.bias,
    normalBias: sunLight.shadow.normalBias,
  };
  const prevHemiSky = hemiLight.color.clone();
  const prevHemiGnd = hemiLight.groundColor.clone();
  const prevHemiInt = hemiLight.intensity;

  // Mute any viewport fill/rim lights during photorealistic studio render so shadow contrast stays crisp
  const mutedLights: { light: THREE.Light; intensity: number }[] = [];
  for (const child of scene.children) {
    if (
      child instanceof THREE.DirectionalLight &&
      child !== sunLight &&
      child.intensity > 0
    ) {
      mutedLights.push({ light: child, intensity: child.intensity });
      child.intensity = 0;
    }
  }

  // Hide CAD edge lines & clear selection blue emissive temporarily
  const hiddenLines: { obj: THREE.Object3D; vis: boolean }[] = [];
  const modifiedEmissives: {
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    emissive: THREE.Color;
    intensity: number;
  }[] = [];

  const modifiedFixtureLights: { light: THREE.PointLight; intensity: number; visible: boolean }[] = [];
  let activeFixtureCount = 0;

  entitiesGroup.traverse((obj) => {
    if (obj instanceof THREE.PointLight && obj.userData.isFixtureLight) {
      modifiedFixtureLights.push({
        light: obj,
        intensity: obj.intensity,
        visible: obj.visible,
      });
      if (activeFixtureCount < 10) {
        activeFixtureCount++;
        const baseInt = (obj.userData.baseIntensity as number) ?? obj.intensity;
        const mult =
          atmosphere === 'night'
            ? 3.2
            : atmosphere === 'sunset'
            ? 2.1
            : atmosphere === 'studio'
            ? 0.9
            : 1.0;
        obj.intensity = baseInt * mult;
        obj.visible = true;
      } else {
        obj.visible = false;
      }
    } else if (
      obj instanceof THREE.LineSegments ||
      (obj instanceof THREE.Line && obj.userData.isEdge)
    ) {
      hiddenLines.push({ obj, vis: obj.visible });
      obj.visible = false;
    } else if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (
          m instanceof THREE.MeshStandardMaterial &&
          m.emissiveIntensity > 0.01 &&
          m.emissive.b > 0.5 &&
          m.emissive.r < 0.3
        ) {
          modifiedEmissives.push({
            mat: m,
            emissive: m.emissive.clone(),
            intensity: m.emissiveIntensity,
          });
          m.emissive.set('#000000');
          m.emissiveIntensity = 0;
        }
      }
    }
  });

  // Compute tight model bounds for shadow framing & interior lighting
  const box = new THREE.Box3().setFromObject(entitiesGroup);
  const center = box.isEmpty()
    ? new THREE.Vector3(0, 1.2, 0)
    : box.getCenter(new THREE.Vector3());
  const size = box.isEmpty()
    ? new THREE.Vector3(10, 3, 10)
    : box.getSize(new THREE.Vector3());
  const halfSpan = THREE.MathUtils.clamp(Math.max(size.x, size.z, size.y) * 0.85, 7, 46);

  // Create sky dome, landscaped ground, bounce/interior lights, and atmospheric PMREM
  const rigGroup = new THREE.Group();
  const skyDome = createAtmosphericSkyDome(atmosphere);
  rigGroup.add(skyDome);

  let groundMesh: THREE.Mesh | null = null;
  if (includeGround) {
    groundMesh = createRenderGroundMesh(
      atmosphere,
      renderer.capabilities.getMaxAnisotropy()
    );
    rigGroup.add(groundMesh);
  }

  // Subtle opposite-side sky bounce fill light
  const bounceLight = new THREE.DirectionalLight(cfg.bounceColor, cfg.bounceIntensity);
  bounceLight.position
    .set(-cfg.sunDirection.x, Math.max(0.38, cfg.sunDirection.y * 0.7), -cfg.sunDirection.z)
    .normalize()
    .multiplyScalar(32)
    .add(center);
  bounceLight.target.position.copy(center);
  rigGroup.add(bounceLight, bounceLight.target);

  // Warm architectural interior accent illumination
  if (cfg.interiorGlowIntensity > 0.1) {
    const interiorY = box.isEmpty() ? 2.1 : box.min.y + Math.min(2.4, size.y * 0.65);
    const p1 = new THREE.PointLight(
      '#FFC978',
      cfg.interiorGlowIntensity,
      Math.max(12, halfSpan * 1.4),
      1.55
    );
    p1.position.set(center.x, interiorY, center.z);
    rigGroup.add(p1);

    if (atmosphere === 'night' || atmosphere === 'sunset') {
      const spreadX = Math.max(2.0, size.x * 0.24);
      const spreadZ = Math.max(2.0, size.z * 0.24);
      const p2 = new THREE.PointLight('#FFC370', cfg.interiorGlowIntensity * 0.7, 16, 1.55);
      p2.position.set(center.x - spreadX, interiorY, center.z + spreadZ);
      const p3 = new THREE.PointLight('#FFD18C', cfg.interiorGlowIntensity * 0.7, 16, 1.55);
      p3.position.set(center.x + spreadX, interiorY, center.z - spreadZ);
      rigGroup.add(p2, p3);
    }
  }

  scene.add(rigGroup);

  const envRT = buildAtmospherePMREM(renderer, atmosphere);
  scene.environment = envRT.texture;
  scene.environmentIntensity = cfg.envIntensity;
  scene.background = new THREE.Color(cfg.horizonColor);
  scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
  renderer.toneMappingExposure = cfg.exposure;

  // Apply atmospheric sun + crisp 4K shadow frustum
  sunLight.color.set(cfg.sunColor);
  sunLight.intensity = cfg.sunIntensity;
  sunLight.castShadow = !isSoftwareGl;
  sunLight.position.copy(center).addScaledVector(cfg.sunDirection, 38);
  sunLight.target.position.copy(center);
  if (!sunLight.target.parent) scene.add(sunLight.target);
  sunLight.target.updateMatrixWorld();

  sunLight.shadow.camera.left = -halfSpan;
  sunLight.shadow.camera.right = halfSpan;
  sunLight.shadow.camera.top = halfSpan;
  sunLight.shadow.camera.bottom = -halfSpan;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 110;
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.shadow.radius = 1.5;
  sunLight.shadow.bias = -0.00015;
  sunLight.shadow.normalBias = 0.012;

  if (!isSoftwareGl && sunLight.shadow.mapSize.x < 4096) {
    sunLight.shadow.mapSize.set(4096, 4096);
    sunLight.shadow.map?.dispose();
    sunLight.shadow.map = null;
  }

  hemiLight.color.set(cfg.hemiSky);
  hemiLight.groundColor.set(cfg.hemiGround);
  hemiLight.intensity = cfg.hemiIntensity;

  return {
    restore: () => {
      for (const ml of mutedLights) ml.light.intensity = ml.intensity;
      for (const fl of modifiedFixtureLights) {
        fl.light.intensity = fl.intensity;
        fl.light.visible = fl.visible;
      }
      for (const h of hiddenLines) h.obj.visible = h.vis;
      for (const m of modifiedEmissives) {
        m.mat.emissive.copy(m.emissive);
        m.mat.emissiveIntensity = m.intensity;
      }

      scene.remove(rigGroup);
      skyDome.geometry.dispose();
      (skyDome.material as THREE.Material).dispose();
      if (groundMesh) {
        const gMat = groundMesh.material as THREE.MeshStandardMaterial;
        gMat.map?.dispose();
        gMat.bumpMap?.dispose();
        gMat.dispose();
        groundMesh.geometry.dispose();
      }
      envRT.dispose();

      scene.environment = prevEnv;
      scene.environmentIntensity = prevEnvInt;
      scene.fog = prevFog;
      scene.background = prevBg;
      renderer.toneMappingExposure = prevExposure;

      sunLight.color.copy(prevSunColor);
      sunLight.intensity = prevSunInt;
      sunLight.position.copy(prevSunPos);
      sunLight.castShadow = prevSunCast;
      sunLight.target.position.copy(prevSunTargetPos);
      sunLight.target.updateMatrixWorld();
      sunLight.shadow.camera.left = prevShadowBounds.left;
      sunLight.shadow.camera.right = prevShadowBounds.right;
      sunLight.shadow.camera.top = prevShadowBounds.top;
      sunLight.shadow.camera.bottom = prevShadowBounds.bottom;
      sunLight.shadow.camera.near = prevShadowBounds.near;
      sunLight.shadow.camera.far = prevShadowBounds.far;
      sunLight.shadow.camera.updateProjectionMatrix();
      sunLight.shadow.radius = prevShadowBounds.radius;
      sunLight.shadow.bias = prevShadowBounds.bias;
      sunLight.shadow.normalBias = prevShadowBounds.normalBias;
      if (
        sunLight.shadow.mapSize.x !== prevShadowMapSize.x ||
        sunLight.shadow.mapSize.y !== prevShadowMapSize.y
      ) {
        sunLight.shadow.mapSize.copy(prevShadowMapSize);
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
      }

      hemiLight.color.copy(prevHemiSky);
      hemiLight.groundColor.copy(prevHemiGnd);
      hemiLight.intensity = prevHemiInt;
    },
  };
}

/**
 * Renders a high-resolution photorealistic architectural frame using a non-MSAA
 * HalfFloat composer + capped-resolution GTAO contact shadows + bloom +
 * architectural clarity/color grade + ACES Filmic OutputPass + FXAA anti-aliasing.
 */
export function renderPhotorealisticHighRes(params: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  width: number;
  height: number;
  atmosphere: RenderAtmosphere;
  isSoftwareGl: boolean;
}): string {
  const { renderer, scene, camera, width, height, atmosphere, isSoftwareGl } = params;
  const cfg = getAtmosphereConfig(atmosphere);

  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);

  if (isSoftwareGl) {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  let renderTarget: THREE.WebGLRenderTarget | null = null;
  let composer: EffectComposer | null = null;
  let renderPass: RenderPass | null = null;
  let gtaoPass: GTAOPass | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let polishPass: ShaderPass | null = null;
  let vignettePass: ShaderPass | null = null;
  let outputPass: OutputPass | null = null;
  let fxaaPass: FXAAPass | null = null;

  try {
    // Use samples: 0 on HalfFloatType so 4K never exceeds MSAA framebuffer VRAM limits;
    // crisp edge anti-aliasing is applied by FXAAPass after OutputPass.
    renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 0,
    });

    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(1);
    composer.setSize(width, height);

    renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // Cap GTAO resolution at <= 1280x720 to keep 4K fast & stable while blending full-res contact AO
    const aoScale = Math.min(1, 1280 / width, 720 / height);
    const aoW = Math.max(256, Math.round(width * aoScale));
    const aoH = Math.max(144, Math.round(height * aoScale));
    gtaoPass = new GTAOPass(scene, camera, aoW, aoH);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.blendIntensity = atmosphere === 'studio' ? 0.72 : 0.92;
    gtaoPass.updateGtaoMaterial({
      radius: 0.85,
      distanceExponent: 1.55,
      thickness: 1.35,
      scale: 1.0,
      samples: 20,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 5,
      rings: 2,
      samples: 10,
    });
    composer.addPass(gtaoPass);
    // Restore capped AO buffer dimensions after EffectComposer.addPass calls setSize(width, height)
    gtaoPass.setSize(aoW, aoH);

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
      cfg.bloomStrength,
      0.36,
      0.92
    );
    composer.addPass(bloomPass);

    polishPass = new ShaderPass(ArchitecturalPolishShader);
    polishPass.uniforms['uResolution'].value.set(width, height);
    polishPass.uniforms['uSharpness'].value = cfg.sharpness;
    polishPass.uniforms['uContrast'].value = cfg.contrast;
    polishPass.uniforms['uVibrance'].value = cfg.vibrance;
    composer.addPass(polishPass);

    vignettePass = new ShaderPass(VignetteShader);
    vignettePass.uniforms['offset'].value = 1.12;
    vignettePass.uniforms['darkness'].value = 0.16;
    composer.addPass(vignettePass);

    outputPass = new OutputPass();
    composer.addPass(outputPass);

    fxaaPass = new FXAAPass();
    composer.addPass(fxaaPass);

    composer.render();
    return renderer.domElement.toDataURL('image/png');
  } catch {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  } finally {
    renderPass?.dispose();
    gtaoPass?.dispose();
    bloomPass?.dispose();
    polishPass?.dispose();
    vignettePass?.dispose();
    outputPass?.dispose();
    fxaaPass?.dispose();
    composer?.dispose();
    renderTarget?.dispose();
  }
}
