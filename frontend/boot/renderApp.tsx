import React from 'react';
import ReactDOM from 'react-dom/client';

type Loader = () => Promise<{ default: React.ComponentType }>;

let listenersInstalled = false;

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  if (typeof error === 'string') {
    return error;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function showFatal(root: HTMLElement, title: string, error: unknown) {
  const message = formatError(error);
  console.error(title, error);
  ReactDOM.createRoot(root).render(
    <div style={{ minHeight: '100vh', background: '#f8fafc', color: '#0f172a', padding: '24px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
      <h1 style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: 700 }}>Frontend boot failed</h1>
      <p style={{ margin: '0 0 12px', fontSize: '14px' }}>{title}</p>
      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '13px', lineHeight: 1.5 }}>{message}</pre>
    </div>
  );
}

function installGlobalListeners(root: HTMLElement) {
  if (listenersInstalled) return;
  listenersInstalled = true;

  window.addEventListener('error', (event) => {
    showFatal(root, 'Unhandled window error', event.error ?? event.message);
  });

  window.addEventListener('unhandledrejection', (event) => {
    showFatal(root, 'Unhandled promise rejection', event.reason);
  });
}

export async function bootReactApp(rootId: string, loadApp: Loader) {
  const root = document.getElementById(rootId);
  if (!root) {
    throw new Error(`No #${rootId} element`);
  }

  installGlobalListeners(root);

  try {
    const { default: App } = await loadApp();
    ReactDOM.createRoot(root).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  } catch (error) {
    showFatal(root, 'Failed while importing or rendering the application root', error);
  }
}
