import { bootReactApp } from './boot/renderApp';

void bootReactApp('root', () => import('./App'));
