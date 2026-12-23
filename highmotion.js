/*
 * Optional, local high-motion streaming integration.
 * Licensed Apache-2.0. External streaming applications remain separate.
 */
'use strict';
const http = require('http');
const WebSocket = require('ws');
const PREFIX = '/highmotion';
const MAX_HTTP = 24, MAX_STREAMS = 2, MAX_BUFFER = 4 * 1024 * 1024;

exports.install = function (app, web, domain, authorize) {
    const c = domain.highmotiondesktop;
    if (!c || domain.id !== '' || !Number.isInteger(c.port) || c.port < 1 || c.port > 65535 ||
        !Array.isArray(c.nodeids) || c.nodeids.length !== 1 || typeof c.owner !== 'string' ||
        typeof c.moonlightaccount !== 'string' || !/^[\x20-\x7e]{1,128}$/.test(c.moonlightaccount) ||
        !/^x-mesh-high-motion-[a-f0-9]{64}$/.test(c.headername || '') || domain.userconsentflags || domain.sessionrecording) return false;

    let httpCount = 0, wsCount = 0;
    const target = '127.0.0.1';
    function pathFor(req, ws) {
        const u = new URL(req.originalUrl || req.url, 'http://localhost');
        if (ws) return PREFIX + '/api/host/stream/web_socket' + u.search;
        if (u.pathname !== PREFIX && !u.pathname.startsWith(PREFIX + '/')) return null;
        return u.pathname + u.search;
    }
    function headersFor(req) {
        const out = { 'host': req.headers.host || ('127.0.0.1:' + c.port) };
        for (const name of ['accept', 'content-type', 'content-length', 'range', 'if-none-match', 'if-modified-since', 'user-agent', 'origin']) {
            if (req.headers[name] != null) out[name] = req.headers[name];
        }
        // Never trust or relay a browser-supplied identity header, or a MeshCentral session cookie.
        out[c.headername] = c.moonlightaccount;
        out['x-forwarded-proto'] = 'https';
        return out;
    }
    function allowed(req, cb) { authorize(req, c.owner, c.nodeids[0], cb); }

    // Existing MeshCentral session is checked before any request reaches the local streamer.
    app.ws(PREFIX + '/api/host/stream/web_socket', function (client, req) {
        if (!req.headers.origin || wsCount >= MAX_STREAMS) { client.close(1008); return; }
        allowed(req, function (ok) {
            if (!ok || wsCount >= MAX_STREAMS || client.readyState !== WebSocket.OPEN) { client.close(1008); return; }
            wsCount++;
            let closed = false, pending = [], pendingSize = 0;
            const upstream = new WebSocket('ws://' + target + ':' + c.port + pathFor(req, true), {
                headers: headersFor(req), handshakeTimeout: 10000, maxPayload: 16 * 1024 * 1024, perMessageDeflate: false
            });
            const check = setInterval(function () { allowed(req, function (ok) { if (!ok) close(); }); }, 10000);
            function close() {
                if (closed) return;
                closed = true; clearInterval(check); wsCount--;
                pending = []; pendingSize = 0;
                try { client.close(); } catch (ex) { }
                try { upstream.terminate(); } catch (ex) { }
            }
            function send(dest, data, binary) {
                if (dest.readyState !== WebSocket.OPEN || dest.bufferedAmount > MAX_BUFFER) { close(); return; }
                dest.send(data, { binary: binary }, function (err) { if (err) close(); });
            }
            client.on('message', function (data, binary) {
                if (upstream.readyState === WebSocket.CONNECTING) {
                    pendingSize += data.length;
                    if (pendingSize > 256 * 1024 || pending.length >= 32) { close(); return; }
                    pending.push([data, binary]);
                } else send(upstream, data, binary);
            });
            upstream.on('open', function () { for (const m of pending) send(upstream, m[0], m[1]); pending = []; pendingSize = 0; });
            upstream.on('message', function (data, binary) { send(client, data, binary); });
            client.on('close', close); client.on('error', close);
            upstream.on('close', close); upstream.on('error', close);
        });
    });
    app.use(PREFIX, function (req, res) {
        if (req.headers.upgrade || !['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'].includes(req.method)) { res.sendStatus(405); return; }
        if (!['GET','HEAD'].includes(req.method) && !req.headers.origin) { res.sendStatus(403); return; }
        allowed(req, function (ok) {
            if (!ok) { res.sendStatus(404); return; }
            if (httpCount >= MAX_HTTP) { res.sendStatus(429); return; }
            const path = pathFor(req, false); if (!path) { res.sendStatus(404); return; }
            if (path === PREFIX) { res.redirect(PREFIX + '/'); return; }
            httpCount++;
            const upstream = http.request({ hostname: target, port: c.port, method: req.method, path: path, headers: headersFor(req), timeout: 30000 }, function (remote) {
                res.statusCode = remote.statusCode || 502;
                // Keep the app on this origin and never copy back upstream login cookies.
                for (const name of ['content-type','content-length','content-encoding','content-disposition','etag','last-modified','accept-ranges','content-range']) {
                    if (remote.headers[name] != null) res.setHeader(name, remote.headers[name]);
                }
                if (remote.headers.location) {
                    if (typeof remote.headers.location !== 'string' || !remote.headers.location.startsWith(PREFIX + '/')) { remote.destroy(); res.sendStatus(502); return; }
                    res.setHeader('Location', remote.headers.location);
                }
                res.setHeader('Cache-Control', 'no-store');
                res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' wss:; worker-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'");
                res.setHeader('X-Frame-Options', 'SAMEORIGIN');
                remote.pipe(res);
            });
            let finished = false;
            function done() { if (finished) return; finished = true; httpCount--; }
            res.on('finish', done); res.on('close', function () { upstream.destroy(); done(); });
            upstream.on('timeout', function () { upstream.destroy(new Error('upstream timeout')); });
            upstream.on('error', function () { if (!res.headersSent) res.sendStatus(502); else res.destroy(); done(); });
            req.pipe(upstream);
        });
    });
    return true;
};
