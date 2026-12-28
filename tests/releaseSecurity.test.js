import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { makeNotebookSanitizer } from '../src/utils/notebookSanitizer.js';
import guards from '../server/securityGuards.cjs';

test('API limiter isolates trusted keys, ignores spoofed forwarding headers, and expires', () => {
  let time = 0;
  const limiter = guards.createRequestLimiter({ limit: 2, windowMs: 10000, maxKeys: 2, now: () => time, keyOf: req => req.ip });
  const call = (ip, spoof = '') => {
    let status = 200, retry;
    limiter({ ip, headers: { 'x-forwarded-for': spoof } }, {
      set(k,v) { if (k === 'Retry-After') retry = v; },
      status(n) { status = n; return this; }, json() {}
    }, () => {});
    return { status, retry };
  };
  assert.equal(call('a').status, 200);
  assert.equal(call('a', 'fake').status, 200);
  time = 4000;
  assert.deepEqual(call('a', 'other'), { status: 429, retry: '6' });
  assert.equal(call('b').status, 200);
  assert.equal(call('c').status, 429);
  time = 15000;
  assert.equal(call('c').status, 200);
});

test('notebook sanitizer blocks active content while preserving ordinary notebook formatting', () => {
  const window = new JSDOM('').window;
  const sanitize = makeNotebookSanitizer(window);
  const html = sanitize('<h1>Notes</h1><b>Bold</b><table><tr><td>Cell</td></tr></table><font color="#123456">Ink</font><img src="data:image/png;base64,AAAA" width="100"><span contenteditable="true" style="font-family: Caveat; color: red">Sticky</span><a href="https://example.com">Link</a><img src=x onerror=alert(1)><script>alert(1)</script><a href="java&#x73;cript:alert(1)">Bad</a><iframe srcdoc="script"></iframe><svg onload=alert(1)><animate attributeName="href" to="javascript:alert(1)"></animate></svg><span style="background:url(https://evil.invalid)">CSS</span>');
  const doc = new JSDOM(html).window.document;
  assert.equal(doc.querySelectorAll('script, iframe, [onerror], [onload], animate, [srcdoc]').length, 0);
  assert.equal(doc.querySelectorAll('a[href]').length, 1);
  assert.equal(doc.querySelector('h1').textContent, 'Notes');
  assert.equal(doc.querySelector('td').textContent, 'Cell');
  assert.equal(doc.querySelector('font').getAttribute('color'), '#123456');
  assert.match(doc.querySelector('img').src, /^data:image\/png/);
  assert.equal(doc.querySelector('[contenteditable]').style.color, 'red');
  assert.ok(!html.includes('evil.invalid'));
  assert.equal(sanitize(null), '');
  window.close();
});
