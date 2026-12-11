import {
  AiRenderFidelity,
  AiRenderStylePreset,
  RenderAtmosphere,
} from '../types/cad';

export interface AiRenderProgress {
  stage: 'analyzing' | 'queued' | 'processing' | 'upscaling' | 'done';
  message: string;
  queuePosition?: number;
  waitTime?: number;
  models?: string[];
}

export interface AiRenderResult {
  imageDataUrl: string;
  modelUsed: string;
  outputResolution: string;
  promptUsed: string;
  usedGemini: boolean;
}

export async function downscaleImageForFreeAi(
  dataUrl: string
): Promise<{ webpDataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const aspect = img.width > 0 && img.height > 0 ? img.width / img.height : 16 / 9;
      let width = 704;
      let height = Math.round(width / aspect / 64) * 64;
      height = Math.max(320, Math.min(576, height));

      while (width * height > 328000 && width > 384) {
        width -= 64;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('No se pudo preparar el lienzo para el motor IA.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const webpDataUrl = canvas.toDataURL('image/webp', 0.9);
      resolve({ webpDataUrl, width, height });
    };
    img.onerror = () => reject(new Error('No se pudo leer la captura base del render.'));
    img.src = dataUrl;
  });
}

export async function runFreeAiPhotorealRender(params: {
  baseImageDataUrl: string;
  atmosphere: RenderAtmosphere;
  stylePreset: AiRenderStylePreset;
  fidelity: AiRenderFidelity;
  customPrompt?: string;
  upscale?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: AiRenderProgress) => void;
}): Promise<AiRenderResult> {
  const {
    baseImageDataUrl,
    atmosphere,
    stylePreset,
    fidelity,
    customPrompt,
    upscale = true,
    signal,
    onProgress,
  } = params;

  onProgress?.({
    stage: 'analyzing',
    message: 'Analizando escena 3D con Gemini Vision gratuita...',
  });

  const { webpDataUrl, width, height } = await downscaleImageForFreeAi(baseImageDataUrl);

  const startRes = await fetch('/api/ai-render/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      imageBase64: webpDataUrl,
      width,
      height,
      atmosphere,
      stylePreset,
      fidelity,
      customPrompt,
      upscale,
    }),
  });

  const startData = (await startRes.json().catch(() => ({}))) as {
    jobId?: string;
    promptUsed?: string;
    usedGemini?: boolean;
    models?: string[];
    outputResolution?: string;
    error?: string;
  };

  if (!startRes.ok || !startData.jobId) {
    throw new Error(
      startData.error || 'No se pudo iniciar el renderizado en el motor IA gratuito.'
    );
  }

  const jobId = startData.jobId;
  const models = startData.models ?? [];
  const promptUsed = startData.promptUsed ?? '';
  const usedGemini = Boolean(startData.usedGemini);
  const outputResolution = startData.outputResolution ?? '1408×768 IA';

  onProgress?.({
    stage: 'queued',
    message: 'Render enviado a nodos GPU gratuitos...',
    models,
  });

  const startedAt = Date.now();
  const maxDurationMs = 180_000;

  while (Date.now() - startedAt < maxDurationMs) {
    if (signal?.aborted) {
      throw new Error('Renderizado IA cancelado.');
    }

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => resolve(), 2200);
      signal?.addEventListener(
        'abort',
        () => {
          window.clearTimeout(timer);
          reject(new Error('Renderizado IA cancelado.'));
        },
        { once: true }
      );
    });

    const statusRes = await fetch(`/api/ai-render/status/${encodeURIComponent(jobId)}`, {
      signal,
    });
    const statusJson = (await statusRes.json().catch(() => ({}))) as {
      done?: boolean;
      faulted?: boolean;
      queuePosition?: number;
      waitTime?: number;
      processing?: number;
      finished?: number;
      modelUsed?: string;
      imageDataUrl?: string;
      error?: string;
    };

    if (!statusRes.ok) {
      throw new Error(statusJson.error || 'Error consultando el motor IA gratuito.');
    }

    if (statusJson.faulted) {
      throw new Error(
        statusJson.error || 'El motor IA gratuito tuvo un fallo temporal. Intenta de nuevo.'
      );
    }

    if (statusJson.done && statusJson.imageDataUrl) {
      onProgress?.({
        stage: 'done',
        message: 'Render fotorealista IA completado.',
        models,
      });
      return {
        imageDataUrl: statusJson.imageDataUrl,
        modelUsed: statusJson.modelUsed || models[0] || 'Photoreal AI',
        outputResolution,
        promptUsed,
        usedGemini,
      };
    }

    const qPos = statusJson.queuePosition ?? 0;
    const wait = statusJson.waitTime ?? 12;
    const processing = statusJson.processing ?? 0;

    onProgress?.({
      stage: processing > 0 ? 'processing' : 'queued',
      queuePosition: qPos,
      waitTime: wait,
      models,
      message:
        processing > 0
          ? `Renderizando fotografía con IA y escalado 2×... (~${wait}s)`
          : qPos > 0
          ? `En cola gratuita (posición #${qPos}, ~${wait}s)...`
          : `Procesando en GPU gratuita (~${wait}s)...`,
    });
  }

  throw new Error(
    'El tiempo de espera del motor IA gratuito expiró. Prueba de nuevo o usa Render PBR Local.'
  );
}
