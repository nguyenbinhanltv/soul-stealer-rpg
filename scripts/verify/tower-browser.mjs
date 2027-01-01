/** Run the functional checks in full Chromium when available. On hosts without a GPU,
 * allow Chromium to fall back to SwiftShader. Performance checks select the renderer explicitly. */
import { chromium } from 'playwright';

export function launchTowerBrowser() {
  const executablePath = process.env.CHROMIUM;
  return chromium.launch({
    ...(executablePath ? { executablePath } : { channel: 'chromium' }),
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  });
}
