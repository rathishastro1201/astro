export function computeProjectBillAnalysis(project, bills = []) {
  const validBills = (bills || []).filter(bill => {
    const status = String(bill.validation_status || bill.anomaly_status || 'valid').toLowerCase();
    return status !== 'invalid' && status !== 'rejected';
  });

  const totalExpenditure = validBills.reduce((sum, bill) => sum + Number(bill.total_amount || 0), 0);
  const totalBills = validBills.length;
  const vendorSpend = {};
  validBills.forEach(bill => {
    const vendor = bill.vendor || 'Unknown Vendor';
    vendorSpend[vendor] = (vendorSpend[vendor] || 0) + Number(bill.total_amount || 0);
  });

  const materialTotals = {};
  validBills.forEach(bill => {
    const items = Array.isArray(bill.items) ? bill.items : [];
    items.forEach(item => {
      const rawName = item.name || item.material || 'Other';
      const name = normalizeMaterialName(rawName);
      if (!name) return;
      const quantity = Number(item.quantity || 0);
      materialTotals[name] = (materialTotals[name] || 0) + quantity;
    });
  });

  const maxBill = validBills.reduce((max, bill) => Math.max(max, Number(bill.total_amount || 0)), 0);
  const expenditureRatio = project?.sanctioned_amount ? (totalExpenditure / project.sanctioned_amount) * 100 : 0;
  const progressGap = Math.max(0, expenditureRatio - Number(project?.physical_progress || 0));
  const duplicates = countDuplicatePatterns(validBills);

  const anomalies = [];
  if (project?.sanctioned_amount && expenditureRatio > (Number(project.physical_progress || 0) + 20)) {
    anomalies.push({
      category: 'financial',
      severity: expenditureRatio > (Number(project.physical_progress || 0) + 40) ? 'HIGH' : 'MEDIUM',
      reason: `Cumulative expenditure is ${expenditureRatio.toFixed(0)}% of the sanctioned amount while reported physical progress is ${project.physical_progress}%.`,
      evidence: `Total expenditure ${formatCurrency(totalExpenditure)} against sanctioned ${formatCurrency(project.sanctioned_amount)}.`
    });
  }

  Object.entries(materialTotals).forEach(([material, quantity]) => {
    const expected = estimateMaterialRange(material);
    if (quantity > expected.max * 1.4) {
      anomalies.push({
        category: 'material',
        severity: quantity > expected.max * 2 ? 'HIGH' : 'MEDIUM',
        reason: `${material} consumption is unusually high for the current project stage.`,
        evidence: `${material} total: ${quantity} units vs expected range ${expected.min}-${expected.max}.`
      });
    }
  });

  if (duplicates > 0) {
    anomalies.push({
      category: 'duplicate',
      severity: 'MEDIUM',
      reason: `${duplicates} possible duplicate or repeated bill pattern(s) were detected across the verified bills.`,
      evidence: 'Duplicate invoice number or vendor+amount similarity requires manual verification.'
    });
  }

  const riskScore = clamp(
    Math.round(18 + progressGap * 0.7 + anomalies.filter(a => a.severity === 'HIGH').length * 18 + anomalies.filter(a => a.severity === 'MEDIUM').length * 10),
    0,
    100
  );
  const riskLevel = riskScore >= 75 ? 'CRITICAL' : riskScore >= 50 ? 'HIGH' : riskScore >= 25 ? 'MEDIUM' : 'LOW';

  const question = anomalies.length
    ? `The project is currently reported at ${project?.physical_progress ?? 0}% completion while cumulative expenditure is ${expenditureRatio.toFixed(0)}% of the sanctioned amount. Please explain the expenditure pattern and provide supporting documents.`
    : null;

  return {
    totalBills,
    totalExpenditure,
    averageBillValue: totalBills ? totalExpenditure / totalBills : 0,
    maxBill,
    vendorSpend,
    materialTotals,
    expenditureRatio,
    progressGap,
    duplicates,
    anomalies,
    riskScore,
    riskLevel,
    question,
  };
}

function normalizeMaterialName(value) {
  if (!value) return '';
  const normalized = String(value).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  const aliases = {
    cement: 'cement',
    opc: 'cement',
    ppc: 'cement',
    steel: 'steel',
    rebar: 'steel',
    tmt: 'steel',
    sand: 'sand',
    aggregate: 'sand',
    brick: 'bricks',
    bricks: 'bricks',
    pipe: 'pipes',
    pipes: 'pipes',
    cable: 'electrical',
    wire: 'electrical',
    electrical: 'electrical',
    light: 'electrical',
  };

  return aliases[normalized] || normalized;
}

function estimateMaterialRange(materialName) {
  const normalized = normalizeMaterialName(materialName);
  const chart = {
    cement: { min: 40, max: 180 },
    steel: { min: 90, max: 300 },
    sand: { min: 8, max: 30 },
    bricks: { min: 500, max: 1800 },
    pipes: { min: 10, max: 80 },
    electrical: { min: 20, max: 100 },
  };
  return chart[normalized] || { min: 5, max: 50 };
}

function countDuplicatePatterns(bills) {
  const seen = new Map();
  let duplicates = 0;

  bills.forEach(bill => {
    const key = [bill.bill_number, bill.invoice_number, bill.vendor, Number(bill.total_amount || 0)].join('|');
    if (seen.has(key)) {
      duplicates += 1;
    } else {
      seen.set(key, true);
    }
  });

  return duplicates;
}

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
