import { Router } from 'express';
import { getContract } from '../fabric.js';

const router = Router();

const decode = (bytes) => JSON.parse(Buffer.from(bytes).toString());

// Extrae el mensaje legible de un error de Fabric Gateway
function fabricMsg(err) {
  // Log completo para debug
  console.error('[Fabric error] code:', err.code, 'message:', err.message);
  if (err.details) console.error('[Fabric error] details:', JSON.stringify(err.details));
  if (err.cause)   console.error('[Fabric error] cause:',   String(err.cause));

  // err.details es un array de {address, mspId, message} por endorser (Fabric Gateway SDK)
  if (Array.isArray(err.details) && err.details.length > 0) {
    const raw = err.details[0].message ?? '';
    const match = raw.match(/chaincode response \d+,\s*(.+)/s);
    if (match) return match[1].trim();
    if (raw) return raw;
  }
  // Algunos errores anidan el detalle en cause
  if (err.cause?.message) {
    const match = String(err.cause.message).match(/chaincode response \d+,\s*(.+)/s);
    if (match) return match[1].trim();
  }
  // Fallback: quita prefijo gRPC "10 ABORTED: "
  const msg = err.message ?? String(err);
  const match = msg.match(/chaincode response \d+,\s*(.+)/s);
  if (match) return match[1].trim();
  return msg.replace(/^\d+ \w+:\s*/, '');
}

// GET /batches — todos los lotes
router.get('/', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.evaluateTransaction('GetAllBatches');
    res.json(decode(result) ?? []);
  } catch (err) {
    res.status(500).json({ error: fabricMsg(err) });
  }
});

// GET /batches/:id — lote por ID
router.get('/:id', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.evaluateTransaction('GetBatch', req.params.id);
    res.json(decode(result));
  } catch (err) {
    const msg = fabricMsg(err);
    const code = msg.includes('no encontrado') ? 404 : 500;
    res.status(code).json({ error: msg });
  }
});

// GET /batches/:id/history — historial de un lote
router.get('/:id/history', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.evaluateTransaction('GetBatchHistory', req.params.id);
    res.json(decode(result) ?? []);
  } catch (err) {
    res.status(500).json({ error: fabricMsg(err) });
  }
});

// POST /batches — crear nuevo lote
router.post('/', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.submitTransaction('CreateBatch', JSON.stringify(req.body));
    res.status(201).json(decode(result));
  } catch (err) {
    const msg = fabricMsg(err);
    const code = msg.includes('ya existe') ? 409 : 500;
    res.status(code).json({ error: msg });
  }
});

// POST /batches/:id/events — agregar evento de trazabilidad
router.post('/:id/events', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.submitTransaction('AddEvent', req.params.id, JSON.stringify(req.body));
    res.status(201).json(decode(result));
  } catch (err) {
    res.status(500).json({ error: fabricMsg(err) });
  }
});

// POST /batches/:id/transfer — transferir custodia
router.post('/:id/transfer', async (req, res) => {
  try {
    const { newCustody, location } = req.body;
    const contract = await getContract();
    const result = await contract.submitTransaction(
      'TransferCustody',
      req.params.id,
      newCustody,
      JSON.stringify(location)
    );
    res.json(decode(result));
  } catch (err) {
    res.status(500).json({ error: fabricMsg(err) });
  }
});

// PUT /batches/:id/certifications — actualizar certificaciones
router.put('/:id/certifications', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.submitTransaction(
      'UpdateBatchCertifications',
      req.params.id,
      JSON.stringify(req.body.certifications)
    );
    res.json(decode(result));
  } catch (err) {
    res.status(500).json({ error: fabricMsg(err) });
  }
});

// GET /batches/query/producer/:producerId — lotes por productor
router.get('/query/producer/:producerId', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.evaluateTransaction('QueryBatchesByProducer', req.params.producerId);
    res.json(decode(result) ?? []);
  } catch (err) {
    res.status(500).json({ error: fabricMsg(err) });
  }
});

// GET /batches/query/status/:status — lotes por estado
router.get('/query/status/:status', async (req, res) => {
  try {
    const contract = await getContract();
    const result = await contract.evaluateTransaction('QueryBatchesByStatus', req.params.status);
    res.json(decode(result) ?? []);
  } catch (err) {
    res.status(500).json({ error: fabricMsg(err) });
  }
});

export default router;
