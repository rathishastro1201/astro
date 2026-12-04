import test from 'node:test';
import assert from 'node:assert/strict';
import { computeProjectBillAnalysis } from './billAnalysis.js';

test('computes aggregated project bill metrics and dynamic anomaly question', () => {
  const project = {
    project_code: 'MPLADS-KGR-2026-0002',
    sanctioned_amount: 1000000,
    physical_progress: 20,
  };

  const bills = [
    {
      id: 'b1',
      bill_number: 'B-001',
      vendor: 'Vendor A',
      total_amount: 100000,
      validation_status: 'valid',
      items: [{ name: 'Cement', quantity: 100, unit: 'bags' }],
    },
    {
      id: 'b2',
      bill_number: 'B-002',
      vendor: 'Vendor B',
      total_amount: 250000,
      validation_status: 'valid',
      items: [{ name: 'Cement', quantity: 120, unit: 'bags' }],
    },
    {
      id: 'b3',
      bill_number: 'B-003',
      vendor: 'Vendor A',
      total_amount: 80000,
      validation_status: 'valid',
      items: [{ name: 'Steel', quantity: 200, unit: 'kg' }],
    },
    {
      id: 'b4',
      bill_number: 'B-004',
      vendor: 'Vendor C',
      total_amount: 150000,
      validation_status: 'valid',
      items: [{ name: 'Cement', quantity: 150, unit: 'bags' }],
    },
    {
      id: 'b5',
      bill_number: 'B-005',
      vendor: 'Vendor D',
      total_amount: 120000,
      validation_status: 'valid',
      items: [{ name: 'Sand', quantity: 18, unit: 'tonne' }],
    }
  ];

  const analysis = computeProjectBillAnalysis(project, bills);

  assert.equal(analysis.totalBills, 5);
  assert.equal(analysis.totalExpenditure, 700000);
  assert.equal(analysis.vendorSpend['Vendor A'], 180000);
  assert.equal(analysis.materialTotals.cement, 370);
  assert.equal(analysis.riskScore >= 50, true);
  assert.match(analysis.question, /20% completion/i);
  assert.ok(analysis.anomalies.length > 0);
});
