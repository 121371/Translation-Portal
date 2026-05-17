import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';

import { useCallback, useMemo, useState, useEffect } from 'react';
import { TranslationRow } from '../types/translation';
import * as XLSX from 'xlsx';

interface Props {
  data?: TranslationRow[];
  onSave?: (modifiedData: TranslationRow[]) => Promise<void>;
}

interface ChangeRecord {
  key: string;
  module: string;
  language: string;
  originalValue: string;
  newValue: string;
}

// Test data - Replace with API call
const TEST_DATA: TranslationRow[] = [
  {
    key: 'welcome_message',
    module: 'auth',
    en: 'Welcome to our platform',
    fr: 'Bienvenue sur notre plateforme',
    de: 'Willkommen auf unserer Plattform',
    zh: '欢迎来到我们的平台',
  },
  {
    key: 'login_button',
    module: 'auth',
    en: 'Login',
    fr: 'Connexion',
    de: 'Anmelden',
    zh: '登录',
  },
  {
    key: 'signup_button',
    module: 'auth',
    en: 'Sign Up',
    fr: "S'inscrire",
    de: 'Registrieren',
    zh: '注册',
  },
  {
    key: 'dashboard_title',
    module: 'dashboard',
    en: 'Dashboard',
    fr: 'Tableau de bord',
    de: 'Dashboard',
    zh: '仪表板',
  },
  {
    key: 'total_users',
    module: 'dashboard',
    en: 'Total Users',
    fr: 'Utilisateurs totaux',
    de: 'Gesamtbenutzer',
    zh: '总用户数',
  },
  {
    key: 'export_report',
    module: 'reports',
    en: 'Export Report',
    fr: 'Exporter le rapport',
    de: 'Bericht exportieren',
    zh: '导出报告',
  },
  {
    key: 'error_message',
    module: 'errors',
    en: 'An error occurred',
    fr: 'Une erreur est survenue',
    de: 'Ein Fehler ist aufgetreten',
    zh: '发生错误',
  },
  {
    key: 'success_message',
    module: 'messages',
    en: 'Operation successful',
    fr: 'Opération réussie',
    de: 'Operation erfolgreich',
    zh: '操作成功',
  },
];

export default function TranslationTable({ data, onSave }: Props) {
  const [tableData, setTableData] = useState<TranslationRow[]>(data || TEST_DATA);
  const [search, setSearch] = useState('');
  const [selectedModule, setSelectedModule] = useState<string | null>(null);
  const [modifiedRows, setModifiedRows] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState('');
  const [showChangeReview, setShowChangeReview] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportModule, setExportModule] = useState<string | null>(null);
  const [exportLanguages, setExportLanguages] = useState<Set<string>>(new Set(['en']));
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  useEffect(() => {
    setTableData(data || TEST_DATA);
    setModifiedRows(new Set());
  }, [data]);

  // Calculate all changes
  const changeHistory = useMemo(() => {
    const changes: ChangeRecord[] = [];
    
    tableData.forEach((row) => {
      if (modifiedRows.has(row.key)) {
        const originalRow = (data || TEST_DATA).find((d) => d.key === row.key);
        if (originalRow) {
          (['en', 'fr', 'de', 'zh'] as const).forEach((lang) => {
            if (originalRow[lang] !== row[lang]) {
              changes.push({
                key: row.key,
                module: row.module,
                language: lang,
                originalValue: originalRow[lang],
                newValue: row[lang],
              });
            }
          });
        }
      }
    });
    
    return changes;
  }, [tableData, modifiedRows, data]);

  const revertSpecificChange = useCallback(
    (change: ChangeRecord) => {
      setTableData((old) => {
        const updated = old.map((row) => {
          if (row.key === change.key) {
            return {
              ...row,
              [change.language]: change.originalValue,
            };
          }
          return row;
        });
        
        const originalRow = (data || TEST_DATA).find((d) => d.key === change.key);
        if (originalRow) {
          setModifiedRows((prev) => {
            const newSet = new Set(prev);
            
            const isFullyReverted = (['en', 'fr', 'de', 'zh'] as const).every(
              (lang) => {
                if (lang === change.language) {
                  return originalRow[lang] === change.originalValue;
                }
                return originalRow[lang] === updated.find((r) => r.key === change.key)?.[lang];
              }
            );
            
            if (isFullyReverted) {
              newSet.delete(change.key);
            }
            
            return newSet;
          });
        }
        
        return updated;
      });
    },
    [data]
  );

  const updateCell = useCallback(
    (
      rowIndex: number,
      columnId: keyof TranslationRow,
      value: string
    ) => {
      setTableData((old) => {
        const newData = [...old];
        const row = newData[rowIndex];
        
        if (!row) return old;

        newData[rowIndex] = {
          ...row,
          [columnId]: value,
        };

        setModifiedRows((prev) => new Set(prev).add(row.key));
        setSaveStatus('idle');

        return newData;
      });
    },
    []
  );

  const handleSave = useCallback(async () => {
    try {
      setIsSaving(true);
      
      const modifiedData = tableData.filter((row) =>
        modifiedRows.has(row.key)
      );

      if (modifiedData.length === 0) {
        setSaveStatus('idle');
        return;
      }

      // Prepare payload for API
      const payload = {
        translations: modifiedData.map((row) => {
          const originalRow = (data || TEST_DATA).find((d) => d.key === row.key);
          return {
            key: row.key,
            module: row.module,
            changes: {
              en: originalRow?.en !== row.en ? { old: originalRow?.en, new: row.en } : null,
              fr: originalRow?.fr !== row.fr ? { old: originalRow?.fr, new: row.fr } : null,
              de: originalRow?.de !== row.de ? { old: originalRow?.de, new: row.de } : null,
              zh: originalRow?.zh !== row.zh ? { old: originalRow?.zh, new: row.zh } : null,
            },
          };
        }),
      };

      console.log('📤 Sending to API:', payload);

      // Call the onSave callback if provided
      if (onSave) {
        await onSave(modifiedData);
      } else {
        // TODO: Replace with actual API call
        // const response = await fetch('/api/translations/create-pr', {
        //   method: 'POST',
        //   headers: {
        //     'Content-Type': 'application/json',
        //   },
        //   body: JSON.stringify(payload),
        // });
        
        // if (!response.ok) {
        //   throw new Error('Failed to create PR');
        // }
        
        // const result = await response.json();
        // console.log('✓ PR Created:', result);
        
        // Simulating API delay for demo
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      setSaveStatus('success');
      setSaveMessage(`✓ PR created successfully with ${modifiedData.length} translation(s) updated!`);
      setModifiedRows(new Set());
      setShowChangeReview(false);
      
      setTimeout(() => setSaveStatus('idle'), 4000);
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(`✗ Error: ${error instanceof Error ? error.message : 'Failed to save changes'}`);
      console.error('Save failed:', error);
    } finally {
      setIsSaving(false);
    }
  }, [tableData, modifiedRows, data, onSave]);

  const handleDiscard = useCallback(() => {
    setTableData(data || TEST_DATA);
    setModifiedRows(new Set());
    setSaveStatus('idle');
    setSaveMessage('');
    setShowChangeReview(false);
    setShowDiscardConfirm(false);
  }, [data]);

  // Toggle language selection
  const toggleLanguage = (lang: string) => {
    const newLangs = new Set(exportLanguages);
    if (newLangs.has(lang)) {
      newLangs.delete(lang);
    } else {
      newLangs.add(lang);
    }
    setExportLanguages(newLangs);
  };

  // Export to Excel
  const handleExportExcel = useCallback(() => {
    if (!exportModule || exportLanguages.size === 0) {
      alert('Please select module and at least one language');
      return;
    }

    const filteredData = tableData.filter((row) => row.module === exportModule);
    
    const exportData = filteredData.map((row) => {
      const originalRow = (data || TEST_DATA).find((d) => d.key === row.key);
      
      const rowData: any = {
        'Key': row.key,
        'Module': row.module,
      };

      // Add selected languages with current and original values
      Array.from(exportLanguages).sort().forEach((lang) => {
        const isModified = modifiedRows.has(row.key);
        rowData[`${lang.toUpperCase()}`] = row[lang as keyof TranslationRow];
        rowData[`${lang.toUpperCase()} (Original)`] = originalRow?.[lang as keyof TranslationRow] || '';
        rowData[`${lang.toUpperCase()} (Status)`] = isModified ? 'Modified' : 'Original';
      });

      return rowData;
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Translations');

    // Calculate column widths dynamically
    const colWidths = [
      { wch: 30 }, // Key
      { wch: 15 }, // Module
    ];
    
    Array.from(exportLanguages).sort().forEach(() => {
      colWidths.push({ wch: 40 }); // Current value
      colWidths.push({ wch: 40 }); // Original value
      colWidths.push({ wch: 12 }); // Status
    });

    worksheet['!cols'] = colWidths;

    const langStr = Array.from(exportLanguages).sort().join('-');
    const fileName = `translations_${exportModule}_${langStr}_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(workbook, fileName);

    setShowExportModal(false);
    setExportModule(null);
    setExportLanguages(new Set(['en']));
  }, [tableData, data, modifiedRows, exportModule, exportLanguages]);

  // Import from Excel
  const handleImportExcel = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const fileData = e.target?.result;
        const workbook = XLSX.read(fileData, { type: 'binary' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

        if (jsonData.length === 0) {
          alert('No data found in the file');
          return;
        }

        // Find language columns (EN, FR, DE, ZH) - excluding "Original" and "Status" columns
        const langColumns = Object.keys(jsonData[0]).filter(
          (key) =>
            ['EN', 'FR', 'DE', 'ZH'].includes(key) &&
            !key.includes('Original') &&
            !key.includes('Status')
        );

        if (langColumns.length === 0) {
          alert('No language columns found (EN, FR, DE, ZH)');
          return;
        }

        setTableData((old) => {
          const updated = [...old];
          
          jsonData.forEach((row) => {
            const existingRowIndex = updated.findIndex((r) => r.key === row.Key);
            if (existingRowIndex !== -1) {
              langColumns.forEach((langCol) => {
                const lang = langCol.toLowerCase() as 'en' | 'fr' | 'de' | 'zh';
                const newValue = row[langCol] || '';
                updated[existingRowIndex] = {
                  ...updated[existingRowIndex],
                  [lang]: newValue,
                };
              });
              setModifiedRows((prev) => new Set(prev).add(row.Key));
            }
          });

          return updated;
        });

        setSaveStatus('idle');
        alert(`✓ Imported ${jsonData.length} translations in ${langColumns.length} language(s) successfully!`);
      } catch (error) {
        console.error('Import failed:', error);
        alert('Failed to import file. Please check the format.');
      }
    };

    reader.readAsBinaryString(file);
    event.target.value = '';
  }, []);

  const columns = useMemo<ColumnDef<TranslationRow>[]>(
    () => [
      {
        accessorKey: 'key',
        header: 'Key',
        size: 200,
      },
      {
        accessorKey: 'module',
        header: 'Module',
        size: 120,
      },
      ...['en', 'fr', 'de', 'zh'].map((lang) => ({
        accessorKey: lang,
        header: lang.toUpperCase(),
        size: 250,
        cell: ({ getValue, row, column }: any) => (
          <input
            className="w-full rounded border border-gray-300 px-2 py-1 focus:outline-none focus:ring-2 text-sm"
            style={{ '--tw-ring-color': '#581d74' } as any}
            value={getValue() as string}
            onChange={(e) =>
              updateCell(
                row.index,
                column.id as keyof TranslationRow,
                e.target.value
              )
            }
            onBlur={(e) => {
              const trimmedValue = e.target.value.trim();
              if (trimmedValue !== (getValue() as string)) {
                updateCell(
                  row.index,
                  column.id as keyof TranslationRow,
                  trimmedValue
                );
              }
            }}
          />
        ),
      })),
    ],
    [updateCell]
  );

  const modules = useMemo(() => {
    return Array.from(new Set(tableData.map((row) => row.module))).sort();
  }, [tableData]);

  const filteredData = useMemo(() => {
    return tableData.filter((item) => {
      const matchesSearch = item.key
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesModule = !selectedModule || item.module === selectedModule;
      return matchesSearch && matchesModule;
    });
  }, [tableData, search, selectedModule]);

  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-4 p-4">
      {/* Module Filter Section */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex gap-2 items-center flex-wrap">
          <span className="text-sm font-semibold text-gray-700">Modules:</span>
          <button
            onClick={() => setSelectedModule(null)}
            className={`px-3 py-1 rounded text-sm font-medium transition ${
              selectedModule === null
                ? 'text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
            style={{
              backgroundColor: selectedModule === null ? '#581d74' : 'transparent',
            }}
          >
            All
          </button>
          {modules.map((module) => (
            <button
              key={module}
              onClick={() => setSelectedModule(module)}
              className={`px-3 py-1 rounded text-sm font-medium transition ${
                selectedModule === module
                  ? 'text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
              style={{
                backgroundColor: selectedModule === module ? '#581d74' : 'transparent',
              }}
            >
              {module}
            </button>
          ))}
        </div>

        <div 
          className="rounded px-3 py-1 text-sm font-semibold border"
          style={{
            backgroundColor: '#581d7415',
            color: '#581d74',
            borderColor: '#581d74',
          }}
        >
          📝 Modified: {modifiedRows.size}
        </div>
      </div>

      {/* Search Section */}
      <input
        placeholder="🔍 Search translation key..."
        className="w-full rounded border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2"
        style={{ '--tw-ring-color': '#581d74' } as any}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {/* Status Messages */}
      {saveStatus === 'success' && (
        <div className="rounded-lg bg-green-100 px-4 py-3 text-green-800 font-medium border border-green-300">
          {saveMessage}
        </div>
      )}
      {saveStatus === 'error' && (
        <div className="rounded-lg bg-red-100 px-4 py-3 text-red-800 font-medium border border-red-300">
          {saveMessage}
        </div>
      )}

      {/* Change Review Panel */}
      {showChangeReview && changeHistory.length > 0 && (
        <div 
          className="rounded-lg border-2 p-4"
          style={{
            borderColor: '#581d74',
            backgroundColor: '#581d7410',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold" style={{ color: '#581d74' }}>
              📋 Review Changes
            </h3>
            <button
              onClick={() => setShowChangeReview(false)}
              className="font-bold text-xl"
              style={{ color: '#581d74' }}
            >
              ×
            </button>
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto">
            {changeHistory.map((change, idx) => (
              <div
                key={`${change.key}-${change.language}-${idx}`}
                className="rounded bg-white p-3 border flex items-center justify-between gap-3"
                style={{ borderColor: '#581d74' }}
              >
                <div className="flex-1 text-sm">
                  <div className="font-semibold text-gray-800">
                    {change.key} <span className="text-gray-500 text-xs">({change.module})</span>
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    <span 
                      className="inline-block px-2 py-1 rounded mr-2 font-medium"
                      style={{
                        backgroundColor: '#581d7420',
                        color: '#581d74',
                      }}
                    >
                      {change.language.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1">
                    <div className="text-red-600 line-through text-xs">
                      Old: {change.originalValue || '(empty)'}
                    </div>
                    <div className="text-green-600 text-xs">
                      New: {change.newValue || '(empty)'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => revertSpecificChange(change)}
                  className="px-3 py-1 rounded text-white text-xs font-medium whitespace-nowrap transition hover:opacity-90"
                  style={{ backgroundColor: '#581d74' }}
                >
                  Revert
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 text-sm" style={{ color: '#581d74' }}>
            Total changes: <span className="font-bold">{changeHistory.length}</span>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="rounded-lg bg-white p-6 shadow-lg max-w-md w-full mx-4 max-h-96 overflow-y-auto">
            <h3 className="text-xl font-bold mb-4" style={{ color: '#581d74' }}>
              📥 Export to Excel
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Select Module:
                </label>
                <select
                  value={exportModule || ''}
                  onChange={(e) => setExportModule(e.target.value || null)}
                  className="w-full rounded border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2"
                  style={{ '--tw-ring-color': '#581d74' } as any}
                >
                  <option value="">-- Choose Module --</option>
                  {modules.map((module) => (
                    <option key={module} value={module}>
                      {module}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  Select Languages:
                </label>
                <div className="space-y-2">
                  {['en', 'fr', 'de', 'zh'].map((lang) => (
                    <label key={lang} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exportLanguages.has(lang)}
                        onChange={() => toggleLanguage(lang)}
                        className="w-4 h-4 rounded border-gray-300"
                        style={{ accentColor: '#581d74' }}
                      />
                      <span className="text-sm font-medium text-gray-700">
                        {lang === 'en' && 'English (EN)'}
                        {lang === 'fr' && 'French (FR)'}
                        {lang === 'de' && 'German (DE)'}
                        {lang === 'zh' && 'Chinese (ZH)'}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div 
                className="text-xs p-2 rounded border"
                style={{
                  backgroundColor: '#581d7410',
                  color: '#581d74',
                  borderColor: '#581d74',
                }}
              >
                💡 Export will include ALL labels (modified and original) with current values, original values, and status for reference.
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowExportModal(false)}
                className="flex-1 px-4 py-2 rounded border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleExportExcel}
                disabled={!exportModule || exportLanguages.size === 0}
                className="flex-1 px-4 py-2 rounded text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition hover:opacity-90"
                style={{ backgroundColor: '#581d74' }}
              >
                Download Excel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discard Confirmation Modal */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="rounded-lg bg-white p-6 shadow-lg max-w-sm w-full mx-4">
            <div 
              className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full"
              style={{ backgroundColor: '#581d7420' }}
            >
              <span className="text-2xl">⚠️</span>
            </div>
            
            <h3 className="text-lg font-bold text-gray-800 text-center mb-2">
              Discard All Changes?
            </h3>
            
            <p className="text-sm text-gray-600 text-center mb-6">
              You are about to discard <span className="font-semibold">{modifiedRows.size} modification(s)</span>. This action cannot be undone.
            </p>

            <div 
              className="space-y-2 rounded p-3 mb-6 max-h-32 overflow-y-auto border"
              style={{
                backgroundColor: '#581d7410',
                borderColor: '#581d74',
              }}
            >
              <p className="text-xs font-semibold text-gray-700 mb-2">Modified items:</p>
              {Array.from(modifiedRows).map((key) => (
                <div key={key} className="text-xs text-gray-600">
                  • {key}
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowDiscardConfirm(false)}
                className="flex-1 px-4 py-2 rounded border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDiscard}
                className="flex-1 px-4 py-2 rounded text-white font-medium transition hover:opacity-90"
                style={{ backgroundColor: '#581d74' }}
              >
                Yes, Discard All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-gray-300 bg-white shadow-sm">
        <table className="w-full border-collapse">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} style={{ backgroundColor: '#581d7410' }}>
                {headerGroup.headers.map((header) => (
                  <th 
                    key={header.id} 
                    className="border border-gray-300 px-4 py-3 text-left font-semibold"
                    style={{
                      color: '#581d74',
                      backgroundColor: '#581d7410',
                      width: header.getSize(),
                    }}
                  >
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext()
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td 
                  colSpan={columns.length} 
                  className="text-center py-8 text-gray-500"
                >
                  No translations found
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b hover:bg-gray-50">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="border border-gray-300 px-4 py-2">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between gap-3 pt-4 flex-wrap">
        <div className="flex gap-3 flex-wrap">
          <button
            onClick={() => setShowExportModal(true)}
            className="px-4 py-2 rounded text-white font-medium transition shadow-sm hover:opacity-90"
            style={{ backgroundColor: '#581d74' }}
          >
            📥 Export to Excel
          </button>

          <label 
            className="px-4 py-2 rounded text-white font-medium transition cursor-pointer shadow-sm hover:opacity-90"
            style={{ backgroundColor: '#581d74' }}
          >
            📤 Import from Excel
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="hidden"
            />
          </label>

          <button
            onClick={() => setShowChangeReview(!showChangeReview)}
            disabled={modifiedRows.size === 0}
            className="px-4 py-2 rounded text-white font-medium transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
            style={{ backgroundColor: '#581d74' }}
          >
            📋 Review Changes ({changeHistory.length})
          </button>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => setShowDiscardConfirm(true)}
            disabled={modifiedRows.size === 0 || isSaving}
            className="px-4 py-2 rounded border-2 font-medium transition disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
            style={{
              borderColor: '#581d74',
              color: '#581d74',
            }}
          >
            Discard All
          </button>
          <button
            onClick={handleSave}
            disabled={modifiedRows.size === 0 || isSaving}
            className="px-4 py-2 rounded text-white font-medium transition flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
            style={{ backgroundColor: '#581d74' }}
          >
            {isSaving && <span className="animate-spin">⚙️</span>}
            {isSaving ? 'Saving...' : `Save Changes (${modifiedRows.size})`}
          </button>
        </div>
      </div>
    </div>
  );
}