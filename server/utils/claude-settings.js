import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const SETTINGS_PATH = path.join(CLAUDE_DIR, 'settings.json');
const CREDENTIALS_PATH = path.join(CLAUDE_DIR, '.credentials.json');

/**
 * Reads and parses ~/.claude/settings.json.
 * Returns an empty object if the file is missing or unparseable.
 * @returns {Object}
 */
function getClaudeSettings() {
  try {
    if (!fs.existsSync(SETTINGS_PATH)) {
      return {};
    }
    const content = fs.readFileSync(SETTINGS_PATH, 'utf8');
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return {};
  } catch (error) {
    return {};
  }
}

/**
 * Returns the .env block from settings.
 * Returns an empty object if the block is missing.
 * @returns {Object}
 */
function getClaudeSettingsEnv() {
  const settings = getClaudeSettings();
  return (settings.env && typeof settings.env === 'object' && !Array.isArray(settings.env)) ? settings.env : {};
}

/**
 * Merges environment variables with specific precedence.
 * Precedence (highest first):
 * 1. guiOverrides
 * 2. settings.json .env block
 * 3. process.env (only keys not already set)
 * 4. .credentials.json fallback to ANTHROPIC_AUTH_TOKEN
 *
 * @param {Object} [options]
 * @param {Object} [options.guiOverrides] - GUI-managed values
 * @param {boolean} [options.skipCredentialsFallback] - Skip reading credentials file
 * @returns {Object}
 */
function resolveClaudeRuntimeEnv(options = {}) {
  const guiOverrides = (options && options.guiOverrides && typeof options.guiOverrides === 'object') ? options.guiOverrides : {};
  const skipCredentialsFallback = !!(options && options.skipCredentialsFallback);
  const settingsEnv = getClaudeSettingsEnv();
  const env = { ...guiOverrides };

  // Helper to set if not present
  const setIfMissing = (key, value) => {
    if (value !== undefined && value !== null && value !== '' && env[key] === undefined) {
      env[key] = value;
    }
  };

  // Merge settings.json env
  for (const [key, value] of Object.entries(settingsEnv)) {
    setIfMissing(key, value);
  }

  // Merge process.env
  for (const [key, value] of Object.entries(process.env)) {
    setIfMissing(key, value);
  }

  // Credentials fallback for ANTHROPIC_AUTH_TOKEN
  if (!skipCredentialsFallback && env.ANTHROPIC_AUTH_TOKEN === undefined) {
    try {
      if (fs.existsSync(CREDENTIALS_PATH)) {
        const credsContent = fs.readFileSync(CREDENTIALS_PATH, 'utf8');
        const creds = JSON.parse(credsContent);

        if (creds && typeof creds === 'object') {
          // Check for oauthToken or claudeAiOauth.accessToken
          let token = creds.oauthToken;
          if (!token && creds.claudeAiOauth && typeof creds.claudeAiOauth === 'object') {
            const oauth = creds.claudeAiOauth;
            const isExpired = oauth.expiresAt && Date.now() >= oauth.expiresAt;
            if (!isExpired) {
              token = oauth.accessToken;
            }
          }

          if (token) {
            env.ANTHROPIC_AUTH_TOKEN = token;
          }
        }
      }
    } catch (error) {
      // Ignore credentials errors
    }
  }

  // Filter out undefined/null values
  const result = {};
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined && value !== null) {
      result[key] = value;
    }
  }

  return result;
}

/**
 * Atomically merges updates into the .env block of ~/.claude/settings.json.
 * @param {Object} updates
 */
function writeClaudeSettingsEnv(updates) {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    return;
  }

  try {
    // Ensure .claude directory exists
    if (!fs.existsSync(CLAUDE_DIR)) {
      fs.mkdirSync(CLAUDE_DIR, { recursive: true });
    }

    const settings = getClaudeSettings();
    if (!settings.env || typeof settings.env !== 'object' || Array.isArray(settings.env)) {
      settings.env = {};
    }

    for (const [key, value] of Object.entries(updates)) {
      if (value === '' || value === null || value === undefined) {
        delete settings.env[key];
      } else {
        settings.env[key] = value;
      }
    }

    const tmpPath = `${SETTINGS_PATH}.${Math.random().toString(36).slice(2)}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(settings, null, 2), 'utf8');
    try {
      fs.renameSync(tmpPath, SETTINGS_PATH);
    } finally {
      try {
        if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      } catch (e) {
        // ignore cleanup errors
      }
    }
  } catch (error) {
    // Gracefully handle errors as requested: "don't throw"
    console.error('Error writing Claude settings:', error);
  }
}

export {
  getClaudeSettings,
  getClaudeSettingsEnv,
  resolveClaudeRuntimeEnv,
  writeClaudeSettingsEnv
};
