import React, { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, Chip, Divider, Grid,
  LinearProgress, Alert, Typography, Table,
  TableBody, TableCell, TableContainer, TableHead,
  TableRow, Paper, Button,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';

const PEERS = [
  { id: 'peer0.org1', host: 'peer0.org1.example.com:7051', org: 'Org1' },
  { id: 'peer1.org1', host: 'peer1.org1.example.com:8051', org: 'Org1' },
  { id: 'peer0.org2', host: 'peer0.org2.example.com:9051', org: 'Org2' },
  { id: 'peer1.org2', host: 'peer1.org2.example.com:10051', org: 'Org2' },
  { id: 'peer0.org3', host: 'peer0.org3.example.com:11051', org: 'Org3' },
  { id: 'peer1.org3', host: 'peer1.org3.example.com:12051', org: 'Org3' },
];

const CHAINCODE_INFO = {
  name: 'agri-trace',
  version: '1.0',
  channel: 'mychannel',
  language: 'Go',
  sequence: 1,
  endorsementPolicy: "OR('Org1MSP.member','Org2MSP.member','Org3MSP.member')",
};

const NETWORK_INFO = [
  { label: 'Canal',       value: 'mychannel' },
  { label: 'Orderer',     value: 'orderer.example.com:7050' },
  { label: 'Tipo Orderer',value: 'SOLO' },
  { label: 'Fabric',      value: '2.5.3' },
  { label: 'Orgs',        value: 'Org1, Org2, Org3' },
  { label: 'TLS',         value: 'Habilitado' },
  { label: 'State DB',    value: 'CouchDB' },
];

function StatusIcon({ ok }) {
  return ok
    ? <CheckCircleIcon color="success" fontSize="small" />
    : <ErrorIcon color="error" fontSize="small" />;
}

export default function NetworkAdmin() {
  const [health, setHealth]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [peerStatus, setPeerStatus] = useState({});

  const checkHealth = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealth(data);
      // Mark all peers as "unknown" unless API reports specific status
      const st = {};
      PEERS.forEach(p => { st[p.id] = data.status === 'ok'; });
      setPeerStatus(st);
    } catch (e) {
      setError(`No se pudo conectar con la API: ${e.message}`);
      const st = {};
      PEERS.forEach(p => { st[p.id] = false; });
      setPeerStatus(st);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { checkHealth(); }, []);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5">Administración de Red</Typography>
        <Button startIcon={<RefreshIcon />} variant="outlined" onClick={checkHealth} disabled={loading}>
          Actualizar
        </Button>
      </Box>

      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error   && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={2}>
        {/* Estado API */}
        <Grid item xs={12} md={4}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Estado de la API</Typography>
              <Divider sx={{ mb: 1.5 }} />
              {health ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <StatusIcon ok={health.status === 'ok'} />
                  <Typography variant="body2">
                    {health.status === 'ok' ? 'Conectada a Fabric' : 'Error de conexión'}
                  </Typography>
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">Verificando…</Typography>
              )}
              {health?.fabricConnected !== undefined && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                  <StatusIcon ok={health.fabricConnected} />
                  <Typography variant="body2">Gateway Fabric</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Info de red */}
        <Grid item xs={12} md={8}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Configuración de Red</Typography>
              <Divider sx={{ mb: 1.5 }} />
              <Grid container spacing={1}>
                {NETWORK_INFO.map(({ label, value }) => (
                  <Grid item xs={6} key={label}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" color="text.secondary">{label}</Typography>
                      <Typography variant="caption" fontWeight={600}>{value}</Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Peers */}
        <Grid item xs={12}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Peers</Typography>
              <Divider sx={{ mb: 1.5 }} />
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ '& th': { fontWeight: 700, bgcolor: 'background.default' } }}>
                      <TableCell>Peer</TableCell>
                      <TableCell>Org</TableCell>
                      <TableCell>Host</TableCell>
                      <TableCell align="center">Alcanzable</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {PEERS.map(p => (
                      <TableRow key={p.id} hover>
                        <TableCell>
                          <Typography variant="body2" fontFamily="monospace">{p.id}</Typography>
                        </TableCell>
                        <TableCell>{p.org}</TableCell>
                        <TableCell>
                          <Typography variant="caption" fontFamily="monospace">{p.host}</Typography>
                        </TableCell>
                        <TableCell align="center">
                          {loading
                            ? <Chip label="…" size="small" />
                            : <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                                <StatusIcon ok={peerStatus[p.id]} />
                              </Box>
                          }
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Chaincode */}
        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Chaincode Desplegado</Typography>
              <Divider sx={{ mb: 1.5 }} />
              {Object.entries(CHAINCODE_INFO).map(([k, v]) => (
                <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>{k}</Typography>
                  <Typography variant="caption" fontWeight={500}
                    sx={{ fontFamily: typeof v === 'string' && v.includes('MSP') ? 'monospace' : 'inherit' }}>
                    {String(v)}
                  </Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        {/* Quick actions */}
        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Comandos de Red</Typography>
              <Divider sx={{ mb: 1.5 }} />
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {[
                  ['Iniciar Red',     './network.sh up'],
                  ['Detener Red',     './network.sh down'],
                  ['Generar Cripto',  './network.sh generate'],
                  ['Desplegar CC',    './network.sh deploycc'],
                  ['Logs Peer0Org1',  'docker logs peer0.org1.example.com'],
                ].map(([label, cmd]) => (
                  <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">{label}</Typography>
                    <Typography variant="caption" fontFamily="monospace"
                      sx={{ bgcolor: 'action.hover', px: 1, py: 0.25, borderRadius: 1, cursor: 'default' }}>
                      {cmd}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
