/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_NOMINATIM_EMAIL?: string;
  readonly VITE_NODE_ENV?: string;
  readonly VITE_ENABLE_MFA?: string;
  readonly VITE_ENABLE_ANALYTICS?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_APP_VERSION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
