import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT =
  process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000;
const AI_HORDE_BASE = 'https://aihorde.net/api/v2';
const AI_HORDE_API_KEY = process.env.AI_HORDE_API_KEY || '0000000000';
const CLIENT_AGENT = 'FrankSketchStudio3D:1.0:render';

type RenderAtmosphere = 'daylight' | 'sunset' | 'studio' | 'night';
type AiStylePreset =
  | 'photoreal'
  | 'interior_warm'
  | 'architectural_editorial'
  | 'cinematic';
type AiFidelity = 'strict' | 'balanced' | 'creative';

interface HordeModelStatus {
  name: string;
  count: number;
  eta: number;
  queued: number;
  type: string;
}

const PREFERRED_PHOTOREAL_MODELS = [
  'Photon',
  'Realistic Vision',
  'Deliberate 3.0',
  'majicMIX realistic',
  'ICBINP - I Can\'t Believe It\'s Not Photography',
  'epiCRealism',
  'EpicRealism',
  'CyberRealistic',
  'AbsoluteReality',
  'Edge Of Realism',
];

let cachedModels: { timestamp: number; names: string[] } = {
  timestamp: 0,
  names: ['Photon', 'Deliberate 3.0', 'Realistic Vision'],
};

const geminiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

async function getFastOnlineModels(): Promise<string[]> {
  const now = Date.now();
  if (now - cachedModels.timestamp < 60_000 && cachedModels.names.length > 0) {
    return cachedModels.names;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`${AI_HORDE_BASE}/status/models?type=image`, {
      signal: controller.signal,
      headers: { 'Client-Agent': CLIENT_AGENT },
    });
    clearTimeout(timeout);

    if (!res.ok) return cachedModels.names;
    const all = (await res.json()) as HordeModelStatus[];

    // Only select fast SD 1.5 photorealistic models (exclude XL/Pony/Inpainting which trigger high kudos limits)
    const online = all.filter(
      (m) =>
        m.type === 'image' &&
        m.count > 0 &&
        !/\bxl\b|xl$|inpainting|pony|flux/i.test(m.name)
    );

    const candidates = online
      .filter((m) =>
        PREFERRED_PHOTOREAL_MODELS.some(
          (p) =>
            p.toLowerCase() === m.name.toLowerCase() ||
            m.name.toLowerCase().includes(p.toLowerCase())
        )
      )
      .sort((a, b) => a.eta - b.eta || b.count - a.count);

    const ranked = candidates.slice(0, 5).map((c) => c.name);
    if (ranked.length > 0) {
      cachedModels = { timestamp: now, names: ranked };
    }
  } catch {
    // Keep cached models on transient failure
  }

  return cachedModels.names;
}

function buildFallbackPrompt(
  atmosphere: RenderAtmosphere,
  stylePreset: AiStylePreset,
  customPrompt?: string
): string {
  const atmoDesc: Record<RenderAtmosphere, string> = {
    daylight:
      'bright natural daylight, soft crisp sunlight shadows, clear azure sky with delicate clouds, airy natural bounce light',
    sunset:
      'warm golden hour sunset light, long dramatic soft shadows, glowing warm interior lights, amber horizon sky',
    studio:
      'clean architectural daylight studio lighting, balanced softbox global illumination, neutral white architectural backdrop',
    night:
      'evening architectural photography, glowing warm 2700K interior chandeliers and LED recessed lights, deep twilight blue sky',
  };

  const styleDesc: Record<AiStylePreset, string> = {
    photoreal:
      'photorealistic architectural photography, V-Ray and Corona Renderer realism, natural wood grain, polished stone, realistic glass reflections, soft ambient occlusion, 35mm architectural lens, shot on full-frame DSLR',
    interior_warm:
      'luxury interior design magazine photography, Architectural Digest style, plush fabrics, warm indirect cove lighting, realistic oak floors, tactile plaster walls, crisp natural shadows',
    architectural_editorial:
      'modern architectural editorial photograph, ArchDaily feature, crisp vertical lines, natural concrete and timber textures, realistic landscaping foliage and lawn, balanced HDR lighting',
    cinematic:
      'cinematic architectural visualization, rich contrast, subtle volumetric light rays, lifelike materials and reflections, 8k UHD photorealistic detail',
  };

  const extra = customPrompt?.trim() ? `${customPrompt.trim().slice(0, 220)}, ` : '';
  return `${extra}${styleDesc[stylePreset]}, ${atmoDesc[atmosphere]}, preserving exact building layout, walls, windows, furniture and perspective`;
}

async function generateScenePromptWithGemini(params: {
  rawBase64: string;
  mimeType: string;
  atmosphere: RenderAtmosphere;
  stylePreset: AiStylePreset;
  customPrompt?: string;
}): Promise<{ prompt: string; usedGemini: boolean }> {
  const fallback = buildFallbackPrompt(
    params.atmosphere,
    params.stylePreset,
    params.customPrompt
  );

  if (!geminiClient) {
    return { prompt: fallback, usedGemini: false };
  }

  try {
    const atmosphereHint =
      params.atmosphere === 'night'
        ? 'nighttime twilight with warm interior and garden lights glowing'
        : params.atmosphere === 'sunset'
        ? 'golden hour sunset with warm sunlight and glowing interior lamps'
        : params.atmosphere === 'studio'
        ? 'clean bright architectural studio illumination'
        : 'natural sunlit daylight with soft shadows and clear sky';

    const styleHint =
      params.stylePreset === 'interior_warm'
        ? 'warm luxury interior design photography (Architectural Digest)'
        : params.stylePreset === 'architectural_editorial'
        ? 'crisp contemporary architectural editorial photography (ArchDaily)'
        : params.stylePreset === 'cinematic'
        ? 'cinematic realistic architectural photography'
        : 'ultra photorealistic architectural photograph';

    const userNote = params.customPrompt?.trim()
      ? `User architectural note: "${params.customPrompt.trim().slice(0, 200)}".`
      : '';

    const response = await geminiClient.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.rawBase64,
            },
          },
          {
            text:
              `Analyze this 3D architectural model viewport image. Write a concise comma-separated English image-to-image prompt (max 65 words) to transform it into a ${styleHint} under ${atmosphereHint}. ` +
              `Accurately describe ONLY the visible scene elements (interior/exterior, walls, floor material, glass windows, furniture, lighting fixtures, trees/shrubs, people if present) so the exact layout and geometry stay identical, upgrading every material to real photography with global illumination, soft shadows, and realistic reflections. ` +
              `${userNote} Return ONLY the prompt text, no quotes or markdown.`,
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const generated = response.text?.replace(/[\r\n]+/g, ' ').replace(/["`]/g, '').trim();
    if (generated && generated.length >= 20) {
      return { prompt: `${generated.slice(0, 460)}, ${atmosphereHint}, photorealistic architectural photography, sharp focus`, usedGemini: true };
    }
  } catch {
    // Gracefully fall back if Gemini free tier hits quota or network issue
  }

  return { prompt: fallback, usedGemini: false };
}

function isSafeRemoteImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return (
      host.endsWith('.r2.cloudflarestorage.com') ||
      host.endsWith('.aihorde.net') ||
      host === 'aihorde.net' ||
      host.endsWith('.stablehorde.net') ||
      host.endsWith('.amazonaws.com')
    );
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/ai-render/capabilities', async (_req: Request, res: Response) => {
    const models = await getFastOnlineModels();
    res.json({
      geminiVisionAvailable: Boolean(geminiClient),
      renderEngine: 'AI Horde + Gemini Vision (Gratuito)',
      activeModels: models,
    });
  });

  app.post('/api/ai-render/start', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        imageBase64?: unknown;
        width?: unknown;
        height?: unknown;
        atmosphere?: unknown;
        stylePreset?: unknown;
        fidelity?: unknown;
        customPrompt?: unknown;
        upscale?: unknown;
      };

      if (typeof body.imageBase64 !== 'string' || body.imageBase64.length < 32) {
        res.status(400).json({ error: 'Se requiere la captura base del modelo 3D.' });
        return;
      }

      let mimeType = 'image/webp';
      let rawBase64 = body.imageBase64.trim();
      const dataUrlMatch = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        rawBase64
      );
      if (dataUrlMatch) {
        mimeType = dataUrlMatch[1] === 'image/jpg' ? 'image/jpeg' : dataUrlMatch[1];
        rawBase64 = dataUrlMatch[2];
      } else if (!/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
        res.status(400).json({ error: 'Formato de imagen inválido.' });
        return;
      }

      const atmosphere: RenderAtmosphere =
        body.atmosphere === 'sunset' ||
        body.atmosphere === 'studio' ||
        body.atmosphere === 'night'
          ? body.atmosphere
          : 'daylight';

      const stylePreset: AiStylePreset =
        body.stylePreset === 'interior_warm' ||
        body.stylePreset === 'architectural_editorial' ||
        body.stylePreset === 'cinematic'
          ? body.stylePreset
          : 'photoreal';

      const fidelity: AiFidelity =
        body.fidelity === 'strict' || body.fidelity === 'creative'
          ? body.fidelity
          : 'balanced';

      const customPrompt =
        typeof body.customPrompt === 'string' ? body.customPrompt.slice(0, 260) : undefined;
      const enableUpscale = body.upscale !== false;

      // Snap dimensions to multiples of 64 within AI Horde free anonymous limit (<= 331,776 px)
      const rawW = typeof body.width === 'number' ? body.width : 704;
      const rawH = typeof body.height === 'number' ? body.height : 384;
      let width = Math.max(384, Math.min(768, Math.round(rawW / 64) * 64));
      let height = Math.max(320, Math.min(576, Math.round(rawH / 64) * 64));
      while (width * height > 328000 && width > 384) {
        width -= 64;
      }

      const denoisingStrength =
        fidelity === 'strict' ? 0.36 : fidelity === 'creative' ? 0.56 : 0.45;

      const [{ prompt, usedGemini }, models] = await Promise.all([
        generateScenePromptWithGemini({
          rawBase64,
          mimeType,
          atmosphere,
          stylePreset,
          customPrompt,
        }),
        getFastOnlineModels(),
      ]);

      const negativePrompt =
        'cartoon, anime, illustration, sketchup lines, wireframe, flat plastic shading, lowpoly, blurry, distorted walls, crooked windows, warped furniture, watermark, text, logo, oversaturated, uncanny faces';

      // Attempt up to 3 free-tier tiers if AI Horde enforces a tighter anonymous kudos work budget
      const attempts: Array<{
        w: number;
        h: number;
        steps: number;
        upscale: boolean;
      }> = [
        ...(enableUpscale
          ? [{ w: width, h: height, steps: 22, upscale: true }]
          : []),
        { w: Math.min(width, 640), h: height, steps: 20, upscale: false },
        { w: 576, h: 320, steps: 18, upscale: false },
      ];

      let lastStatus = 502;
      let lastMessage =
        'El motor de render IA gratuito está saturado en este momento. Inténtalo de nuevo en unos segundos.';
      let acceptedJobId: string | null = null;
      let finalW = width;
      let finalH = height;
      let finalUpscaled = false;

      for (const tier of attempts) {
        const payload: Record<string, unknown> = {
          prompt: `${prompt} ### ${negativePrompt}`,
          source_image: rawBase64,
          source_processing: 'img2img',
          models,
          r2: true,
          nsfw: false,
          censor_nsfw: true,
          params: {
            width: tier.w,
            height: tier.h,
            steps: tier.steps,
            cfg_scale: 6.5,
            sampler_name: 'k_euler_a',
            denoising_strength: denoisingStrength,
            n: 1,
            ...(tier.upscale ? { post_processing: ['RealESRGAN_x2plus'] } : {}),
          },
        };

        const hordeRes = await fetch(`${AI_HORDE_BASE}/generate/async`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: AI_HORDE_API_KEY,
            'Client-Agent': CLIENT_AGENT,
          },
          body: JSON.stringify(payload),
        });

        const hordeJson = (await hordeRes.json().catch(() => ({}))) as {
          id?: string;
          message?: string;
          rc?: string;
        };

        if (hordeRes.ok && hordeJson.id) {
          acceptedJobId = hordeJson.id;
          finalW = tier.w;
          finalH = tier.h;
          finalUpscaled = tier.upscale;
          break;
        }

        lastStatus = hordeRes.status;
        if (hordeJson.message) lastMessage = hordeJson.message;

        // Only fall back to lighter tier on KudosUpfront (403)
        if (hordeRes.status !== 403 && hordeJson.rc !== 'KudosUpfront') {
          break;
        }
      }

      if (!acceptedJobId) {
        res.status(lastStatus >= 400 ? lastStatus : 502).json({
          error: lastMessage,
        });
        return;
      }

      res.json({
        jobId: acceptedJobId,
        promptUsed: prompt,
        usedGemini,
        models,
        baseResolution: `${finalW}×${finalH}`,
        outputResolution: finalUpscaled
          ? `${finalW * 2}×${finalH * 2} IA`
          : `${finalW}×${finalH} IA`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error interno iniciando el render IA.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/ai-render/status/:id', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{4,80}$/.test(id)) {
      res.status(400).json({ error: 'Identificador de trabajo inválido.' });
      return;
    }

    try {
      const checkRes = await fetch(
        `${AI_HORDE_BASE}/generate/status/${encodeURIComponent(id)}`,
        {
          headers: { 'Client-Agent': CLIENT_AGENT },
        }
      );

      if (!checkRes.ok) {
        const errText = await checkRes.text().catch(() => '');
        res.status(checkRes.status).json({
          error: errText || 'No se pudo consultar el estado del render IA.',
        });
        return;
      }

      const statusData = (await checkRes.json()) as {
        done?: boolean;
        faulted?: boolean;
        wait_time?: number;
        queue_position?: number;
        processing?: number;
        finished?: number;
        is_possible?: boolean;
        generations?: Array<{ img?: string; model?: string }>;
      };

      if (statusData.faulted) {
        res.json({
          done: true,
          faulted: true,
          error: 'Un nodo gratuito falló al procesar el render. Puedes reintentar al instante.',
        });
        return;
      }

      if (statusData.is_possible === false) {
        res.json({
          done: true,
          faulted: true,
          error: 'No hay nodos GPU gratuitos disponibles para ese modelo en este instante.',
        });
        return;
      }

      if (statusData.done && statusData.generations && statusData.generations.length > 0) {
        const gen = statusData.generations[0];
        const imgRef = gen.img || '';
        let imageDataUrl: string | null = null;

        if (imgRef.startsWith('data:image/')) {
          imageDataUrl = imgRef;
        } else if (isSafeRemoteImageUrl(imgRef)) {
          const imgRes = await fetch(imgRef);
          if (imgRes.ok) {
            const contentType = imgRes.headers.get('content-type') || 'image/webp';
            const buf = Buffer.from(await imgRes.arrayBuffer());
            if (buf.byteLength > 0 && buf.byteLength <= 20 * 1024 * 1024) {
              imageDataUrl = `data:${contentType};base64,${buf.toString('base64')}`;
            }
          }
        } else if (/^[A-Za-z0-9+/=]{100,}$/.test(imgRef)) {
          imageDataUrl = `data:image/webp;base64,${imgRef}`;
        }

        if (!imageDataUrl) {
          res.json({
            done: true,
            faulted: true,
            error: 'No se pudo descargar la imagen generada por el motor gratuito.',
          });
          return;
        }

        res.json({
          done: true,
          faulted: false,
          queuePosition: 0,
          waitTime: 0,
          processing: 0,
          finished: statusData.finished ?? 1,
          modelUsed: gen.model || 'Photoreal AI',
          imageDataUrl,
        });
        return;
      }

      res.json({
        done: false,
        faulted: false,
        queuePosition: statusData.queue_position ?? 0,
        waitTime: statusData.wait_time ?? 15,
        processing: statusData.processing ?? 0,
        finished: statusData.finished ?? 0,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error consultando el motor IA.';
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build no encontrado. Ejecuta npm run build.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FRANKSKETCH STUDIO 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
