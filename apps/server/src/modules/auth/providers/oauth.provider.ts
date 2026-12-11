
import * as oidc from 'openid-client';

import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/app-error.js';

export type OAuthProvider = 'google' | 'microsoft';

const configurations = new Map<
  OAuthProvider,
  ReturnType<typeof oidc.discovery>
>();

function getProviderSettings(provider: OAuthProvider) {
  if (provider === 'google') {
    return {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      issuer: 'https://accounts.google.com',
      callbackUrl: env.GOOGLE_CALLBACK_URL,
    };
  }

  return {
    clientId: env.MICROSOFT_CLIENT_ID,
    clientSecret: env.MICROSOFT_CLIENT_SECRET,
    issuer: `https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/v2.0`,
    callbackUrl: env.MICROSOFT_CALLBACK_URL,
  };
}

/**
 * Retrieves the OpenID Connect configuration for a provider.
 *
 * Discovery is cached so we don't repeat it for every request.
 */
export async function getOAuthConfiguration(provider: OAuthProvider) {
  const settings = getProviderSettings(provider);

  if (!settings.clientId || !settings.clientSecret) {
    throw new AppError(
      `${provider} authentication is not configured.`,
      503,
    );
  }

  let configuration = configurations.get(provider);

  if (!configuration) {
    configuration = oidc.discovery(
      new URL(settings.issuer),
      settings.clientId,
      { client_secret: settings.clientSecret },
    );

    configurations.set(provider, configuration);
  }

  return configuration;
}

export function getOAuthCallbackUrl(provider: OAuthProvider): string {
  return getProviderSettings(provider).callbackUrl;
}
