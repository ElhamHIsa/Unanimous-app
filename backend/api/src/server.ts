import { createServer } from 'node:http';
import express from 'express';
import { initializeDatabase } from './db/database.ts';
import { handleError } from './errors.ts';
import { attachRoomEvents } from './events.ts';
import { guestRoutes } from './routes/guests.ts';
import { healthRoutes } from './routes/health.ts';
import { createRoomRoutes } from './routes/rooms.ts';

await initializeDatabase();

const app = express();
const server = createServer(app);
const notify = attachRoomEvents(server);

app.use(express.json({ limit: '8kb' }));
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/healthz', healthRoutes);
app.use('/guests', guestRoutes);
app.use('/rooms', createRoomRoutes(notify));
app.use(handleError);

server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () => {
  const address = server.address();
  if (address && typeof address !== 'string') console.log(`Listening on port ${address.port}`);
});
