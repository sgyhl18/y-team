import { bootReactApp } from '../boot/renderApp';

void bootReactApp('doctor-root', () => import('./App'));
