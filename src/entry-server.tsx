import React from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';

export function render(path: string, base: string): string {
  return renderToString(
    <React.StrictMode>
      <App base={base} initialPath={path} />
    </React.StrictMode>,
  );
}
