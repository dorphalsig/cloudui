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

/**
 * Fetches available Claude models from Anthropic API or returns fallback list
 * @returns {Promise<{models: Array<{id: string, name: string}>, fallback?: boolean}>}
 */
export async function getClaudeModels() {
  try {
    const env = resolveClaudeRuntimeEnv();
    const baseURL = env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com';
    new URL(baseURL); // Validate URL format
    if (!baseURL.startsWith('https:')) {
      throw new Error('ANTHROPIC_BASE_URL must use https: protocol');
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
        models: data.data.map(model => ({
          id: model.id,
          name: model.display_name || model.id
        }))
      };
    }

    throw new Error('Unexpected response format from Anthropic API');
  } catch (error) {
    console.error('Error fetching Claude models:', error.message);
    return {
      models: FALLBACK_MODELS,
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
