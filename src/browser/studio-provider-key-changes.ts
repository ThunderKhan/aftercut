// Local, content-free invalidation. Only a later picker open can check access.
const channelName = "aftercut:studio-provider-key-change:v1";

export function broadcastStudioProviderKeyChange() {
  if (typeof BroadcastChannel !== "function") return;
  try {
    const channel = new BroadcastChannel(channelName);
    channel.postMessage("changed");
    channel.close();
  } catch { /* Browser restrictions do not change the server's version check. */ }
}

export function subscribeStudioProviderKeyChanges(invalidate: () => void) {
  if (typeof BroadcastChannel !== "function") return () => {};
  try {
    const channel = new BroadcastChannel(channelName);
    channel.onmessage = (event: MessageEvent<unknown>) => { if (event.data === "changed") invalidate(); };
    return () => channel.close();
  } catch { return () => {}; }
}
