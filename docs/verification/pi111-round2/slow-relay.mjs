// Disposable loopback fixture. Connect directly to RPC, not through the first-round buffering relay.
import { createServer, request } from 'node:http';
import { pathToFileURL } from 'node:url';

export function createSlowRelay(port) {
  const streams = new Set();
  return createServer((req, res) => {
    const control = /^\/control\/([\w.-]+)\/(pause|resume|state)$/.exec(req.url);
    if (req.method === 'POST' && control) {
      const [, id, action] = control;
      const states = [];
      for (const stream of streams) {
        if (stream.id !== id) continue;
        if (action !== 'state') {
          stream.paused = action === 'pause';
          stream.update();
        }
        states.push({ bytes: stream.bytes, paused: stream.paused, blocked: stream.blocked });
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify(states));
    }
    if (!req.url.startsWith('/internal/v1/')) return res.writeHead(404).end();
    const headers = { ...req.headers, host: `127.0.0.1:${port}` };
    delete headers.connection;
    const upstream = request({ hostname: '127.0.0.1', port, path: req.url, method: req.method, headers });
    upstream.on('error', () => {
      if (res.headersSent) res.destroy();
      else if (!res.destroyed) res.writeHead(502).end();
    });
    res.on('close', () => upstream.destroy());
    upstream.on('response', source => {
      const headers = { ...source.headers };
      for (const field of ['connection', 'keep-alive', 'transfer-encoding']) delete headers[field];
      res.writeHead(source.statusCode, headers);
      source.on('error', () => res.destroy());
      const id = /^\/internal\/v1\/api\/agent\/([\w.-]+)\/events(?:\?|$)/.exec(req.url)?.[1];
      if (!id || source.statusCode !== 200) return source.pipe(res);

      const stream = {
        id, bytes: 0, paused: false, blocked: false,
        update() {
          // A socket drain must not undo a manual hold (or vice versa).
          if (this.paused || this.blocked) source.pause();
          else source.resume();
        },
      };
      streams.add(stream);
      res.on('close', () => streams.delete(stream));
      res.on('drain', () => { stream.blocked = false; stream.update(); });
      source.on('data', chunk => {
        stream.bytes += chunk.length;
        if (!res.write(chunk)) {
          stream.blocked = true;
          stream.update();
        }
      });
      source.on('end', () => res.end());
      res.flushHeaders();
    });
    req.pipe(upstream);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createSlowRelay(8080).listen(8092, '127.0.0.1');
}
