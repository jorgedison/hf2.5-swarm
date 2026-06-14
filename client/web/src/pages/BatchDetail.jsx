import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, Chip, Divider,
  Grid, LinearProgress, Alert, Typography, Paper,
  Timeline, TimelineItem, TimelineSeparator, TimelineConnector,
  TimelineContent, TimelineDot, TimelineOppositeContent,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { api } from '../api/client';
import StatusChip from '../components/StatusChip';

// MUI Lab Timeline may not be available; use custom timeline
function EventTimeline({ events }) {
  if (!events?.length) return <Typography color="text.secondary">Sin eventos registrados.</Typography>;

  return (
    <Box>
      {events.map((ev, i) => (
        <Box key={ev.eventId} sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 24 }}>
            <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: 'primary.main', mt: 0.5, flexShrink: 0 }} />
            {i < events.length - 1 && <Box sx={{ width: 2, flex: 1, bgcolor: 'divider', my: 0.5 }} />}
          </Box>
          <Paper variant="outlined" sx={{ p: 1.5, flex: 1, mb: i < events.length - 1 ? 0 : 0 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Chip label={ev.eventType} size="small" color="primary" variant="outlined" />
              <Typography variant="caption" color="text.secondary">
                {new Date(ev.timestamp).toLocaleString('es-MX')}
              </Typography>
            </Box>
            <Typography variant="body2">{ev.description}</Typography>
            {ev.actor && (
              <Typography variant="caption" color="text.secondary">
                Actor: {ev.actor} ({ev.actorOrg})
              </Typography>
            )}
            {ev.quality && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  QC — Grado: {ev.quality.grade} | Temp: {ev.quality.temperature}°C | Inspector: {ev.quality.inspector}
                </Typography>
              </Box>
            )}
          </Paper>
        </Box>
      ))}
    </Box>
  );
}

const EVENT_TYPES = ['HARVEST','COLLECTION','QUALITY_CONTROL','PROCESSING','PACKING','TRANSPORT','STORAGE','DISTRIBUTION','SALE','INSPECTION'];

function AddEventDialog({ open, batchId, onClose, onAdded }) {
  const [form, setForm] = useState({
    eventType: 'INSPECTION', actor: '', actorOrg: '', description: '',
    location: { latitude: 0, longitude: 0, address: '', region: '', country: 'México' },
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr]       = useState(null);

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async () => {
    setSaving(true); setErr(null);
    try {
      await api.batches.addEvent(batchId, form);
      onAdded();
      onClose();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Agregar Evento</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
        {err && <Alert severity="error">{err}</Alert>}
        <TextField select label="Tipo de Evento" value={form.eventType} onChange={e => set('eventType', e.target.value)}>
          {EVENT_TYPES.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
        </TextField>
        <TextField label="Actor" value={form.actor} onChange={e => set('actor', e.target.value)} />
        <TextField label="Organización" value={form.actorOrg} onChange={e => set('actorOrg', e.target.value)} />
        <TextField label="Descripción" multiline rows={3} value={form.description} onChange={e => set('description', e.target.value)} />
        <TextField label="Dirección" value={form.location.address}
          onChange={e => set('location', { ...form.location, address: e.target.value })} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={saving}>
          {saving ? 'Guardando…' : 'Agregar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function TransferDialog({ open, batchId, onClose, onTransferred }) {
  const [newOwner, setNewOwner]   = useState('');
  const [reason, setReason]       = useState('');
  const [saving, setSaving]       = useState(false);
  const [err, setErr]             = useState(null);

  const handleSubmit = async () => {
    setSaving(true); setErr(null);
    try {
      await api.batches.transfer(batchId, { newCustody: newOwner, reason });
      onTransferred();
      onClose();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Transferir Custodia</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
        {err && <Alert severity="error">{err}</Alert>}
        <TextField label="Nuevo Custodio" value={newOwner} onChange={e => setNewOwner(e.target.value)} />
        <TextField label="Motivo" multiline rows={2} value={reason} onChange={e => setReason(e.target.value)} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={saving}>
          {saving ? 'Guardando…' : 'Transferir'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function BatchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [batch, setBatch]           = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [addEventOpen, setAddEventOpen]   = useState(false);
  const [transferOpen, setTransferOpen]   = useState(false);

  const load = () => {
    setLoading(true);
    api.batches.getById(id)
      .then(setBatch)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  if (loading) return <LinearProgress />;
  if (error)   return <Alert severity="error">{error}</Alert>;
  if (!batch)  return null;

  const p = batch.producer || {};

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/batches')}>Volver</Button>
        <Typography variant="h5" sx={{ flex: 1 }}>
          {batch.batchId}
        </Typography>
        <StatusChip status={batch.status} />
        <Button variant="outlined" startIcon={<SwapHorizIcon />} onClick={() => setTransferOpen(true)}>
          Transferir
        </Button>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddEventOpen(true)}>
          Evento
        </Button>
      </Box>

      <Grid container spacing={2}>
        {/* Info general */}
        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Información del Lote</Typography>
              <Divider sx={{ mb: 1.5 }} />
              {[
                ['Producto', `${batch.product} — ${batch.variety}`],
                ['Cantidad', `${batch.quantityKg?.toLocaleString()} kg`],
                ['Siembra', batch.plantingDate],
                ['Cosecha', batch.harvestDate],
                ['Custodia', batch.currentCustody],
                ['Creado por', batch.createdBy],
                ['Actualizado', new Date(batch.updatedAt).toLocaleString('es-MX')],
              ].map(([k, v]) => (
                <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">{k}</Typography>
                  <Typography variant="caption" fontWeight={500}>{v}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        {/* Productor */}
        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Productor</Typography>
              <Divider sx={{ mb: 1.5 }} />
              {[
                ['Nombre', p.name],
                ['RFC/Tax ID', p.taxId],
                ['Finca', p.farmName],
                ['Región', p.location?.region],
                ['País', p.location?.country],
                ['Email', p.contactEmail],
                ['Teléfono', p.contactPhone],
              ].map(([k, v]) => (
                <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">{k}</Typography>
                  <Typography variant="caption" fontWeight={500}>{v}</Typography>
                </Box>
              ))}
              {p.certifications?.length > 0 && (
                <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                  {p.certifications.map(c => <Chip key={c} label={c} size="small" color="success" variant="outlined" />)}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Insumos */}
        {batch.inputs?.length > 0 && (
          <Grid item xs={12} md={6}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} mb={1}>Insumos Aplicados</Typography>
                <Divider sx={{ mb: 1.5 }} />
                {batch.inputs.map((inp, i) => (
                  <Box key={i} sx={{ mb: 1 }}>
                    <Typography variant="body2" fontWeight={500}>{inp.name} ({inp.type})</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {inp.quantity} {inp.unit} — Proveedor: {inp.supplier} — Lote: {inp.lotNumber}
                    </Typography>
                  </Box>
                ))}
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Certificaciones */}
        {batch.certifications?.length > 0 && (
          <Grid item xs={12} md={6}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} mb={1}>Certificaciones del Lote</Typography>
                <Divider sx={{ mb: 1.5 }} />
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {batch.certifications.map(c => <Chip key={c} label={c} color="primary" variant="outlined" />)}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Timeline de eventos */}
        <Grid item xs={12}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={2}>
                Eventos de Trazabilidad ({batch.events?.length || 0})
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <EventTimeline events={batch.events} />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <AddEventDialog
        open={addEventOpen} batchId={id}
        onClose={() => setAddEventOpen(false)}
        onAdded={load} />
      <TransferDialog
        open={transferOpen} batchId={id}
        onClose={() => setTransferOpen(false)}
        onTransferred={load} />
    </Box>
  );
}
