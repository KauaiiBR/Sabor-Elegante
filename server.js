import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { catalog } from './catalog.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const dbPath = process.env.DB_PATH || join(root, 'data', 'sabor-elegante.sqlite');
const files = new Set(['/', '/index.html', '/sobre.html', '/cardapio.html', '/reservas.html', '/contato.html', '/admin.html']);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const products = new Map(catalog.map((item) => [item.id, item]));
let database;

export async function openDatabase(path = dbPath) {
  if (path !== ':memory:') await mkdir(resolve(path, '..'), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      code TEXT PRIMARY KEY, customer TEXT NOT NULL, phone TEXT NOT NULL,
      notes TEXT NOT NULL, items TEXT NOT NULL, total INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'recebido', created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reservations (
      code TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL,
      phone TEXT NOT NULL, guests INTEGER NOT NULL, date TEXT NOT NULL,
      time TEXT NOT NULL, notes TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendente',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      code TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL,
      phone TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL
    );
  `);
  return db;
}

const text = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const emailValid = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const phoneValid = (value) => value.replace(/\D/g, '').length >= 10 && value.replace(/\D/g, '').length <= 11;
const code = () => randomBytes(12).toString('hex');
const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(body));
};

async function bodyOf(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 20000) throw new Error('A solicitação é muito grande.');
  }
  try {
    const data = JSON.parse(body);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Dados inválidos.');
    return data;
  } catch { throw new Error('Dados inválidos.'); }
}

export function createApp(db) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      if (req.method === 'GET' && path === '/api/menu') return send(res, 200, catalog);
      if (path.startsWith('/api/')) {
        if (req.method === 'POST' && path === '/api/orders') {
          const data = await bodyOf(req);
          const customer = text(data.customer, 100), phone = text(data.phone, 25), notes = text(data.notes, 500);
          if (!customer || !phoneValid(phone) || !Array.isArray(data.items) || !data.items.length || data.items.length > 50) throw new Error('Confira os dados do pedido.');
          const items = data.items.map(({ id, quantity }) => {
            const item = products.get(id);
            if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > 30) throw new Error('Produto ou quantidade inválida.');
            return { id, name: item.name, price: item.price, quantity };
          });
          if (new Set(items.map((item) => item.id)).size !== items.length) throw new Error('Produto duplicado.');
          const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
          if (total > 1000000) throw new Error('Pedido acima do limite permitido.');
          const id = code();
          db.prepare('INSERT INTO orders (code, customer, phone, notes, items, total, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, customer, phone, notes, JSON.stringify(items), total, new Date().toISOString());
          return send(res, 201, { code: id, total, status: 'recebido', message: 'Pedido recebido. A equipe entrará em contato para confirmar disponibilidade e pagamento.' });
        }
        if (req.method === 'POST' && path === '/api/reservations') {
          const data = await bodyOf(req);
          const name = text(data.name, 100), email = text(data.email, 150), phone = text(data.phone, 25);
          const guests = Number(data.guests), date = text(data.date, 10), time = text(data.time, 5), notes = text(data.notes, 500);
          const day = new Date(`${date}T12:00:00Z`);
          const today = new Date(); today.setUTCHours(0, 0, 0, 0);
          if (!name || !emailValid(email) || !phoneValid(phone) || !Number.isInteger(guests) || guests < 1 || guests > 12 ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date ||
            day < today || day.getTime() > today.getTime() + 90 * 86400000 ||
            !['18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'].includes(time)) throw new Error('Confira os dados da reserva. Aceitamos solicitações para os próximos 90 dias.');
          const id = code();
          db.prepare('INSERT INTO reservations (code, name, email, phone, guests, date, time, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, name, email, phone, guests, date, time, notes, new Date().toISOString());
          return send(res, 201, { code: id, status: 'pendente', message: 'Solicitação recebida. Sua mesa ainda não está confirmada; entraremos em contato.' });
        }
        if (req.method === 'POST' && path === '/api/messages') {
          const data = await bodyOf(req);
          const name = text(data.name, 100), email = text(data.email, 150), phone = text(data.phone, 25), message = text(data.message, 2000);
          if (!name || !emailValid(email) || (phone && !phoneValid(phone)) || message.length < 10) throw new Error('Preencha nome, e-mail e mensagem com pelo menos 10 caracteres.');
          const id = code();
          db.prepare('INSERT INTO messages (code, name, email, phone, message, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, name, email, phone, message, new Date().toISOString());
          return send(res, 201, { code: id, message: 'Mensagem recebida. Entraremos em contato.' });
        }
        if (req.method === 'GET' && /^\/api\/(orders|reservations)\/[a-f0-9]{24}$/.test(path)) {
          const [, , kind, id] = path.split('/');
          const table = kind === 'orders' ? 'orders' : 'reservations';
          const row = db.prepare(`SELECT code, status, created_at FROM ${table} WHERE code = ?`).get(id);
          return send(res, row ? 200 : 404, row || { error: 'Protocolo não encontrado.' });
        }
        if (path.startsWith('/api/admin/')) {
          const token = process.env.ADMIN_TOKEN;
          if (!token || req.headers.authorization !== `Bearer ${token}`) return send(res, 401, { error: 'Acesso não autorizado.' });
          const table = path.split('/')[3];
          if (!['orders', 'reservations', 'messages'].includes(table)) return send(res, 404, { error: 'Não encontrado.' });
          if (req.method === 'GET' && path === `/api/admin/${table}`) {
            const rows = db.prepare(`SELECT * FROM ${table} ORDER BY created_at DESC LIMIT 100`).all();
            return send(res, 200, rows.map((row) => table === 'orders' ? { ...row, items: JSON.parse(row.items) } : row));
          }
          if (req.method === 'PATCH' && ['orders', 'reservations'].includes(table) && /^\/api\/admin\/(orders|reservations)\/[a-f0-9]{24}$/.test(path)) {
            const id = path.split('/')[4], data = await bodyOf(req);
            const allowed = table === 'orders' ? ['recebido', 'confirmado', 'concluido', 'cancelado'] : ['pendente', 'confirmada', 'cancelada'];
            if (!allowed.includes(data.status)) throw new Error('Status inválido.');
            const result = db.prepare(`UPDATE ${table} SET status = ? WHERE code = ?`).run(data.status, id);
            return send(res, result.changes ? 200 : 404, result.changes ? { code: id, status: data.status } : { error: 'Protocolo não encontrado.' });
          }
        }
        return send(res, 404, { error: 'Rota não encontrada.' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Método não permitido.' });
      const local = path === '/' ? '/index.html' : path;
      if (!files.has(local) && !/^\/assets\/(css|js)\/[\w-]+\.(css|js)$/.test(local)) return send(res, 404, { error: 'Página não encontrada.' });
      if (local === '/admin.html' && !process.env.ADMIN_TOKEN) return send(res, 404, { error: 'Página não encontrada.' });
      const file = join(root, local.slice(1));
      if (!existsSync(file)) return send(res, 404, { error: 'Página não encontrada.' });
      const content = await readFile(file);
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      const bad = error instanceof SyntaxError || error.message?.includes('inválid') || error.message?.includes('Confira') ||
        error.message?.includes('Preencha') || error.message?.includes('limite') || error.message?.includes('grande') ||
        error.message?.includes('duplicado');
      if (!bad) console.error(error);
      send(res, bad ? 400 : 500, { error: bad ? error.message : 'Erro interno. Tente novamente.' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  database = await openDatabase();
  const port = Number(process.env.PORT) || 3000;
  createApp(database).listen(port, () => console.log(`Sabor Elegante: http://localhost:${port}`));
}
