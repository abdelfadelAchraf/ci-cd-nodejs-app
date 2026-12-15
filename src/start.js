import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createApp } from './server.js';

const dir = process.env.DATA_DIR || 'data';
mkdirSync(dir, { recursive: true });
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const app = createApp(join(dir, 'issues.sqlite'));
app.listen(port, host, () =>
  console.log('Dayboard listening at http://' + host + ':' + app.address().port),
);
process.once('SIGTERM', () => app.close());
