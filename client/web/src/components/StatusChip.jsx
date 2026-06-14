import React from 'react';
import { Chip } from '@mui/material';

const STATUS_MAP = {
  PLANTED:     { label: 'Sembrado',     color: '#c8e6c9', text: '#1b5e20' },
  GROWING:     { label: 'En Cultivo',   color: '#dcedc8', text: '#33691e' },
  HARVESTED:   { label: 'Cosechado',    color: '#fff9c4', text: '#f57f17' },
  PROCESSING:  { label: 'Procesando',   color: '#ffe0b2', text: '#e65100' },
  PACKED:      { label: 'Empacado',     color: '#b3e5fc', text: '#01579b' },
  IN_TRANSIT:  { label: 'En Tránsito',  color: '#e1bee7', text: '#6a1b9a' },
  DISTRIBUTED: { label: 'Distribuido',  color: '#b2dfdb', text: '#004d40' },
  SOLD:        { label: 'Vendido',      color: '#d7ccc8', text: '#3e2723' },
};

export default function StatusChip({ status }) {
  const cfg = STATUS_MAP[status] ?? { label: status, color: '#eee', text: '#333' };
  return (
    <Chip label={cfg.label} size="small"
      sx={{ bgcolor: cfg.color, color: cfg.text, fontWeight: 600, fontSize: '0.75rem' }} />
  );
}
