import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';
import { createClient } from '@/lib/supabase/server';
import { decryptSecret } from '@/lib/crypto';
import type { AIProvider } from '@/types/database';

export type AITaskTier = 'fast' | 'heavy';

// Hanya model yang teruji aktif (200 OK) di API
export const VERIFIED_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
] as const;

export const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_HEAVY_MODEL = 'gemini-3.6-flash';

export const OPENAI_FAST_MODEL = 'gpt-4o-mini';
export const OPENAI_HEAVY_MODEL = 'gpt-4o';

export interface ResolvedAIConfig {
  provider: AIProvider;
  model: string;
  fallbackModels: string[];
  apiKey: string;
  baseUrl?: string;
}

export async function resolveUserAIConfig(
  userId: string,
  tier: AITaskTier = 'fast'
): Promise<ResolvedAIConfig> {
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  const provider: AIProvider =
    settings?.ai_provider === 'openai' ? 'openai' : 'gemini';

  if (provider === 'openai') {
    const userOpenAIKey = decryptSecret(settings?.openai_api_key_enc);
    const fallbackOpenAIKey =
      process.env.OPENAI_API_KEY || process.env.OPENCODE_API_KEY || '';
    const apiKey = userOpenAIKey || fallbackOpenAIKey;

    if (!apiKey) {
      throw new Error(
        'API key OpenAI belum dikonfigurasi. Tambahkan di halaman Pengaturan atau gunakan provider Gemini.'
      );
    }

    const userModel = settings?.default_model;
    const isValidOpenAI =
      userModel?.startsWith('gpt-') || userModel?.startsWith('o');

    const model =
      tier === 'fast'
        ? OPENAI_FAST_MODEL
        : isValidOpenAI
        ? userModel!
        : OPENAI_HEAVY_MODEL;

    return {
      provider: 'openai',
      model,
      fallbackModels: tier === 'heavy' ? [OPENAI_FAST_MODEL] : [],
      apiKey,
      baseUrl: settings?.openai_base_url?.trim() || undefined,
    };
  }

  const userGeminiKey = decryptSecret(settings?.gemini_api_key_enc);
  const fallbackGeminiKey = process.env.GEMINI_API_KEY || '';
  const apiKey = userGeminiKey || fallbackGeminiKey;

  if (!apiKey) {
    throw new Error(
      'API key Gemini belum dikonfigurasi. Tambahkan di halaman Pengaturan atau .env.local.'
    );
  }

  const userModel = settings?.default_model;
  const isVerifiedGemini = (VERIFIED_GEMINI_MODELS as readonly string[]).includes(
    userModel || ''
  );

  const model =
    tier === 'fast'
      ? GEMINI_FAST_MODEL
      : isVerifiedGemini
      ? userModel!
      : GEMINI_HEAVY_MODEL;

  const fallbackModels =
    tier === 'heavy'
      ? ['gemini-3.5-flash', 'gemini-3.5-flash-lite'].filter((m) => m !== model)
      : ['gemini-3.5-flash'].filter((m) => m !== model);

  return {
    provider: 'gemini',
    model,
    fallbackModels,
    apiKey,
  };
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function* streamAIResponse(params: {
  config: ResolvedAIConfig;
  systemPrompt: string;
  messages: ChatTurn[];
  temperature?: number;
}): AsyncGenerator<string, void, unknown> {
  const { config, systemPrompt, messages, temperature = 0.45 } = params;

  if (config.provider === 'gemini') {
    const ai = new GoogleGenAI({ apiKey: config.apiKey });
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const modelsToTry = [config.model, ...config.fallbackModels];
    let lastErr: unknown = null;

    for (const modelName of modelsToTry) {
      try {
        const responseStream = await ai.models.generateContentStream({
          model: modelName,
          contents,
          config: {
            systemInstruction: systemPrompt,
            temperature,
          },
        });

        for await (const chunk of responseStream) {
          const text = chunk.text;
          if (text) yield text;
        }
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  }

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const isReasoningModel = config.model.startsWith('o');
  const stream = await client.chat.completions.create({
    model: config.model,
    stream: true,
    ...(isReasoningModel ? {} : { temperature }),
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    ],
  });

  for await (const part of stream) {
    const delta = part.choices?.[0]?.delta?.content;
    if (delta) {
      yield delta;
    }
  }
}

export async function streamTextWithAI(
  config: ResolvedAIConfig,
  systemPrompt: string,
  userPrompt: string,
  onDelta: (chunk: string) => void,
  temperature = 0.45
): Promise<string> {
  let full = '';
  for await (const chunk of streamAIResponse({
    config,
    systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
    temperature,
  })) {
    full += chunk;
    onDelta(chunk);
  }
  return full;
}

export async function generateTextWithAI(
  config: ResolvedAIConfig,
  systemPrompt: string,
  userPrompt: string,
  options?: { jsonMode?: boolean; temperature?: number }
): Promise<string> {
  const temperature = options?.temperature ?? 0.35;
  if (config.provider === 'gemini') {
    const ai = new GoogleGenAI({ apiKey: config.apiKey });
    const modelsToTry = [config.model, ...config.fallbackModels];
    let lastErr: unknown = null;

    for (const modelName of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          config: {
            systemInstruction: systemPrompt,
            temperature,
            ...(options?.jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        });
        return response.text || '';
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  }

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const isReasoningModel = config.model.startsWith('o');
  const completion = await client.chat.completions.create({
    model: config.model,
    ...(isReasoningModel ? {} : { temperature }),
    ...(options?.jsonMode && !isReasoningModel
      ? { response_format: { type: 'json_object' } }
      : {}),
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });
  return completion.choices?.[0]?.message?.content || '';
}

export function encodeSSE(payload: Record<string, unknown>): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}
