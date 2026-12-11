import { completeOAuth, startOAuth } from './oauth.service.js';

export function startGoogleAuthentication() {
  return startOAuth('google');
}

export function completeGoogleAuthentication(currentUrl: URL) {
  return completeOAuth('google', currentUrl);
}