import { completeOAuth, startOAuth } from './oauth.service.js';

export function startMicrosoftAuthentication() {
  return startOAuth('microsoft');
}

export function completeMicrosoftAuthentication(currentUrl: URL) {
  return completeOAuth('microsoft', currentUrl);
}
