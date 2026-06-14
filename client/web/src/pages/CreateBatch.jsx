import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, Divider,
  Grid, TextField, Typography, Alert, CircularProgress,
  InputAdornment, MenuItem,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SaveIcon from '@mui/icons-material/Save';
import { api } from '../api/client';

const COUNTRIES = ['México', 'Colombia', 'Guatemala', 'Honduras', 'Perú', 'Ecuador', 'España'];

function Section({ title, children }) {
  return (
    <Card variant="outlined" sx={{ mb: 2 }}>
      <CardContent>
        <Typography variant="subtitle1" fontWeight={700} mb={1}>{title}</Typography>
        <Divider sx={{ mb: 2 }} />
        <Grid container spacing={2}>{children}</Grid>
      </CardContent>
    </Card>
  );
}

function F({ label, value, onChange, type = 'text', select, children, cols = 6, required, multiline, rows, endAdornment }) {
  return (
    <Grid item xs={12} sm={cols}>
      <TextField
        fullWidth size="small" label={label} type={type}
        value={value} onChange={e => onChange(e.target.value)}
        required={required} select={select}
        multiline={multiline} rows={rows}
        InputProps={endAdornment ? { endAdornment: <InputAdornment position="end">{endAdornment}</InputAdornment> } : undefined}
      >
        {children}
      </TextField>
    </Grid>
  );
}

export default function CreateBatch() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState(null);

  const [form, setForm] = useState({
    batchId: '',
    product: '',
    variety: '',
    plantingDate: '',
    harvestDate: '',
    quantityKg: '',
    currentCustody: '',
    producer: {
      id: '', name: '', taxId: '', farmName: '',
      contactEmail: '', contactPhone: '',
      location: { latitude: 0, longitude: 0, address: '', region: '', country: 'Perú' },
      certifications: [],
    },
    currentLocation: { latitude: 0, longitude: 0, address: '', region: '', country: 'Perú' },
    certifications: [],
  });

  const set = (path, val) => {
    setForm(prev => {
      const next = { ...prev };
      const keys = path.split('.');
      let cur = next;
      for (let i = 0; i < keys.length - 1; i++) {
        cur[keys[i]] = { ...cur[keys[i]] };
        cur = cur[keys[i]];
      }
      cur[keys[keys.length - 1]] = val;
      return next;
    });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true); setError(null);
    try {
      const payload = {
        ...form,
        quantityKg: parseFloat(form.quantityKg) || 0,
        producer: {
          ...form.producer,
          certifications: form.producer.certifications.length
            ? form.producer.certifications
            : [],
        },
      };
      await api.batches.create(payload);
      navigate('/batches');
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  return (
    <Box component="form" onSubmit={handleSubmit}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/batches')}>Volver</Button>
        <Typography variant="h5" sx={{ flex: 1 }}>Nuevo Lote Agrícola</Typography>
        <Button type="submit" variant="contained" startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
          disabled={saving}>
          {saving ? 'Guardando…' : 'Crear Lote'}
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Section title="Identificación del Lote">
        <F label="ID del Lote"      value={form.batchId}        onChange={v => set('batchId', v)}        required cols={4} />
        <F label="Producto"         value={form.product}         onChange={v => set('product', v)}         required cols={4} />
        <F label="Variedad"         value={form.variety}         onChange={v => set('variety', v)}         required cols={4} />
        <F label="Fecha de Siembra" value={form.plantingDate}    onChange={v => set('plantingDate', v)}    type="date" cols={4} />
        <F label="Fecha de Cosecha" value={form.harvestDate}     onChange={v => set('harvestDate', v)}     type="date" cols={4} />
        <F label="Cantidad"         value={form.quantityKg}      onChange={v => set('quantityKg', v)}      type="number" endAdornment="kg" cols={4} />
        <F label="Custodio Inicial" value={form.currentCustody}  onChange={v => set('currentCustody', v)}  required cols={6} />
        <F label="Dirección Actual" value={form.currentLocation.address}
          onChange={v => set('currentLocation.address', v)} cols={6} />
      </Section>

      <Section title="Datos del Productor">
        <F label="ID Productor"     value={form.producer.id}           onChange={v => set('producer.id', v)}           required cols={4} />
        <F label="Nombre"           value={form.producer.name}         onChange={v => set('producer.name', v)}         required cols={4} />
        <F label="RFC / Tax ID"     value={form.producer.taxId}        onChange={v => set('producer.taxId', v)}        cols={4} />
        <F label="Nombre de Finca"  value={form.producer.farmName}     onChange={v => set('producer.farmName', v)}     cols={6} />
        <F label="Email"            value={form.producer.contactEmail} onChange={v => set('producer.contactEmail', v)} type="email" cols={6} />
        <F label="Teléfono"         value={form.producer.contactPhone} onChange={v => set('producer.contactPhone', v)} cols={4} />
        <F label="Región / Estado"  value={form.producer.location.region}
          onChange={v => set('producer.location.region', v)} cols={4} />
        <F label="País" value={form.producer.location.country}
          onChange={v => set('producer.location.country', v)} select cols={4}>
          {COUNTRIES.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </F>
        <F label="Dirección de Finca" value={form.producer.location.address}
          onChange={v => set('producer.location.address', v)} cols={12} />
        <F label="Certificaciones (separadas por coma)"
          value={form.producer.certifications.join(', ')}
          onChange={v => set('producer.certifications', v ? v.split(',').map(s => s.trim()) : [])}
          cols={12} />
      </Section>
    </Box>
  );
}
