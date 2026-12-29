import React from 'react';
import { hydrateRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const base = typeof __APP_BASE__ !== 'undefined' ? __APP_BASE__ : '/';
const container = document.getElementById('root')!;
hydrateRoot(
  container,
  <React.StrictMode>
    <App base={base} initialPath={window.location.pathname} fromWindow />
  </React.StrictMode>,
);
