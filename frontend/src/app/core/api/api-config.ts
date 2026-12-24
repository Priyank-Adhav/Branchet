declare const __BRANCHET_API_BASE_URL__: string | undefined;

export const API_BASE_URL =
  typeof __BRANCHET_API_BASE_URL__ === 'string'
    ? __BRANCHET_API_BASE_URL__
    : 'http://localhost:8080';
