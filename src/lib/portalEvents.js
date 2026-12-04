const storageKey = 'nexa:portal-event:v1';
const eventName = 'nexa-portal-change';
const allowed = new Set(['SIGNED_IN', 'SIGNED_OUT', 'PROFILE_CHANGED', 'DATA_CHANGED']);
const seen = new Set();
const listeners = new Set();
let channel;
function receive(message) {
  if (
    !message ||
    !allowed.has(message.type) ||
    typeof message.id !== 'string' ||
    seen.has(message.id)
  )
    return;
  seen.add(message.id);
  if (seen.size > 100) seen.delete(seen.values().next().value);
  for (const listener of listeners) listener(message.type);
}
function onStorage(event) {
  if (event.key !== storageKey || !event.newValue) return;
  try {
    receive(JSON.parse(event.newValue));
  } catch {
    /* Ignore unrelated or invalid storage messages. */
  }
}
function onLocal(event) {
  receive(event.detail);
}
export function publishPortalEvent(type) {
  if (!allowed.has(type)) return;
  const message = { type, id: crypto.randomUUID() };
  if (type === 'DATA_CHANGED')
    window.dispatchEvent(new CustomEvent(eventName, { detail: message }));
  channel?.postMessage(message);
  try {
    localStorage.setItem(storageKey, JSON.stringify(message));
  } catch {
    /* Storage can be disabled. */
  }
}
export function subscribePortalEvents(listener) {
  if (!listeners.size) {
    window.addEventListener('storage', onStorage);
    window.addEventListener(eventName, onLocal);
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(storageKey);
      channel.onmessage = (event) => receive(event.data);
    }
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(eventName, onLocal);
      channel?.close();
      channel = undefined;
    }
  };
}
