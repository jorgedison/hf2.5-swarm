import express from 'express';
import cors from 'cors';
import batchesRouter from './routes/batches.js';
import { closeGateway } from './fabric.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/health', async (_, res) => {
  let fabricConnected = false;
  try {
    const { getGateway } = await import('./fabric.js');
    await getGateway();
    fabricConnected = true;
  } catch (_) {}
  res.json({ status: 'ok', fabricConnected, timestamp: new Date().toISOString() });
});

app.use('/batches', batchesRouter);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(PORT, () => {
  console.log(`API escuchando en http://0.0.0.0:${PORT}`);
});

process.on('SIGTERM', async () => {
  await closeGateway();
  server.close();
});
