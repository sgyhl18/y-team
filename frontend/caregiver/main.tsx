import { bootReactApp } from '../boot/renderApp';

void bootReactApp('caregiver-root', () => import('./App'));
