import React, { useEffect, useState } from 'react';
import {
  Box, Button, TextField, MenuItem, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Alert, LinearProgress, IconButton, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import StatusChip from '../components/StatusChip';

const STATUSES = ['', 'PLANTED', 'GROWING', 'HARVESTED', 'PROCESSING', 'PACKED', 'IN_TRANSIT', 'DISTRIBUTED', 'SOLD'];

export default function BatchList() {
  const [batches, setBatches]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.batches.getAll()
      .then(setBatches)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = batches.filter(b => {
    const matchStatus = !statusFilter || b.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch = !q ||
      b.batchId?.toLowerCase().includes(q) ||
      b.product?.toLowerCase().includes(q) ||
      b.variety?.toLowerCase().includes(q) ||
      b.producer?.name?.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5">Lotes Agrícolas</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/batches/new')}>
          Nuevo Lote
        </Button>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField
          size="small" placeholder="Buscar por ID, producto, productor…"
          value={search} onChange={e => setSearch(e.target.value)} sx={{ flexGrow: 1 }} />
        <TextField
          select size="small" label="Estado" value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)} sx={{ minWidth: 160 }}>
          {STATUSES.map(s => (
            <MenuItem key={s} value={s}>{s || 'Todos'}</MenuItem>
          ))}
        </TextField>
      </Box>

      {loading && <LinearProgress />}
      {error   && <Alert severity="error">{error}</Alert>}

      {!loading && !error && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700, bgcolor: 'background.default' } }}>
                <TableCell>ID Lote</TableCell>
                <TableCell>Producto</TableCell>
                <TableCell>Variedad</TableCell>
                <TableCell>Productor</TableCell>
                <TableCell align="right">Cantidad (kg)</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Custodia Actual</TableCell>
                <TableCell align="center">Eventos</TableCell>
                <TableCell align="center">Acc.</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} align="center">No hay lotes.</TableCell>
                </TableRow>
              )}
              {filtered.map(b => (
                <TableRow key={b.batchId} hover>
                  <TableCell>
                    <Typography variant="body2" fontFamily="monospace">{b.batchId}</Typography>
                  </TableCell>
                  <TableCell>{b.product}</TableCell>
                  <TableCell>{b.variety}</TableCell>
                  <TableCell>{b.producer?.name}</TableCell>
                  <TableCell align="right">{b.quantityKg?.toLocaleString()}</TableCell>
                  <TableCell><StatusChip status={b.status} /></TableCell>
                  <TableCell>{b.currentCustody}</TableCell>
                  <TableCell align="center">{b.events?.length || 0}</TableCell>
                  <TableCell align="center">
                    <Tooltip title="Ver detalle">
                      <IconButton size="small" onClick={() => navigate(`/batches/${b.batchId}`)}>
                        <VisibilityIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
