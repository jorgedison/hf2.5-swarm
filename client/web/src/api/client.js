const BASE = '/api';

async function request(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  batches: {
    getAll:       ()           => request('/batches'),
    getById:      (id)         => request(`/batches/${id}`),
    getHistory:   (id)         => request(`/batches/${id}/history`),
    create:       (body)       => request('/batches', { method: 'POST', body }),
    addEvent:     (id, body)   => request(`/batches/${id}/events`, { method: 'POST', body }),
    transfer:     (id, body)   => request(`/batches/${id}/transfer`, { method: 'POST', body }),
    setCerts:     (id, certs)  => request(`/batches/${id}/certifications`, { method: 'PUT', body: { certifications: certs } }),
    byProducer:   (pid)        => request(`/batches/query/producer/${pid}`),
    byStatus:     (status)     => request(`/batches/query/status/${status}`),
  },
  health: () => request('/health', { headers: {} }),
};
