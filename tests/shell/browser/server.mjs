// PLT-W1-62 — the harness server.
//
// It serves the built harness and the platform endpoints the harness talks to. The endpoints
// are deliberately small but they are *real*: the session really expires, the host really
// becomes unreachable, and the conformance run proves how the *shell* reacts to that. The
// platform's own behaviour is another job's suite.

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

/**
 * Starts the harness server.
 *
 * @param {string} harnessDir the directory the built harness lives in
 * @param {number} port the port to listen on
 * @returns {Promise<{url: string, close: () => Promise<void>}>} the server handle
 */
export function startHarnessServer(harnessDir, port) {
  // The server's own state: the session the platform holds and whether the host is reachable.
  const state = { session: 'valid', outage: false };

  const readBody = (request) =>
    new Promise((resolve) => {
      let raw = '';
      request.on('data', (chunk) => {
        raw += chunk;
      });
      request.on('end', () => {
        try {
          resolve(raw.length === 0 ? {} : JSON.parse(raw));
        } catch {
          resolve({});
        }
      });
    });

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const path = url.pathname;

    if (path === '/api/platform/health') {
      // The host is really gone: the connection is destroyed, so the client's fetch fails at
      // the network level instead of receiving a polite error status.
      if (state.outage) {
        request.socket.destroy();
        return;
      }
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ status: 'ok' }));
      return;
    }

    if (path === '/api/platform/session') {
      if (request.method === 'POST') {
        readBody(request).then((body) => {
          if (typeof body.state === 'string') state.session = body.state;
          response.writeHead(200, { 'content-type': 'application/json' });
          response.end(JSON.stringify({ state: state.session }));
        });
        return;
      }
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ state: state.session }));
      return;
    }

    if (path === '/api/platform/outage') {
      readBody(request).then((body) => {
        state.outage = body.active === true;
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ outage: state.outage }));
      });
      return;
    }

    if (path === '/api/platform/orders') {
      if (state.session === 'expired') {
        response.writeHead(401, {
          'content-type': 'application/problem+json',
          'www-authenticate': 'Session realm="ottili"',
        });
        response.end(
          JSON.stringify({
            type: 'https://ottili.example/problems/session-expired',
            title: 'Session expired',
            status: 401,
            code: 'auth.session_expired',
          }),
        );
        return;
      }
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ orders: [{ id: 'o_4711' }, { id: 'o_4712' }] }));
      return;
    }

    if (path === '/login') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(
        '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Anmeldung</title></head>' +
          '<body><main><h1>Anmeldung</h1><p data-harness-region="login">Bitte erneut anmelden.</p></main></body></html>',
      );
      return;
    }

    const relative = path === '/' ? 'index.html' : normalize(path).replace(/^(\.\.[/\\])+/, '').replace(/^\//, '');
    const file = join(harnessDir, relative);
    if (!file.startsWith(harnessDir) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('not found');
      return;
    }
    response.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    createReadStream(file).pipe(response);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((done) => {
            server.closeAllConnections?.();
            server.close(() => done());
          }),
      });
    });
  });
}
