import React, { useMemo, useState } from 'react';
import { Download, Calendar, FileText, AlertTriangle, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { jsPDF } from 'jspdf';

const ExportReports = () => {
  const { inventory, transactions, logs } = useApp();
  const [reportType, setReportType] = useState('transactions');
  const [format, setFormat] = useState('CSV');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');

  const reportConfig = useMemo(() => ({
    transactions: {
      label: 'Transaction History',
      filename: 'transactions',
      getData: () => transactions
    },
    inventory: {
      label: 'Card Inventory Status',
      filename: 'inventory',
      getData: () => inventory
    },
    revenue: {
      label: 'Revenue Summary',
      filename: 'revenue',
      getData: () => transactions.filter((tx) => tx.type === 'CREDIT')
    },
    audit: {
      label: 'Operator Audit Logs',
      filename: 'audit',
      getData: () => logs
    }
  }), [inventory, logs, transactions]);

  const selectedReport = reportConfig[reportType];

  const formatCellValue = (value) => {
    if (value == null) return '';
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  };

  const normalizeRows = (rows) => rows.map((row) => {
    const normalized = {};
    Object.entries(row).forEach(([key, value]) => {
      normalized[key] = formatCellValue(value);
    });
    return normalized;
  });

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportCsv = (rows, filename) => {
    const headers = Object.keys(rows[0]);
    const csvContent = [
      headers.join(','),
      ...rows.map((row) => headers.map((header) => {
        const value = row[header] ?? '';
        return `"${String(value).replace(/"/g, '""')}"`;
      }).join(','))
    ].join('\n');

    downloadBlob(
      new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
      `${filename}.csv`
    );
  };

  const exportPdf = (rows, title, filename) => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 40;
    const lineHeight = 18;
    const rowGap = 10;
    const maxWidth = pageWidth - (margin * 2);
    const generatedAt = new Date().toLocaleString();
    let y = margin;

    const addPageIfNeeded = (requiredHeight = lineHeight) => {
      if (y + requiredHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
    };

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(title, margin, y);
    y += 24;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Generated: ${generatedAt}`, margin, y);
    y += 24;

    rows.forEach((row, index) => {
      const lines = [`${index + 1}.`];
      Object.entries(row).forEach(([key, value]) => {
        const printableKey = key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim();
        const wrapped = doc.splitTextToSize(`${printableKey}: ${value}`, maxWidth - 16);
        lines.push(...wrapped);
      });

      addPageIfNeeded((lines.length * lineHeight) + rowGap);

      doc.setFont('helvetica', 'bold');
      doc.text(`${index + 1}.`, margin, y);
      y += lineHeight;

      doc.setFont('helvetica', 'normal');
      lines.slice(1).forEach((line) => {
        addPageIfNeeded(lineHeight);
        doc.text(line, margin + 12, y);
        y += lineHeight;
      });

      y += rowGap;
    });

    doc.save(`${filename}.pdf`);
  };

  const handleExport = async () => {
    setIsExporting(true);
    setError('');
    
    try {
      const data = selectedReport.getData();
      const rows = normalizeRows(data);
      const dateSuffix = new Date().toISOString().split('T')[0];
      const filename = `report_${selectedReport.filename}_${dateSuffix}`;

      if (rows.length === 0) {
        throw new Error('No data found for the selected report type.');
      }

      if (format === 'PDF') {
        exportPdf(rows, selectedReport.label, filename);
      } else {
        exportCsv(rows, filename);
      }
    } catch (err) {
      setError(err.message || 'Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Data Export & Reporting</h2>
        <p className="text-gray-500">Generate and download CSV/PDF reports.</p>
      </div>

      <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100">
        <h3 className="text-lg font-bold text-gray-800 mb-6">Generate Reports</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Report Type</label>
              <select 
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
              >
                <option value="transactions">Transaction History</option>
                <option value="inventory">Card Inventory Status</option>
                <option value="revenue">Revenue Summary</option>
                <option value="audit">Operator Audit Logs</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date Range</label>
              <div className="flex items-center space-x-2 p-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed">
                <Calendar size={18} />
                <span>Last 30 Days</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Format</label>
              <div className="flex space-x-4">
                <button 
                  onClick={() => setFormat('CSV')}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-lg border transition-all ${
                    format === 'CSV' ? 'bg-blue-50 border-blue-500 text-blue-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${format === 'CSV' ? 'border-blue-500 bg-blue-500' : 'border-gray-300'}`}>
                    {format === 'CSV' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                  </div>
                  <span>CSV (Excel)</span>
                </button>
                <button 
                  onClick={() => setFormat('PDF')}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-lg border transition-all ${
                    format === 'PDF' ? 'bg-blue-50 border-blue-500 text-blue-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${format === 'PDF' ? 'border-blue-500 bg-blue-500' : 'border-gray-300'}`}>
                    {format === 'PDF' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                  </div>
                  <span>PDF</span>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 p-6 rounded-xl border border-blue-100 flex flex-col justify-center items-center text-center">
            <div className="p-4 bg-white rounded-full shadow-sm mb-4 text-blue-600">
              {isExporting ? <Loader2 size={32} className="animate-spin" /> : <FileText size={32} />}
            </div>
            <h4 className="font-semibold text-blue-900">
              {isExporting ? 'Generating...' : 'Ready to Export'}
            </h4>
            <p className="text-sm text-blue-700 mt-2 mb-6">
              This will generate a detailed <strong>{format}</strong> report of <strong>{selectedReport.label}</strong> for the selected period.
            </p>
            
            {error && (
              <div className="mb-4 flex items-center space-x-2 text-red-600 bg-red-50 p-3 rounded-lg border border-red-100 text-xs text-left">
                <AlertTriangle size={14} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button 
              disabled={isExporting}
              onClick={handleExport}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors flex items-center space-x-2 w-full justify-center"
            >
              {isExporting ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />}
              <span>{isExporting ? 'Processing...' : 'Download Report'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExportReports;
