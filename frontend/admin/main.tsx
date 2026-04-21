import { bootReactApp } from '../boot/renderApp';

void bootReactApp('admin-root', () => import('./App'));
