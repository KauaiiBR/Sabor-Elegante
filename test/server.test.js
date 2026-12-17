import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createApp, openDatabase } from '../server.js';

test('cardápio, pedidos, reservas, mensagens e acesso da gestão', async () => {
  const db = await openDatabase(':memory:');
  const app = createApp(db);
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${app.address().port}`;
  const post = (path, data) => fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  try {
    const menu = await (await fetch(url + '/api/menu')).json();
    assert.ok(menu.length >= 10);
    const invalid = await post('/api/orders', { customer: 'Cliente', phone: '11999999999', items: [{ id: 'risotto', quantity: 0 }] });
    assert.equal(invalid.status, 400);
    const orderRes = await post('/api/orders', { customer: 'Cliente', phone: '11999999999', items: [{ id: 'risotto', quantity: 2, price: 1 }] });
    assert.equal(orderRes.status, 201);
    const order = await orderRes.json();
    assert.equal(order.total, 15780);
    const lookup = await (await fetch(`${url}/api/orders/${order.code}`)).json();
    assert.equal(lookup.status, 'recebido');
    assert.equal(lookup.customer, undefined);

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const reservation = await post('/api/reservations', { name: 'Cliente', email: 'cliente@example.com', phone: '11999999999', guests: 2, date: tomorrow, time: '19:00' });
    assert.equal(reservation.status, 201);
    assert.equal((await reservation.json()).status, 'pendente');
    const message = await post('/api/messages', { name: 'Cliente', email: 'cliente@example.com', phone: '', message: 'Gostaria de informações.' });
    assert.equal(message.status, 201);
    assert.equal((await fetch(url + '/api/admin/orders')).status, 401);
    assert.equal((await post('/api/messages', null)).status, 400);
    assert.equal((await post('/api/orders', { customer: 'Cliente', phone: '11999999999', items: [{ id: 'inexistente', quantity: 1 }] })).status, 400);
    process.env.ADMIN_TOKEN = 'test-token-local';
    const auth = { Authorization: 'Bearer test-token-local' };
    const adminOrders = await (await fetch(url + '/api/admin/orders', { headers: auth })).json();
    assert.equal(adminOrders[0].code, order.code);
    const updated = await fetch(`${url}/api/admin/orders/${order.code}`, { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'confirmado' }) });
    assert.equal(updated.status, 200);
    assert.equal((await (await fetch(`${url}/api/orders/${order.code}`)).json()).status, 'confirmado');
    delete process.env.ADMIN_TOKEN;
    assert.equal((await fetch(url + '/data/sabor-elegante.sqlite')).status, 404);
    assert.equal((await fetch(url + '/')).status, 200);
    for (const page of ['index.html', 'sobre.html', 'cardapio.html', 'reservas.html', 'contato.html']) {
      const response = await fetch(`${url}/${page}`);
      assert.equal(response.status, 200, `${page} precisa abrir`);
      const html = await response.text();
      for (const target of ['index.html', 'sobre.html', 'cardapio.html', 'reservas.html', 'contato.html']) {
        assert.ok(html.includes(`href="${target}"`), `${page} precisa ter link para ${target} no HTML`);
      }
      assert.match(html, /<nav class="nav-links" id="nav-links"/);
    }
  } finally {
    delete process.env.ADMIN_TOKEN;
    await new Promise((resolve) => app.close(resolve));
    db.close();
  }
});

test('o banco mantém registros após reiniciar a conexão', async () => {
  const folder = await mkdtemp(join(process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Temp', 'opencode') : tmpdir(), 'sabor-test-'));
  const path = join(folder, 'site.sqlite');
  try {
    const first = await openDatabase(path);
    first.prepare('INSERT INTO messages (code, name, email, phone, message, created_at) VALUES (?, ?, ?, ?, ?, ?)').run('persistencia', 'Teste', 'teste@example.com', '', 'Mensagem de teste', new Date().toISOString());
    first.close();
    const reopened = await openDatabase(path);
    assert.equal(reopened.prepare('SELECT name FROM messages WHERE code = ?').get('persistencia').name, 'Teste');
    reopened.close();
  } finally {
    await rm(folder, { recursive: true });
  }
});
