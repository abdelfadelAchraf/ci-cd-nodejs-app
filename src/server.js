import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const assets = new Map(
  [
    ['/', 'index.html', 'text/html'],
    ['/board.js', 'board.js', 'text/javascript'],
    ['/style.css', 'style.css', 'text/css'],
  ].map(([path, file, type]) => [
    path,
    {
      type,
      content: readFileSync(new URL('../public/' + file, import.meta.url)),
    },
  ]),
);

function error(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readIssue(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw error(415, 'Expected JSON');
  }
  let body = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) throw error(413, 'Issue too large');
  }
  let issue;
  try {
    issue = JSON.parse(body);
  } catch {
    throw error(400, 'Invalid JSON');
  }
  const { title, priority = 'Medium', status = 'Backlog', notes = '' } = issue ?? {};
  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.length > 120 ||
    typeof notes !== 'string' ||
    notes.length > 1000 ||
    !['Low', 'Medium', 'High'].includes(priority) ||
    !['Backlog', 'In progress', 'Done'].includes(status)
  ) {
    throw error(422, 'Check title, notes, priority and status');
  }
  return [title.trim(), notes.trim(), priority, status];
}

export function createApp(filename = ':memory:') {
  const db = new DatabaseSync(filename);
  db.exec(`CREATE TABLE IF NOT EXISTS issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
    notes TEXT NOT NULL, priority TEXT NOT NULL, status TEXT NOT NULL
  )`);
  const list = db.prepare('SELECT * FROM issues ORDER BY id DESC');
  const insert = db.prepare(
    'INSERT INTO issues(title,notes,priority,status) VALUES(?,?,?,?) RETURNING *',
  );
  const update = db.prepare(
    'UPDATE issues SET title=?, notes=?, priority=?, status=? WHERE id=? RETURNING *',
  );
  const remove = db.prepare('DELETE FROM issues WHERE id=? RETURNING id');

  const server = createServer(async (req, res) => {
    function send(code, data) {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    }
    try {
      const path = req.url.split('?')[0];
      const method = req.method;
      if (method === 'GET' && assets.has(path)) {
        const { type, content } = assets.get(path);
        res.writeHead(200, {
          'Content-Type': type + '; charset=utf-8',
          'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
        });
        return res.end(content);
      }
      if (method === 'GET' && path === '/health') {
        db.prepare('SELECT id FROM issues LIMIT 1').get();
        return send(200, { status: 'ok' });
      }
      if (path === '/api/issues') {
        if (method === 'GET') return send(200, list.all());
        if (method === 'POST') return send(201, insert.get(...(await readIssue(req))));
      }
      const match = path.match(/^\/api\/issues\/(\d+)$/);
      if (match && ['PUT', 'DELETE'].includes(method)) {
        const row =
          method === 'DELETE'
            ? remove.get(match[1])
            : update.get(...(await readIssue(req)), match[1]);
        if (row) return send(200, row);
      }
      send(404, { error: 'Not found' });
    } catch (e) {
      if (!e.status) console.error(e);
      send(e.status || 500, { error: e.status ? e.message : 'Server error' });
    }
  });
  server.once('close', () => db.close());
  return server;
}
