import React, { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, Grid, Typography,
  CircularProgress, Alert, Divider, LinearProgress,
} from '@mui/material';
import AgricultureIcon from '@mui/icons-material/Agriculture';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import VerifiedIcon from '@mui/icons-material/Verified';
import TimelineIcon from '@mui/icons-material/Timeline';
import { api } from '../api/client';
import StatusChip from '../components/StatusChip';
import { useNavigate } from 'react-router-dom';

function StatCard({ icon, label, value, color }) {
  return (
    <Card>
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: `${color}20`, color }}>
          {icon}
        </Box>
        <Box>
          <Typography variant="h4" fontWeight={700}>{value}</Typography>
          <Typography variant="body2" color="text.secondary">{label}</Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.batches.getAll()
      .then(setBatches)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Box sx={{ mt: 4 }}><LinearProgress /></Box>;
  if (error)   return <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>;

  const byStatus = batches.reduce((acc, b) => {
    acc[b.status] = (acc[b.status] || 0) + 1;
    return acc;
  }, {});

  const inTransit   = (byStatus['IN_TRANSIT'] || 0);
  const certified   = batches.filter(b => b.certifications?.length > 0).length;
  const totalEvents = batches.reduce((s, b) => s + (b.events?.length || 0), 0);

  return (
    <Box>
      <Typography variant="h5" mb={3}>Panel General</Typography>

      <Grid container spacing={2} mb={4}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<AgricultureIcon />}  label="Total Lotes"    value={batches.length} color="#386A20" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<LocalShippingIcon />} label="En Tránsito"   value={inTransit}      color="#0062A1" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<VerifiedIcon />}      label="Certificados"  value={certified}      color="#D07A00" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard icon={<TimelineIcon />}      label="Eventos Total" value={totalEvents}    color="#54634A" />
        </Grid>
      </Grid>

      <Typography variant="h6" mb={2}>Lotes Recientes</Typography>
      <Grid container spacing={2}>
        {batches.slice(0, 6).map(batch => (
          <Grid item xs={12} sm={6} md={4} key={batch.batchId}>
            <Card sx={{ cursor: 'pointer', '&:hover': { boxShadow: 4 }, transition: 'box-shadow 0.2s' }}
              onClick={() => navigate(`/batches/${batch.batchId}`)}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="subtitle1" fontWeight={600}>{batch.batchId}</Typography>
                  <StatusChip status={batch.status} />
                </Box>
                <Typography variant="body2" color="primary.main" fontWeight={500}>
                  {batch.product} — {batch.variety}
                </Typography>
                <Divider sx={{ my: 1 }} />
                <Typography variant="caption" color="text.secondary" display="block">
                  Productor: {batch.producer?.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  Cantidad: {batch.quantityKg?.toLocaleString()} kg
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  Custodia: {batch.currentCustody}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  Eventos: {batch.events?.length || 0}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
