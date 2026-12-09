// Host half of @beckchiang/dsh-energy-skin.
//
// The skin itself lives in the browser page (client.js). This half exists so the
// bundle loads cleanly and the client bundle has a name to hang off: no routes,
// no services, no storage. It never registers a settings section — turning the
// skin on/off and picking a power mode belongs to @beckchiang/dsh-skin-manager,
// and without the manager the client half runs standalone on its own key.
export const name = '@beckchiang/dsh-energy-skin';

export const inject = [];

export function apply(ctx) {
  try {
    ctx?.logger?.info?.('energy-skin loaded (client-only)');
  } catch (_) {
    // 日志不可用不影响加载
  }
}
