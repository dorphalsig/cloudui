import express from 'express';
import { resolveClaudeRuntimeEnv } from '../utils/claude-settings.js';

const router = express.Router();

const FALLBACK_MODELS = [
  { id: 'claude-opus-4-5', name: 'Claude Opus 4.5' },
  { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5' },
  { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
  { id: 'claude-opus-4-6', name: 'Claude Opus 4.6' },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6' },
];

function isPrivateIPv4(hostname) {
  const parts = hostname.split('.').map(part => Number.parseInt(part, 10));

  if (parts.length !== 4 || parts.some(part => Number.isNaN(part) || part < 0 || part > 255)) {
    return false;
  }

  return (
    parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
  );
}

function isAllowedInsecureHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || isPrivateIPv4(hostname);
}

function normalizeConfiguredClaudeModelId(modelId) {
  if (!modelId || typeof modelId !== 'string') {
    return null;
  }

  const trimmed = modelId.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.toLowerCase();
  const aliasMap = {
    opus: 'claude-opus-4-6',
    sonnet: 'claude-sonnet-4-6',
    haiku: 'claude-haiku-4-5',
    'opus-4.6': 'claude-opus-4-6',
    'sonnet-4.6': 'claude-sonnet-4-6',
    'haiku-4.5': 'claude-haiku-4-5',
  };

  if (aliasMap[normalized]) {
    return aliasMap[normalized];
  }

  if (normalized.startsWith('claude-')) {
    return normalized;
  }

  return null;
}

function mergeDefaultModels(models, env) {
  const merged = [...models];
  const seenIds = new Set(merged.map(model => model.id));
  const defaultModelIds = [
    env.ANTHROPIC_DEFAULT_OPUS_MODEL,
    env.ANTHROPIC_DEFAULT_SONNET_MODEL,
    env.ANTHROPIC_DEFAULT_HAIKU_MODEL,
  ]
    .map(normalizeConfiguredClaudeModelId)
    .filter(Boolean);

  for (const id of defaultModelIds) {
    if (!seenIds.has(id)) {
      merged.push({ id, name: id });
      seenIds.add(id);
    }
  }

  return merged;
}

/**
 * Fetches available Claude models from Anthropic API or returns fallback list
 * @returns {Promise<{models: Array<{id: string, name: string}>, fallback?: boolean}>}
 */
export async function getClaudeModels() {
  const env = resolveClaudeRuntimeEnv();

  try {
    const baseURL = env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com';
    const parsedBaseURL = new URL(baseURL);

    if (parsedBaseURL.protocol !== 'https:' && !(parsedBaseURL.protocol === 'http:' && isAllowedInsecureHost(parsedBaseURL.hostname))) {
      throw new Error('ANTHROPIC_BASE_URL must use https: protocol for non-local/private hosts');
    }

    const url = `${baseURL}/v1/models`;

    const headers = {
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json'
    };

    if (env.ANTHROPIC_API_KEY) {
      headers['x-api-key'] = env.ANTHROPIC_API_KEY;
    }

    if (env.ANTHROPIC_AUTH_TOKEN) {
      headers['Authorization'] = `Bearer ${env.ANTHROPIC_AUTH_TOKEN}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data && Array.isArray(data.data)) {
      return {
        models: mergeDefaultModels(
          data.data.map(model => ({
            id: model.id,
            name: model.display_name || model.id
          })),
          env,
        )
      };
    }

    throw new Error('Unexpected response format from Anthropic API');
  } catch (error) {
    console.error('Error fetching Claude models:', error.message);
    return {
      models: mergeDefaultModels(FALLBACK_MODELS, env),
      fallback: true
    };
  }
}

// GET /api/claude/models
router.get('/models', async (req, res) => {
  const result = await getClaudeModels();
  res.json(result);
});

export default router;
