const api = new URL(process.env.BRANCHET_API_BASE_URL);
if (api.protocol !== 'https:' || api.href !== api.origin + '/') {
  throw new Error('Set BRANCHET_API_BASE_URL to the HTTPS origin of the Branchet API.');
}

// Keep the session cookie on one host throughout the Google redirect and API calls.
const backendPaths = ['/api/:path*', '/oauth2/authorization/google', '/login/oauth2/code/google'];

export const config = {
  buildCommand: 'npm run build:vercel',
  outputDirectory: 'dist/frontend/browser',
  rewrites: [
    ...backendPaths.map(source => ({ source, destination: api.origin + source })),
    { source: '/(.*)', destination: '/index.html' },
  ],
};
