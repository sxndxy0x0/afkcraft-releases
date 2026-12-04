const net = require('net');
const https = require('https');
const fs = require('fs');

const SOCKS5_SOURCES = [
  'https://api.proxyscrape.com/v2/?request=displayproxies&protocol=socks5&timeout=10000&country=all',
  'https://raw.githubusercontent.com/TheSpeedX/SOCKS-List/master/socks5.txt',
  'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt',
  'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt',
  'https://raw.githubusercontent.com/prxchk/proxy-list/main/socks5.txt',
  'https://raw.githubusercontent.com/zloi-user/hideip.me/main/socks5.txt',
  'https://raw.githubusercontent.com/roosterkid/openproxylist/main/SOCKS5_RAW.txt',
  'https://raw.githubusercontent.com/proxifly/free-proxy-list/main/proxies/protocols/socks5/data.txt',
  'https://raw.githubusercontent.com/vakhov/fresh-proxy-list/master/socks5.txt',
  'https://raw.githubusercontent.com/mmpx12/proxy-list/master/socks5.txt',
  'https://raw.githubusercontent.com/sunny9577/proxy-scraper/master/generated/socks5_proxies.txt',
  'https://raw.githubusercontent.com/r00tee/Proxy-List/main/Socks5.txt',
  'https://raw.githubusercontent.com/elliottophellia/yakumo/master/results/socks5/global/socks5_checked.txt',
  'https://raw.githubusercontent.com/dpangestuw/Free-Proxy/main/socks5_proxies.txt',
  'https://raw.githubusercontent.com/databay-labs/free-proxy-list/refs/heads/master/socks5.txt',
  'https://raw.githubusercontent.com/ClearProxy/checked-proxy-list/main/socks5/raw/all.txt',
  'https://raw.githubusercontent.com/Skillter/ProxyGather/master/proxies/working-proxies-socks5.txt',
  'https://raw.githubusercontent.com/iplocate/free-proxy-list/main/protocols/socks5.txt',
  'https://raw.githubusercontent.com/jetkai/proxy-list/main/online-proxies/txt/proxies-socks5.txt',
  'https://raw.githubusercontent.com/ErcinDedeoglu/proxies/main/proxies/socks5.txt',
  'https://raw.githubusercontent.com/MuRongPIG/Proxy-Master/main/socks5_checked.txt',
  'https://raw.githubusercontent.com/proxylist-to/proxy-list/main/socks5.txt',
  'https://raw.githubusercontent.com/ShiftyTR/Proxy-List/master/socks5.txt',
  'https://raw.githubusercontent.com/B4RC0DE-TM/proxy-list/main/SOCKS5.txt',
];

const HTTP_SOURCES = [
  'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt',
  'https://raw.githubusercontent.com/vakhov/fresh-proxy-list/master/http.txt',
  'https://raw.githubusercontent.com/ClearProxy/checked-proxy-list/main/http/raw/all.txt',
  'https://raw.githubusercontent.com/iplocate/free-proxy-list/main/protocols/http.txt',
];

const GEONODE_URLS = [
  'https://proxylist.geonode.com/api/proxy-list?protocols=socks5&limit=500&page=1&sort_by=lastChecked&sort_type=desc',
  'https://proxylist.geonode.com/api/proxy-list?protocols=socks5&limit=500&page=2&sort_by=lastChecked&sort_type=desc',
  'https://proxylist.geonode.com/api/proxy-list?protocols=socks5&limit=500&page=3&sort_by=lastChecked&sort_type=desc',
];

const EXISTING = [
  '68.71.243.14:4145','142.54.236.97:4145','107.181.168.145:4145','104.200.152.30:4145',
  '67.201.35.145:4145','68.71.241.33:4145','199.187.210.54:4145','142.54.231.38:4145',
  '216.105.130.131:4145','192.252.210.233:4145','192.111.139.162:4145','216.105.128.144:4145',
  '192.252.211.197:14921','192.111.135.18:18301','192.252.208.70:14282','199.66.182.232:4145',
  '199.66.183.251:4145','192.252.215.5:16137','199.66.183.226:4145','199.116.112.6:4145',
  '192.111.139.165:4145','198.8.94.174:39078','192.111.139.163:19404','98.175.31.222:4145',
  '98.188.47.132:4145','199.102.106.94:4145','206.220.175.2:4145','142.54.237.34:4145',
  '199.102.107.145:4145','142.54.235.9:4145','162.253.68.97:4145','199.116.114.11:4145',
  '68.71.245.206:4145','68.71.247.130:4145',
];

const TARGET_HOST = 'play.siamcraft.net';
const TARGET_PORT = 25565;

function fetchUrl(url) {
  return new Promise(resolve => {
    const req = https.get(url, { timeout: 10000, headers: { 'User-Agent': 'AFKCRAFT' } }, res => {
      if (res.statusCode !== 200) { res.resume(); return resolve(''); }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { if (body.length < 4 * 1024 * 1024) body += chunk; });
      res.on('end', () => resolve(body));
    });
    req.on('error', () => resolve(''));
    req.on('timeout', () => { req.destroy(); resolve(''); });
  });
}

function encodeVarInt(v) {
  const out = [];
  let val = v >>> 0;
  do {
    let b = val & 0x7f;
    val >>>= 7;
    if (val !== 0) b |= 0x80;
    out.push(b);
  } while (val !== 0);
  return Buffer.from(out);
}

const MC_HS_FRAME = (() => {
  const hostBuf = Buffer.from(TARGET_HOST, 'utf8');
  const portBuf = Buffer.alloc(2);
  portBuf.writeUInt16BE(TARGET_PORT, 0);
  const hsBody = Buffer.concat([
    Buffer.from([0x00]),
    encodeVarInt(777),
    encodeVarInt(hostBuf.length),
    hostBuf,
    portBuf,
    encodeVarInt(1),
  ]);
  return Buffer.concat([encodeVarInt(hsBody.length), hsBody]);
})();
const MC_STATUS_REQ = Buffer.from([0x01, 0x00]);

const SOCKS5_CONNECT_REQ = (() => {
  const h = Buffer.from(TARGET_HOST, 'utf8');
  const p = Buffer.alloc(2);
  p.writeUInt16BE(TARGET_PORT, 0);
  return Buffer.concat([Buffer.from([0x05, 0x01, 0x00, 0x03, h.length]), h, p]);
})();

function testSocks5Greeting(proxyStr, timeoutMs) {
  return new Promise(resolve => {
    const [host, portStr] = proxyStr.split(':');
    const port = Number(portStr);
    const t0 = Date.now();
    let finished = false;
    const s = net.connect({ host, port });
    const done = (ok) => {
      if (finished) return;
      finished = true;
      s.destroy();
      resolve({ proxy: proxyStr, host, ok, ms: Date.now() - t0 });
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    s.on('error', () => { clearTimeout(timer); done(false); });
    s.on('close', () => { clearTimeout(timer); done(false); });
    s.on('connect', () => s.write(Buffer.from([0x05, 0x01, 0x00])));
    s.on('data', d => {
      clearTimeout(timer);
      done(d.length >= 2 && d[0] === 0x05 && d[1] === 0x00);
    });
  });
}

function testMcSocks5(proxyStr, timeoutMs) {
  return new Promise(resolve => {
    const [host, portStr] = proxyStr.split(':');
    const port = Number(portStr);
    const t0 = Date.now();
    let stage = 0;
    let buf = Buffer.alloc(0);
    let finished = false;
    let statusTimer = null;
    const s = net.connect({ host, port });

    const done = (ok, reason) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (statusTimer) clearTimeout(statusTimer);
      s.destroy();
      resolve({ proxy: proxyStr, entry: proxyStr, kind: 'socks5', host, ok, ms: Date.now() - t0, reason });
    };

    const timer = setTimeout(() => done(false, 'timeout_s' + stage), timeoutMs);
    s.on('error', e => done(false, e.code || 'err'));
    s.on('close', () => done(false, 'closed_s' + stage));
    s.on('connect', () => s.write(Buffer.from([0x05, 0x01, 0x00])));
    s.on('data', chunk => {
      buf = Buffer.concat([buf, chunk]);
      if (stage === 0) {
        if (buf.length < 2) return;
        if (buf[0] !== 0x05 || buf[1] !== 0x00) return done(false, 'greeting');
        buf = buf.subarray(2);
        stage = 1;
        s.write(SOCKS5_CONNECT_REQ);
      }
      if (stage === 1) {
        if (buf.length < 4) return;
        if (buf[0] !== 0x05 || buf[1] !== 0x00) return done(false, 'connect_0x' + buf[1].toString(16));
        let need = 0;
        if (buf[3] === 0x01) need = 4 + 4 + 2;
        else if (buf[3] === 0x04) need = 4 + 16 + 2;
        else if (buf[3] === 0x03) {
          if (buf.length < 5) return;
          need = 4 + 1 + buf[4] + 2;
        } else return done(false, 'bad_atyp');
        if (buf.length < need) return;
        buf = buf.subarray(need);
        stage = 2;
        s.write(MC_HS_FRAME);
        statusTimer = setTimeout(() => { if (!finished) s.write(MC_STATUS_REQ); }, 80);
      }
      if (stage === 2) {
        const str = buf.toString('utf8');
        if (str.includes('"version"') && (str.includes('"players"') || str.includes('"description"'))) {
          return done(true, 'MC_OK');
        }
        if (buf.length > 65536) return done(false, 'non_mc');
      }
    });
  });
}

function testMcHttpConnect(proxyStr, timeoutMs) {
  return new Promise(resolve => {
    const [host, portStr] = proxyStr.split(':');
    const port = Number(portStr);
    const t0 = Date.now();
    let stage = 0;
    let buf = Buffer.alloc(0);
    let finished = false;
    let statusTimer = null;
    const s = net.connect({ host, port });

    const done = (ok, reason) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (statusTimer) clearTimeout(statusTimer);
      s.destroy();
      resolve({ proxy: proxyStr, entry: `http://${proxyStr}`, kind: 'http', host, ok, ms: Date.now() - t0, reason });
    };

    const timer = setTimeout(() => done(false, 'timeout'), timeoutMs);
    s.on('error', e => done(false, e.code || 'err'));
    s.on('close', () => done(false, 'closed'));
    s.on('connect', () => {
      s.write(`CONNECT ${TARGET_HOST}:${TARGET_PORT} HTTP/1.1\r\nHost: ${TARGET_HOST}:${TARGET_PORT}\r\nProxy-Connection: Keep-Alive\r\n\r\n`);
    });
    s.on('data', chunk => {
      buf = Buffer.concat([buf, chunk]);
      if (stage === 0) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) {
          if (buf.length > 4096) return done(false, 'hdr_big');
          return;
        }
        const firstLine = buf.subarray(0, idx).toString('utf8').split('\r\n')[0] || '';
        if (!firstLine.includes(' 200 ')) return done(false, 'http_reject');
        buf = buf.subarray(idx + 4);
        stage = 1;
        s.write(MC_HS_FRAME);
        statusTimer = setTimeout(() => { if (!finished) s.write(MC_STATUS_REQ); }, 80);
      }
      if (stage === 1) {
        const str = buf.toString('utf8');
        if (str.includes('"version"') && (str.includes('"players"') || str.includes('"description"'))) {
          return done(true, 'MC_OK');
        }
        if (buf.length > 65536) return done(false, 'non_mc');
      }
    });
  });
}

async function runPool(items, concurrency, fn, logEvery = 1000) {
  const results = [];
  let idx = 0;
  let doneCount = 0;
  const total = items.length;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < total) {
      const i = idx++;
      const res = await fn(items[i]);
      results.push(res);
      doneCount++;
      if (doneCount % logEvery === 0 || doneCount === total) {
        const okSoFar = results.filter(r => r.ok).length;
        process.stderr.write(`Progress: ${doneCount}/${total} (ok: ${okSoFar})\n`);
      }
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const [socksTexts, geoTexts, httpTexts] = await Promise.all([
    Promise.all(SOCKS5_SOURCES.map(fetchUrl)),
    Promise.all(GEONODE_URLS.map(fetchUrl)),
    Promise.all(HTTP_SOURCES.map(fetchUrl)),
  ]);

  const socksSet = new Set(EXISTING);
  const httpSet = new Set();
  const ipRegex = /\b(\d{1,3}(?:\.\d{1,3}){3}):(\d{2,5})\b/g;

  for (const txt of socksTexts) {
    let m;
    while ((m = ipRegex.exec(txt)) !== null) {
      const ip = m[1], port = Number(m[2]);
      if (port >= 1 && port <= 65535 && !ip.startsWith('127.') && !ip.startsWith('10.') && !ip.startsWith('192.168.') && !ip.startsWith('0.')) {
        socksSet.add(`${ip}:${port}`);
      }
    }
  }
  for (const txt of geoTexts) {
    try {
      for (const item of (JSON.parse(txt).data || [])) {
        if (item.ip && item.port) socksSet.add(`${item.ip}:${item.port}`);
      }
    } catch {}
  }
  for (const txt of httpTexts) {
    let m;
    while ((m = ipRegex.exec(txt)) !== null) {
      const ip = m[1], port = Number(m[2]);
      if (port >= 1 && port <= 65535 && !ip.startsWith('127.') && !ip.startsWith('10.') && !ip.startsWith('192.168.') && !ip.startsWith('0.')) {
        httpSet.add(`${ip}:${port}`);
      }
    }
  }

  const socksCandidates = Array.from(socksSet);
  const httpCandidates = Array.from(httpSet).slice(0, 6000);
  console.log(`SOCKS5 candidates: ${socksCandidates.length} | HTTP CONNECT candidates: ${httpCandidates.length}`);

  console.log('Step 1A: Fast SOCKS5 greeting filter (timeout 2500ms, concurrency 450)...');
  const s1 = await runPool(socksCandidates, 450, p => testSocks5Greeting(p, 2500), 3000);
  const liveSocks5 = s1.filter(r => r.ok).map(r => r.proxy);
  console.log(`Step 1A LIVE SOCKS5: ${liveSocks5.length} / ${socksCandidates.length}`);

  console.log('Step 2A: Real MC proto 777 Status Ping on ALL live SOCKS5 (timeout 8000ms, concurrency 20)...');
  const s2 = await runPool(liveSocks5, 20, p => testMcSocks5(p, 8000), 50);
  const s2Ok = s2.filter(r => r.ok);
  const failReasons = {};
  for (const r of s2.filter(x => !x.ok)) failReasons[r.reason] = (failReasons[r.reason] || 0) + 1;
  console.log(`Step 2A SOCKS5 MC PING OK: ${s2Ok.length} / ${liveSocks5.length}`, failReasons);

  console.log('Step 2B: Real MC proto 777 Status Ping on HTTP CONNECT proxies (timeout 4000ms, concurrency 250)...');
  const h2 = await runPool(httpCandidates, 250, p => testMcHttpConnect(p, 4000), 1000);
  const h2Ok = h2.filter(r => r.ok);
  console.log(`Step 2B HTTP CONNECT MC PING OK: ${h2Ok.length} / ${httpCandidates.length}`);

  // Wait 3s so server ping rate-limiter clears before stability re-check
  console.log('Waiting 3s before stability re-check...');
  await new Promise(r => setTimeout(r, 3000));

  const combined = [...s2Ok, ...h2Ok];
  console.log(`Step 3: Stability re-check on ${combined.length} survivors (timeout 8000ms, concurrency 15)...`);
  const s3 = await runPool(combined, 15, item =>
    item.kind === 'http' ? testMcHttpConnect(item.proxy, 8000) : testMcSocks5(item.proxy, 8000), 25);
  const s3Ok = s3.filter(r => r.ok).sort((a, b) => a.ms - b.ms);

  // Deduplicate by unique IP
  const seenHosts = new Set();
  const finalUnique = [];
  for (const r of s3Ok) {
    if (!seenHosts.has(r.host)) {
      seenHosts.add(r.host);
      finalUnique.push(r);
    }
  }

  console.log(`\n=== FINAL VERIFIED UNIQUE IPs (2x MC Status Ping OK): ${finalUnique.length} ===`);
  const outPath = process.argv[2] || 'verified_proxies_deep.json';
  const outObj = { updatedAt: new Date().toISOString(), count: finalUnique.length, proxies: finalUnique.map(x => x.entry) }; if (finalUnique.length >= 20) fs.writeFileSync(outPath, JSON.stringify(outObj, null, 2), 'utf8');
  console.log('Saved to', outPath);
  finalUnique.slice(0, 50).forEach((r, i) => {
    console.log(`  #${String(i + 1).padStart(3)} ${r.entry.padEnd(29)} ${r.ms}ms`);
  });
}

main().catch(e => { console.error(e); process.exit(1); });
