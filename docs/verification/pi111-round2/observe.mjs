// RPC-only preload: keep HTTP return values and scheduling intact, never log frame data.
import { ServerResponse } from 'node:http';
import { appendFileSync } from 'node:fs';
const original = ServerResponse.prototype.writeHead;
let serial = 0;
ServerResponse.prototype.writeHead = function (...args) {
  const result = original.apply(this, args);
  const match = /^\/internal\/v1\/api\/agent\/([\w.-]+)\/events(?:\?|$)/.exec(this.req?.url);
  if (!match || this.statusCode !== 200 || !String(args.at(-1)?.['content-type'] ?? this.getHeader('content-type')).includes('text/event-stream')) return result;
  const connection = `${process.pid}-${++serial}`;
  const record = (kind, fields) => appendFileSync('/tmp/r2-http.ndjson', JSON.stringify({
    connection, session: match[1], ms: performance.now(), at: Date.now(), kind,
    length: this.writableLength, hwm: this.writableHighWaterMark, need: this.writableNeedDrain,
    finished: this.writableFinished, ...fields,
  }) + '\n', { mode: 0o600 });
  record('open', { side: this.req.headers['user-agent'] === 'r2-observer', cursor: Number(this.req.headers['last-event-id'] ?? 0) });
  const { write, destroy } = this;
  this.write = function (chunk, ...rest) {
    const ok = write.call(this, chunk, ...rest);
    record('write', { ok, id: Number(/^id: (\d+)/.exec(chunk.slice(0, 64))?.[1] ?? 0), bytes: Buffer.byteLength(chunk) });
    return ok;
  };
  this.destroy = function (...rest) {
    const origin = new Error().stack.split('\n').flatMap(line => {
      const m = /at ([\w. ]+) \(.*\/dist\/routes\/events\.js:(\d+):\d+\)/.exec(line);
      return m ? [`${m[1]}:${m[2]}`] : [];
    });
    record('destroy', { origin });
    return destroy.apply(this, rest);
  };
  this.on('drain', () => record('drain'));
  this.on('close', () => record('close'));
  return result;
};
