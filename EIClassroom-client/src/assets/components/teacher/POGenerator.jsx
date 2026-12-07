import React, { useState, useEffect, useRef } from 'react';
import { FaFileUpload } from "react-icons/fa";
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import * as XLSX from 'xlsx';
import { API_BASE } from '../../../../lib/api';
import { PO_COUNT } from '../../../../lib/po';
import { Section, StepFooter, Notice, btn, cell } from './flowUi';

// step: 'po' (CO attainment -> mapping -> direct + indirect PO) or 'overall' (combine + commit).
// When embedded in the subject page the parent controls the step; standalone it has its own toggle.
const POGenerator = ({ subjectId: subjectIdProp, step, onNavigate, onSaved }) => {
  const location = useLocation();
  const subjectId = subjectIdProp || new URLSearchParams(location.search).get('subject');
  const tabControlled = Boolean(step);

  // Initialize matrix1 with 5 rows of input cells and 1 row for average
  const [matrix1, setMatrix1] = useState(
    Array(5).fill().map(() => Array(PO_COUNT).fill('-'))
  );
  const [averageRow, setAverageRow] = useState(Array(PO_COUNT).fill('-'));
  const [matrix2, setMatrix2] = useState(Array(5).fill(''));
  const [outputMatrix, setOutputMatrix] = useState(
    Array(6).fill().map(() => Array(PO_COUNT).fill('-'))
  );
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [loadingExisting, setLoadingExisting] = useState(Boolean(subjectId));
  const [internalTab, setInternalTab] = useState('po');
  const activeTab = tabControlled ? step : internalTab;
  const goTo = (target) => (tabControlled ? onNavigate?.(target) : setInternalTab(target));
  // CO attainment comes from student marks (Step 1, shown in Step 2) when we know the subject
  const [coInfo, setCoInfo] = useState({ loading: Boolean(subjectId), hasSchema: false, studentCount: 0, error: '' });
  const [indirectMatrix, setIndirectMatrix] = useState(
    Array(5).fill().map(() => Array(PO_COUNT).fill('-'))
  );
  const [indirectAverage, setIndirectAverage] = useState(Array(PO_COUNT).fill('-'));
  const [snapshot, setSnapshot] = useState(null);
  const [commitLoading, setCommitLoading] = useState(false);
  const [commitStatus, setCommitStatus] = useState('');
  const fileInputRef = useRef(null);

  const indirectRowLabels = ['Exit Summary', 'Alumni', 'External', 'Parents', 'Recruiters'];

  const handleIndirectChange = (row, col, value) => {
    setIndirectMatrix((prev) => {
      const updated = [...prev];
      updated[row] = [...updated[row]];
      updated[row][col] = value;
      return updated;
    });
  };

  // Load saved PO data when a subject is provided via query param
  useEffect(() => {
    if (!subjectId) return;
    const fetchPO = async () => {
      try {
        const response = await axios.get(`${API_BASE}/api/po/${subjectId}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        // matrix2 (CO attainment) is not restored: it is always recalculated from student marks
        const { matrix1: savedM1, indirectMatrix: savedIM } = response.data;
        if (Array.isArray(savedM1) && savedM1.length === 5) setMatrix1(savedM1);
        if (Array.isArray(savedIM) && savedIM.length === 5) setIndirectMatrix(savedIM);
      } catch (err) {
        if (err?.response?.status !== 404) {
          console.error('Failed to load saved PO:', err);
        }
      } finally {
        setLoadingExisting(false);
      }
    };
    fetchPO();
  }, [subjectId]);

  // Pull the current CO attainment (Overall CO row) calculated from student marks
  useEffect(() => {
    if (!subjectId) return;
    const fetchCOAttainment = async () => {
      try {
        const { data } = await axios.get(`${API_BASE}/api/operation/co-attainment/${subjectId}`);
        setMatrix2(data.overall.map((v) => (v === '' || v === null || v === undefined ? '' : String(v))));
        setCoInfo({ loading: false, hasSchema: data.hasSchema, studentCount: data.studentCount, error: '' });
      } catch (err) {
        console.error('Failed to load CO attainment:', err);
        setCoInfo({ loading: false, hasSchema: false, studentCount: 0, error: 'Could not load CO attainment' });
      }
    };
    fetchCOAttainment();
  }, [subjectId]);

  // Load existing PO snapshot (final-report table) for this subject
  useEffect(() => {
    if (!subjectId) return;
    const fetchSnapshot = async () => {
      try {
        const response = await axios.get(`${API_BASE}/api/po/${subjectId}/snapshot`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        setSnapshot(response.data);
      } catch (err) {
        if (err?.response?.status !== 404) {
          console.error('Failed to load PO snapshot:', err);
        }
      }
    };
    fetchSnapshot();
  }, [subjectId]);

  // Committing also saves the mapping + indirect data, so the report always matches what was saved
  const commitSnapshot = async (directAverage, indirectAverageArr, overallAverage) => {
    if (!subjectId) return;
    try {
      setCommitLoading(true);
      setCommitStatus('');
      if (!(await savePO())) throw new Error('Save failed');
      const response = await axios.post(
        `${API_BASE}/api/po/${subjectId}/snapshot`,
        { directAverage, indirectAverage: indirectAverageArr, overallAverage },
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      setSnapshot(response.data);
      setCommitStatus('Committed to final report');
      onSaved?.();
    } catch (err) {
      console.error('Failed to commit PO snapshot:', err);
      setCommitStatus('Failed to commit');
    } finally {
      setCommitLoading(false);
    }
  };

  const savePO = async () => {
    if (!subjectId) return false;
    try {
      setSaveLoading(true);
      setSaveStatus('');
      await axios.post(
        `${API_BASE}/api/po/${subjectId}`,
        { matrix1, matrix2, indirectMatrix, indirectAverage },
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      setSaveStatus('Saved');
      onSaved?.();
      return true;
    } catch (err) {
      console.error('Failed to save PO:', err);
      setSaveStatus('Failed to save');
      return false;
    } finally {
      setSaveLoading(false);
    }
  };

  // Handle change in first matrix values
  const handleMatrix1Change = (row, col, value) => {
    setMatrix1((prev) => {
      const updated = [...prev];
      updated[row] = [...updated[row]];
      updated[row][col] = value;
      return updated;
    });
  };

  // Handle change in second matrix values
  const handleMatrix2Change = (col, value) => {
    setMatrix2((prev) => {
      const updated = [...prev];
      updated[col] = value;
      return updated;
    });
  };

  // Calculate indirect average row whenever indirectMatrix changes
  useEffect(() => {
    const calculated = Array(PO_COUNT).fill().map((_, colIndex) => {
      const validValues = indirectMatrix
        .map(row => row[colIndex])
        .filter(cell => cell !== '-' && cell !== '' && cell !== null && cell !== undefined)
        .map(cell => Number(cell));

      if (validValues.length === 0) return '-';
      const sum = validValues.reduce((acc, val) => acc + val, 0);
      return (sum / validValues.length).toFixed(2);
    });
    setIndirectAverage(calculated);
  }, [indirectMatrix]);

  // Calculate average row whenever matrix1 changes
  useEffect(() => {
    const calculatedAverages = Array(PO_COUNT).fill().map((_, colIndex) => {
      const validValues = matrix1
        .map(row => row[colIndex])
        .filter(cell => cell !== '-')
        .map(cell => Number(cell));
      
      if (validValues.length === 0) {
        return '-';
      }

      const sum = validValues.reduce((acc, val) => acc + val, 0);
      return (sum / validValues.length).toFixed(2);
    });

    setAverageRow(calculatedAverages);
  }, [matrix1]);

  // Calculate output matrix whenever inputs change
  useEffect(() => {
    const calculated = [...matrix1.map((row, rowIndex) => {
      // For CO rows, calculate based on formula
      return row.map((cell, colIndex) => {
        if (cell === '-' || !matrix2[rowIndex] || matrix2[rowIndex] === '') {
          return '-';
        }
        
        const matrix1Value = Number(cell);
        const matrix2Value = Number(matrix2[rowIndex]) / 3;
        const result = matrix1Value * matrix2Value;
        
        return result.toFixed(2);
      });
    })];

    // Calculate the average row for output matrix
    const outputAverage = Array(PO_COUNT).fill().map((_, colIndex) => {
      const values = calculated
        .map(row => row[colIndex])
        .filter(cell => cell !== '-')
        .map(cell => Number(cell));
      
      if (values.length === 0) {
        return '-';
      }

      const sum = values.reduce((acc, val) => acc + val, 0);
      return (sum / values.length).toFixed(2);
    });

    // Add average row to calculated output
    calculated.push(outputAverage);
    setOutputMatrix(calculated);
  }, [matrix1, matrix2]);

  // Handle file upload for CO values
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    setUploadError('');
    
    if (!file) return;
    
    // Check file extension
    const fileExt = file.name.split('.').pop().toLowerCase();
    if (fileExt !== 'xlsx' && fileExt !== 'xls') {
      setUploadError('Please upload an Excel file (.xlsx or .xls)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        
        // Get the first worksheet
        const worksheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[worksheetName];
        
        // Convert to JSON
        const jsonData = XLSX.utils.sheet_to_json(worksheet);
        
        // Find the row with "Overall CO" assessment
        const overallCoRow = jsonData.find(row => 
          row.Assessment === 'Overall CO' || 
          row.Assessment === 'Overall CO ' || 
          String(row.Assessment).trim().toLowerCase() === 'overall co');
        
        if (!overallCoRow) {
          setUploadError('Could not find "Overall CO" row in the Excel file');
          return;
        }
        
        // Extract CO values without affecting matrix1
        const newMatrix2 = Array(5).fill('');
        for (let i = 1; i <= 5; i++) {
          const coValue = overallCoRow[`CO${i}`];
          newMatrix2[i-1] = coValue !== undefined ? coValue : '';
        }
        
        // Update only matrix2, preserving matrix1 state
        setMatrix2(newMatrix2);
        
      } catch (error) {
        console.error('Error parsing Excel file:', error);
        setUploadError('Failed to parse the Excel file. Please check the format.');
      }
    };
    
    reader.onerror = () => {
      setUploadError('Error reading the file');
    };
    
    reader.readAsArrayBuffer(file);
    
    // Reset the file input
    event.target.value = null;
  };

  // Handler to trigger file input click
  const handleUploadButtonClick = () => {
    fileInputRef.current.click();
  };

  // Export to Excel function
  const exportToExcel = async () => {
    try {
      setExportLoading(true);
      setExportError('');
      
      // Create PO headers
      const poHeaders = Array.from({ length: PO_COUNT }, (_, i) => `PO${i + 1}`);
      
      // Send the matrix data to the export endpoint
      const response = await axios({
        method: 'post',
        url: `${API_BASE}/api/po/export-co-po-matrix`,
        data: {
          matrix: outputMatrix.slice(0, 5), // First 5 rows (CO1-CO5)
          averageRow: outputMatrix[5],      // Last row (Average)
          headers: poHeaders
        },
        responseType: 'blob'  // Important for file download
      });
      
      // Create a URL for the blob
      const url = window.URL.createObjectURL(new Blob([response.data]));
      
      // Create a temporary anchor element to download the file
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'CO_PO_Attainment_Matrix.xlsx');
      document.body.appendChild(link);
      link.click();
      
      // Clean up
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      setExportError('Failed to export to Excel. Please try again.');
    } finally {
      setExportLoading(false);
    }
  };

  const rowHeaders = ["CO1", "CO2", "CO3", "CO4", "CO5", "Average"];

  const directAvg = outputMatrix[5] || Array(PO_COUNT).fill('-');
  const overall = Array(PO_COUNT).fill().map((_, i) => {
    const d = directAvg[i];
    const ind = indirectAverage[i];
    const dNum = d === '-' || d === '' ? null : Number(d);
    const iNum = ind === '-' || ind === '' ? null : Number(ind);
    if (dNum === null && iNum === null) return '-';
    if (dNum === null) return iNum.toFixed(2);
    if (iNum === null) return dNum.toFixed(2);
    return (0.8 * dNum + 0.2 * iNum).toFixed(2);
  });
  const snapshotDate = snapshot?.updatedAt ? new Date(snapshot.updatedAt).toLocaleString() : null;
  const isStale = snapshot && JSON.stringify(snapshot.overallAverage) !== JSON.stringify(overall);
  const hasCOAttainment = matrix2.some((v) => v !== '' && v !== null && v !== undefined);
  const poHeaderCells = Array.from({ length: PO_COUNT }, (_, i) => (
    <th key={i} className={cell.th}>PO{i + 1}</th>
  ));

  const continueToOverall = async () => {
    if (subjectId && !(await savePO())) return;
    goTo('overall');
  };

  return (
    <div className="w-full max-w-full min-w-0 pb-12 poppins overflow-x-hidden">
      {!tabControlled && (
        <>
          <h1 className="text-3xl font-bold dark:text-white pt-6 text-center">
            PO Generator{subjectId ? ` — ${subjectId}` : ''}
          </h1>
          <div className="mt-6 mx-6 border-b border-neutral-300 dark:border-neutral-700 flex gap-2">
            {[
              { key: 'po', label: 'Program Outcomes' },
              { key: 'overall', label: 'Overall PO' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setInternalTab(tab.key)}
                className={`px-4 py-2 font-medium transition-colors border-b-2 -mb-px ${
                  activeTab === tab.key
                    ? 'border-violet-600 text-violet-600 dark:text-violet-400'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </>
      )}
      {loadingExisting && (
        <p className="text-center text-slate-500 dark:text-slate-400 mt-4">Loading saved PO…</p>
      )}

      {activeTab === 'po' && (
        <>
          <Section
            label="A"
            title="CO attainment"
            description={
              subjectId
                ? 'Overall CO from Step 2 (80% direct + 20% indirect). To change it, edit student marks in Step 1.'
                : "Enter each CO's overall attainment (0–3), or upload the Overall CO Excel."
            }
            actions={
              !subjectId && (
                <>
                  <button onClick={handleUploadButtonClick} className={`${btn.small} flex items-center gap-2`}>
                    <FaFileUpload /> Upload Overall CO Excel
                  </button>
                  <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx,.xls" onChange={handleFileUpload} />
                </>
              )
            }
          >
            {uploadError && <p className="text-red-500 mb-3">{uploadError}</p>}
            {subjectId && coInfo.error && <Notice>{coInfo.error}</Notice>}
            {subjectId && !coInfo.loading && !coInfo.error && !hasCOAttainment && (
              <div className="mb-4">
                <Notice>
                  No CO attainment yet.{' '}
                  {coInfo.hasSchema ? 'Add student marks' : 'Define the exam schema and add student marks'} in Step 1 first.
                  {tabControlled && (
                    <button onClick={() => goTo('co')} className="ml-2 underline font-medium">
                      Go to Step 1
                    </button>
                  )}
                </Notice>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="table-auto border-collapse w-full">
                <thead className="bg-[#F5F5F5] dark:bg-neutral-800">
                  <tr>
                    {Array.from({ length: 5 }, (_, i) => (
                      <th key={i} className={cell.th}>CO{i + 1}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white dark:bg-black">
                    {matrix2.map((value, colIndex) => (
                      <td key={colIndex} className={`${cell.td} text-center`}>
                        {subjectId ? (
                          coInfo.loading ? '…' : value === '' ? '-' : value
                        ) : (
                          <input
                            type="number"
                            step="0.01"
                            value={value}
                            onChange={(e) => handleMatrix2Change(colIndex, e.target.value)}
                            className={cell.input}
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section
            label="B"
            title="CO–PO mapping"
            description="How strongly each CO supports each PO: 1 low, 2 medium, 3 high, – not related."
          >
            <div className="overflow-x-auto">
              <table className="table-auto border-collapse w-full min-w-[700px]">
                <thead className="bg-[#F5F5F5] dark:bg-neutral-800">
                  <tr>
                    <th className={cell.th}>CO</th>
                    {poHeaderCells}
                  </tr>
                </thead>
                <tbody>
                  {matrix1.map((row, rowIndex) => (
                    <tr key={rowIndex} className="bg-white dark:bg-black">
                      <td className={cell.rowLabel}>{rowHeaders[rowIndex]}</td>
                      {row.map((value, colIndex) => (
                        <td key={colIndex} className="border border-neutral-300 dark:border-neutral-700 px-2 py-1.5">
                          <select
                            value={value}
                            onChange={(e) => handleMatrix1Change(rowIndex, colIndex, e.target.value)}
                            className={cell.input}
                          >
                            <option value="-">-</option>
                            <option value="1">1</option>
                            <option value="2">2</option>
                            <option value="3">3</option>
                          </select>
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-[#F5F5F5] dark:bg-neutral-800">
                    <td className={cell.rowLabel}>Average</td>
                    {averageRow.map((value, colIndex) => (
                      <td key={colIndex} className={`${cell.td} text-center`}>{value}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section
            label="C"
            title="Direct PO attainment"
            description="Each cell = mapping × CO attainment ÷ 3. The last row is the direct attainment of each PO."
            actions={
              <button className={btn.small} onClick={exportToExcel} disabled={exportLoading}>
                {exportLoading ? 'Exporting…' : 'Export to Excel'}
              </button>
            }
          >
            {exportError && <p className="text-red-500 mb-3">{exportError}</p>}
            <div className="overflow-x-auto">
              <table className="table-auto border-collapse w-full min-w-[700px]">
                <thead className="bg-[#F5F5F5] dark:bg-neutral-800">
                  <tr>
                    <th className={cell.th}>CO</th>
                    {poHeaderCells}
                  </tr>
                </thead>
                <tbody>
                  {outputMatrix.map((row, rowIndex) => (
                    <tr
                      key={rowIndex}
                      className={rowIndex === 5 ? 'bg-violet-50 dark:bg-violet-900/20 font-semibold' : 'bg-white dark:bg-black'}
                    >
                      <td className={cell.rowLabel}>{rowIndex === 5 ? 'Direct PO' : rowHeaders[rowIndex]}</td>
                      {row.map((value, colIndex) => (
                        <td key={colIndex} className={`${cell.td} text-center`}>{value}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section
            label="D"
            title="Indirect PO attainment"
            description="Survey ratings (0–3) from each stakeholder group. The last row is the indirect attainment of each PO."
          >
            <div className="overflow-x-auto">
              <table className="table-auto border-collapse w-full min-w-[700px]">
                <thead className="bg-[#F5F5F5] dark:bg-neutral-800">
                  <tr>
                    <th className={cell.th}>Survey</th>
                    {poHeaderCells}
                  </tr>
                </thead>
                <tbody>
                  {indirectMatrix.map((row, rowIndex) => (
                    <tr key={rowIndex} className="bg-white dark:bg-black">
                      <td className={cell.rowLabel}>{indirectRowLabels[rowIndex]}</td>
                      {row.map((value, colIndex) => (
                        <td key={colIndex} className="border border-neutral-300 dark:border-neutral-700 px-2 py-1.5">
                          <select
                            value={value}
                            onChange={(e) => handleIndirectChange(rowIndex, colIndex, e.target.value)}
                            className={cell.input}
                          >
                            <option value="-">-</option>
                            <option value="0">0</option>
                            <option value="1">1</option>
                            <option value="2">2</option>
                            <option value="3">3</option>
                          </select>
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-violet-50 dark:bg-violet-900/20 font-semibold">
                    <td className={cell.rowLabel}>Indirect PO</td>
                    {indirectAverage.map((value, colIndex) => (
                      <td key={colIndex} className={`${cell.td} text-center`}>{value}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          <StepFooter
            back={tabControlled ? { label: 'CO Attainment', onClick: () => goTo('attainment') } : null}
            next={{ label: subjectId ? 'Save & continue to Overall PO' : 'Continue to Overall PO', onClick: continueToOverall, disabled: saveLoading }}
          >
            {subjectId && (
              <button className={btn.secondary} onClick={savePO} disabled={saveLoading}>
                {saveLoading ? 'Saving…' : 'Save'}
              </button>
            )}
            {saveStatus && (
              <span className={saveStatus === 'Saved' ? 'text-green-600 dark:text-green-400' : 'text-red-500'}>{saveStatus}</span>
            )}
          </StepFooter>
        </>
      )}

      {activeTab === 'overall' && (
        <>
          {subjectId && (
            <div className="mx-6 mt-6">
              {!snapshot && (
                <Notice tone="warn">
                  <strong>Not committed yet.</strong> Check the numbers below, then commit them so this subject can be added in the PO Report Generator.
                </Notice>
              )}
              {snapshot && isStale && (
                <Notice tone="stale">
                  <strong>Out of date.</strong> Last committed {snapshotDate}, but the values have changed since. Commit again to update the report.
                </Notice>
              )}
              {snapshot && !isStale && (
                <Notice tone="ok">
                  <strong>Committed.</strong> Last committed {snapshotDate}.
                </Notice>
              )}
            </div>
          )}
          <Section
            title="Overall PO attainment"
            description="Overall = 80% Direct PO (Step 3 · C) + 20% Indirect PO (Step 3 · D)."
          >
            <div className="overflow-x-auto">
              <table className="table-auto border-collapse w-full min-w-[700px]">
                <thead className="bg-[#F5F5F5] dark:bg-neutral-800">
                  <tr>
                    <th className={cell.th}></th>
                    {poHeaderCells}
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white dark:bg-black">
                    <td className={cell.rowLabel}>Direct PO × 80%</td>
                    {directAvg.map((value, i) => (
                      <td key={i} className={`${cell.td} text-center`}>{value}</td>
                    ))}
                  </tr>
                  <tr className="bg-white dark:bg-black">
                    <td className={cell.rowLabel}>Indirect PO × 20%</td>
                    {indirectAverage.map((value, i) => (
                      <td key={i} className={`${cell.td} text-center`}>{value}</td>
                    ))}
                  </tr>
                  <tr className="bg-violet-50 dark:bg-violet-900/20">
                    <td className={cell.rowLabel}>Overall PO</td>
                    {overall.map((value, i) => (
                      <td key={i} className={`${cell.td} text-center font-semibold`}>{value}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>
          <StepFooter back={{ label: 'Program Outcomes', onClick: () => goTo('po') }}>
            {subjectId && (
              <button
                className={btn.primary}
                onClick={() => commitSnapshot(directAvg, indirectAverage, overall)}
                disabled={commitLoading}
              >
                {commitLoading ? 'Committing…' : snapshot ? 'Save & re-commit to PO report' : 'Save & commit to PO report'}
              </button>
            )}
            {commitStatus && (
              <span className={commitStatus.startsWith('Committed') ? 'text-green-600 dark:text-green-400' : 'text-red-500'}>
                {commitStatus}
              </span>
            )}
          </StepFooter>
        </>
      )}
    </div>
  );
};

export default POGenerator;
