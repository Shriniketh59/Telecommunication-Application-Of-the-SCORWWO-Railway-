const { EventEmitter } = require('events');

/**
 * In-process event bus for live admin updates (Server-Sent Events).
 * Payloads must never contain personal data (no mobile numbers, no descriptions).
 * For several API instances behind a load balancer, swap this for Redis pub/sub.
 */
const bus = new EventEmitter();
bus.setMaxListeners(500);

function publish(type, data = {}) {
  bus.emit('event', { type, data, at: new Date().toISOString() });
}

function subscribe(listener) {
  bus.on('event', listener);
  return () => bus.off('event', listener);
}

module.exports = { publish, subscribe };
