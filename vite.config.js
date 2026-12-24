import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = resolve(import.meta.dirname, 'src');
const googleServicesPath = resolve(import.meta.dirname, 'android', 'app', 'google-services.json');
let googleWebClientId = '';

if (existsSync(googleServicesPath)) {
  const googleServices = JSON.parse(readFileSync(googleServicesPath, 'utf8'));
  const webOAuthClient = (googleServices.client ?? [])
    .flatMap(client => client.oauth_client ?? [])
    .find(client => client.client_type === 3);
  googleWebClientId = webOAuthClient?.client_id ?? '';
}

export default defineConfig({
  root,
  envDir: resolve(import.meta.dirname),
  base: './',
  define: {
    'import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID': JSON.stringify(googleWebClientId),
  },
  build: {
    outDir: resolve(import.meta.dirname, 'www'),
    emptyOutDir: true,
  },
});
