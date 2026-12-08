// CO attainment calculation (same rules as the "Overall CO" Excel export).
// Returns one row per assessment stage, each { assessment, co1..co5 }; '' means no data.
const COS = ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'];
const KEYS = ['co1', 'co2', 'co3', 'co4', 'co5'];

const levelFromPercentage = (percentage) => {
  if (percentage >= 70) return 3;
  if (percentage >= 60) return 2;
  if (percentage >= 50) return 1;
  return 0;
};

// Target = floor(class average); level from the share of students at or above it.
const calculateCOLevel = (scores) => {
  if (!scores.length) return '';
  const validScores = scores.filter((s) => s !== null && s !== undefined).map((s) => parseFloat(s));
  if (validScores.length === 0) return '';
  const average = Math.floor(validScores.reduce((sum, s) => sum + s, 0) / validScores.length);
  const studentsAboveTarget = scores.filter((s) => s !== null && s !== undefined && parseFloat(s) >= average).length;
  return levelFromPercentage((studentsAboveTarget / scores.length) * 100);
};

// MST questions are mapped to COs by the exam schema; a CO's score is the sum of its mapped questions.
const mstRow = (label, prefix, sheets, coMapping) => {
  const row = { assessment: label };
  const questions = ['Q1', 'Q2', 'Q3'].map((q) => `${prefix}_${q}`);
  COS.forEach((co) => {
    const mapped = questions.filter((q) => coMapping[q] === co);
    let totalScore = 0;
    let studentCount = 0;
    sheets.forEach((student) => {
      const coTotal = mapped.reduce((sum, q) => (student[q] != null ? sum + parseFloat(student[q]) : sum), 0);
      if (coTotal > 0) {
        totalScore += coTotal;
        studentCount++;
      }
    });
    if (studentCount === 0) {
      row[co.toLowerCase()] = '';
      return;
    }
    const targetScore = Math.floor(totalScore / studentCount);
    let validStudents = 0;
    let studentsAboveTarget = 0;
    sheets.forEach((student) => {
      const present = mapped.filter((q) => student[q] != null);
      if (present.length === 0) return;
      validStudents++;
      const coTotal = present.reduce((sum, q) => sum + parseFloat(student[q]), 0);
      if (coTotal >= targetScore) studentsAboveTarget++;
    });
    row[co.toLowerCase()] = levelFromPercentage((studentsAboveTarget / validStudents) * 100);
  });
  return row;
};

const emptyRow = (assessment) => ({ assessment, co1: '', co2: '', co3: '', co4: '', co5: '' });

function computeCOAttainment(sheets, coMapping) {
  const mst1 = mstRow('MST1', 'MST1', sheets, coMapping);
  const mst2 = mstRow('MST2', 'MST2', sheets, coMapping);

  const assignment = { assessment: 'Assignment' };
  COS.forEach((co) => {
    assignment[co.toLowerCase()] = calculateCOLevel(sheets.map((s) => s[`Assignment_${co}`]).filter((s) => s !== null));
  });

  // CIE = average of (better MST, Assignment), weighted 30%
  const cie = emptyRow('CIE (30%)');
  KEYS.forEach((k) => {
    const mstBest = Math.max(mst1[k] || 0, mst2[k] || 0);
    const assign = assignment[k] || 0;
    const valid = [mstBest, assign].filter((v) => v > 0);
    if (valid.length) cie[k] = ((valid.reduce((a, b) => a + b, 0) / valid.length) * 0.3).toFixed(2);
  });

  const endSem = { assessment: 'EndSem' };
  COS.forEach((co, i) => {
    endSem[co.toLowerCase()] = calculateCOLevel(sheets.map((s) => s[`EndSem_Q${i + 1}`]).filter((s) => s !== null));
  });

  const endSem70 = emptyRow('EndSem (70%)');
  KEYS.forEach((k) => {
    if (endSem[k] !== '') endSem70[k] = (endSem[k] * 0.7).toFixed(2);
  });

  const total = emptyRow('Total (CIE + EndSem)');
  KEYS.forEach((k) => {
    const c = parseFloat(cie[k] || 0);
    const e = parseFloat(endSem70[k] || 0);
    if (c !== 0 || e !== 0) total[k] = (c + e).toFixed(2);
  });

  const indirect = emptyRow('Indirect CO');
  KEYS.forEach((k, i) => {
    const scores = sheets.map((s) => s[`Indirect_CO${i + 1}`]).filter((s) => s !== null && s !== undefined);
    if (scores.length) indirect[k] = (scores.reduce((sum, s) => sum + parseFloat(s), 0) / scores.length).toFixed(2);
  });

  // Overall CO = 80% direct (Total) + 20% indirect
  const overall = emptyRow('Overall CO');
  KEYS.forEach((k) => {
    const d = parseFloat(total[k] || 0);
    const ind = parseFloat(indirect[k] || 0);
    if (d !== 0 || ind !== 0) overall[k] = (d * 0.8 + ind * 0.2).toFixed(2);
  });

  return [mst1, mst2, assignment, cie, endSem, endSem70, total, indirect, overall];
}

module.exports = { computeCOAttainment, CO_KEYS: KEYS };
