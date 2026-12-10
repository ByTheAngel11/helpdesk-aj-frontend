import test from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest, jsonRequest } from '../js/api/api-client.js';

test('JSON y credenciales', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'http://localhost:3000/api/example');
    assert.equal(options.credentials, 'include');
    assert.equal(options.headers['Content-Type'], 'application/json');
    assert.equal(options.body, '{"value":1}');
    return Response.json({ ok: true });
  };
  assert.deepEqual(await jsonRequest('/api/example', 'POST', { value: 1 }), { ok: true });
});
test('FormData conserva nombre y tipo', async () => {
  const body = new FormData();
  body.append('file', new Blob(['example'], { type: 'image/jpeg' }), 'alice.jpg');
  globalThis.fetch = async (_, options) => {
    assert.equal(options.headers['Content-Type'], undefined);
    assert.equal(options.body.get('file').type, 'image/jpeg');
    assert.equal(options.body.get('file').name, 'alice.jpg');
    return Response.json({ attachment: { id: 'example' } }, { status: 201 });
  };
  assert.equal((await apiRequest('/api/attachments', { method: 'POST', body })).attachment.id, 'example');
});
test('descarga binaria y respuesta vacía', async () => {
  globalThis.fetch = async () => new Response('example', { headers: { 'Content-Type': 'image/jpeg' } });
  const blob = await apiRequest('/api/attachments/example', { responseType: 'blob' });
  assert.equal(blob.type, 'image/jpeg');
  assert.equal(await blob.text(), 'example');
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await apiRequest('/api/example'), null);
});
test('errores HTTP conservan código y límite', async () => {
  globalThis.fetch = async () => Response.json({ error: 'Límite' }, { status: 429, headers: { 'Retry-After': '30' } });
  await assert.rejects(apiRequest('/api/example'), error => error.status === 429 && error.retryAfter === '30');
});
