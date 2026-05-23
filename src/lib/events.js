import { EventEmitter } from 'events';

const globalEmitter = global.sseEmitter || new EventEmitter();
globalEmitter.setMaxListeners(100);

if (!global.sseEmitter) {
  global.sseEmitter = globalEmitter;
}

export default globalEmitter;
