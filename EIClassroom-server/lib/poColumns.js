// PO6 and PO7 were merged into a single PO6, so there are 11 POs (old PO8-PO12 become PO7-PO11).
// Rows saved before the merge still have 12 columns; these helpers collapse them to 11 on read.
const PO_COUNT = 11;
const LEGACY_PO_COUNT = 12;
const MERGED_INDEX = 5; // PO6 (old PO7 at index 6 is folded into it)

const toNum = (v) => (v === '-' || v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

// mode 'max': mapping / survey levels (1-3) keep the stronger of the two.
// mode 'avg': already-computed attainment averages are averaged.
function mergeLegacyRow(row, mode) {
  if (!Array.isArray(row) || row.length !== LEGACY_PO_COUNT) return row;
  const a = row[MERGED_INDEX];
  const b = row[MERGED_INDEX + 1];
  const na = toNum(a);
  const nb = toNum(b);
  let merged;
  if (na === null && nb === null) merged = '-';
  else if (na === null) merged = b;
  else if (nb === null) merged = a;
  else if (mode === 'max') merged = na >= nb ? a : b;
  else merged = ((na + nb) / 2).toFixed(2);
  return [...row.slice(0, MERGED_INDEX), merged, ...row.slice(MERGED_INDEX + 2)];
}

const mergeLegacyMatrix = (matrix, mode) => (Array.isArray(matrix) ? matrix.map((r) => mergeLegacyRow(r, mode)) : matrix);

function normalizePO(po) {
  if (!po) return po;
  return {
    ...po,
    matrix1: mergeLegacyMatrix(po.matrix1, 'max'),
    indirectMatrix: mergeLegacyMatrix(po.indirectMatrix, 'max'),
    indirectAverage: mergeLegacyRow(po.indirectAverage, 'avg'),
  };
}

function normalizeSnapshot(snapshot) {
  if (!snapshot) return snapshot;
  return {
    ...snapshot,
    directAverage: mergeLegacyRow(snapshot.directAverage, 'avg'),
    indirectAverage: mergeLegacyRow(snapshot.indirectAverage, 'avg'),
    overallAverage: mergeLegacyRow(snapshot.overallAverage, 'avg'),
  };
}

const normalizeReportRow = (row) => (row ? { ...row, overallPO: mergeLegacyRow(row.overallPO, 'avg') } : row);

module.exports = { PO_COUNT, mergeLegacyRow, normalizePO, normalizeSnapshot, normalizeReportRow };
