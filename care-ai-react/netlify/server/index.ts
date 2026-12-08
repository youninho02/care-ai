import { getContext } from '@netlify/server';
import { app, checkBackendReadiness, configureBackgroundWork } from '../../server.ts';

configureBackgroundWork(() => {
  const context = getContext();
  return work => context.waitUntil(work);
});
await checkBackendReadiness();

export default app;
export const config = { path: '/api/*', region: 'fra', scale: { min: 0, max: 1 } };
