import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import BatchList from './pages/BatchList';
import BatchDetail from './pages/BatchDetail';
import CreateBatch from './pages/CreateBatch';
import NetworkAdmin from './pages/NetworkAdmin';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/"          element={<Dashboard />} />
        <Route path="/batches"   element={<BatchList />} />
        <Route path="/batches/new" element={<CreateBatch />} />
        <Route path="/batches/:id" element={<BatchDetail />} />
        <Route path="/admin"     element={<NetworkAdmin />} />
      </Routes>
    </Layout>
  );
}
