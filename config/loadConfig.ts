import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export interface AppConfig {
  baseUrl: string;
  username: string;
  password: string;
  /** Record ID of the test account used for the Consent Capture flow. */
  accountId: string;
  /** Display name of that account (for "select an account" navigation/asserts). */
  accountName: string;
}

/**
 * Loads credentials from `config/config.properties` — a plain Java-style
 * `.properties` file (key=value, `#` comments). This keeps secrets out of the
 * source code and out of git, while staying simple and familiar.
 *
 * NOTE: a properties file is convenient but NOT highly secure (it's plaintext
 * on disk). For real/shared environments prefer a secrets manager or CI
 * environment variables. It's fine for local learning and demos.
 */
export function loadConfig(): AppConfig {
  const path = resolve(here, 'config.properties');

  let raw: string;
  try {
    raw = readFileSync(path, 'utf-8');
  } catch {
    throw new Error(
      `Missing config/config.properties. Copy config/config.properties.example ` +
        `to config/config.properties and fill in your Veeva credentials.`,
    );
  }

  const props: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    props[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }

  const config: AppConfig = {
    baseUrl: props['veeva.baseUrl'] ?? 'https://login.veevavault.com/auth/login',
    username: props['veeva.username'] ?? '',
    password: props['veeva.password'] ?? '',
    accountId: props['veeva.accountId'] ?? '',
    accountName: props['veeva.accountName'] ?? '',
  };

  if (!config.username || !config.password) {
    throw new Error('veeva.username and veeva.password must be set in config/config.properties');
  }

  return config;
}
