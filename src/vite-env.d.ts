/// <reference types="vite/client" />
declare const __APP_BASE__: string;
declare module '*.json' {
  const value: any;
  export default value;
}
