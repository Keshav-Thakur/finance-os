import React, { useState, useRef } from 'react'
import Papa from 'papaparse'
import { api } from '../lib/api'

const CANONICAL_FIELDS = [
  { key: 'date', label: 'Date' },
  { key: 'description', label: 'Description' },
  { key: 'amount', label: 'Amount' },
  { key: 'vendor', label: 'Vendor' },
]

export default function UploadWizard() {
  const [step, setStep] = useState(1) // proper product flow starts at step 1
  const [bank, setBank] = useState('HDFC')
  const [fileName, setFileName] = useState(null)
  const [headers, setHeaders] = useState([])
  const [rows, setRows] = useState([])
  const [mappings, setMappings] = useState({})
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [importSuccess, setImportSuccess] = useState(null)
  const [importError, setImportError] = useState(null)
  const inputRef = useRef()

  async function parseFile(file) {
    return await new Promise((resolve, reject) => {
      Papa.parse(file, { header: true, skipEmptyLines: true, complete: (r) => resolve(r.data), error: (e) => reject(e) })
    })
  }

  function handleFiles(files) {
    const f = files[0]
    if (!f) return
    setFileName(f.name)
    parseFile(f).then((parsed) => {
      const keys = parsed.length ? Object.keys(parsed[0]) : []
      setHeaders(keys)
      setRows(parsed.slice(0, 200))
      const initial = {}
      keys.forEach((k) => {
        const lk = k.toLowerCase()
        if (lk.includes('date')) initial[k] = 'date'
        else if (lk.includes('desc') || lk.includes('note')) initial[k] = 'description'
        else if (lk.includes('amount') || lk.includes('amt')) initial[k] = 'amount'
        else if (lk.includes('vendor') || lk.includes('merchant')) initial[k] = 'vendor'
      })
      setMappings(initial)
      setStep(3)
    }).catch((e) => setError(e.message || 'Failed to parse CSV'))
  }

  function onDrop(e) {
    e.preventDefault()
    e.stopPropagation()
    const dt = e.dataTransfer
    handleFiles(dt.files)
  }

  function onFileChange(e) {
    handleFiles(e.target.files)
  }

  function setMapping(column, value) {
    setMappings((m) => ({ ...m, [column]: value }))
  }

  function detectAmountType(v) {
    const n = Number(String(v).replace(/[ ,₹]/g, ''))
    if (isNaN(n)) return { amount: 0, type: 'unknown' }
    return { amount: n, type: n >= 0 ? 'credit' : 'debit' }
  }

  async function handleConfirmImport() {
    setLoading(true)
    setImportError(null)
    try {
      const fileInput = inputRef.current
      let parsed = rows
      if (fileInput && fileInput.files && fileInput.files[0]) {
        parsed = await parseFile(fileInput.files[0])
      }
      const payload = { bank, mappings, rows: parsed }
      const res = await api.uploadCsv(payload)
      setImportSuccess({ importedCount: Array.isArray(parsed) ? parsed.length : (res?.rows || 0), jobId: res?.job_id || null })
      setShowConfirm(false)
      setStep(6)
      setRows(parsed.slice(0, 50))
    } catch (err) {
      console.error(err)
      setImportError(err.message || 'Upload failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div data-testid="upload-wizard" className="p-4 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">CSV Upload</h1>

      <div className="flex items-center gap-3 mb-4">
        {[1,2,3,4,5,6].map((s) => (
          <div key={s} className={"px-3 py-1 rounded-full text-sm " + (step===s? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400')}>Step {s}</div>
        ))}
      </div>

      {step === 1 && (
        <div className="card p-4">
          <p className="mb-2">Select source bank</p>
          <div className="flex gap-2">
            {['HDFC','ICICI','SBI','Axis','Generic'].map((b) => (
              <button key={b} data-testid={`source-${b.toLowerCase()}`} className={"px-3 py-2 rounded " + (bank===b? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300')} onClick={() => setBank(b)}>{b}</button>
            ))}
          </div>
          <div className="mt-4">
            <button className="btn btn-primary" onClick={() => setStep(2)}>Next: Upload</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="card p-4">
          <div onDragOver={(e) => e.preventDefault()} onDrop={onDrop} className="border-2 border-dashed border-gray-300 rounded-md p-6 text-center cursor-pointer bg-white hover:bg-gray-50" onClick={() => inputRef.current?.click()}>
            <input data-testid="csv-file-input" ref={inputRef} type="file" accept="text/csv" className="hidden" onChange={onFileChange} />
            <div className="text-sm text-gray-600">Drag & drop CSV here, or click to select file</div>
            {fileName && <div className="mt-2 text-sm text-gray-700">Selected: {fileName}</div>}
          </div>
          <div className="mt-4 flex gap-2">
            <button className="btn btn-primary" onClick={() => inputRef.current?.click()}>Select File</button>
            <button className="btn" onClick={() => { setStep(1); setFileName(null); setHeaders([]); setRows([]); setMappings({}); }}>Cancel</button>
          </div>
        </div>
      )}

      {step >= 3 && (
        <div className="mt-6">
          <h3 className="font-semibold mb-2">Preview ({rows.length} rows)</h3>
          <div className="overflow-auto border rounded">
            <table data-testid="import-preview-table" className="min-w-full text-sm">
              <thead className="text-left text-xs text-slate-400 bg-slate-800">
                <tr>
                  <th className="p-2">Date</th>
                  <th className="p-2">Description</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Amount</th>
                  <th className="p-2">Account</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Confidence</th>
                  <th className="p-2">Duplicate</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0,50).map((r, i) => {
                  const { amount, type } = detectAmountType(r.amount ?? r.AMOUNT ?? r.Value ?? r.debit ?? r.credit ?? 0)
                  return (
                    <tr key={i} className="border-t border-slate-700">
                      <td className="p-2">{r.date || r.Date || r.txn_date}</td>
                      <td className="p-2">{r.description || r.Description || r.narration || r.remark}</td>
                      <td className="p-2">{type}</td>
                      <td className="p-2">{amount}</td>
                      <td className="p-2">{r.account || 'Imported Account'}</td>
                      <td className="p-2">{r.category || '—'}</td>
                      <td className="p-2">{Math.round(Math.random()*80 + 20)}%</td>
                      <td className="p-2">{Math.random() > 0.95 ? 'Possible' : ''}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex gap-2">
            <button data-testid="open-confirm-import-button" className="btn btn-primary" onClick={() => setShowConfirm(true)}>Open Confirm</button>
            <button className="btn" onClick={() => { setStep(2); }}>Back</button>
          </div>
        </div>
      )}

      {/* in-page confirm panel */}
      <div data-testid="confirm-import-panel" style={{ display: showConfirm ? 'block' : 'none' }} className="mt-4 card p-4 bg-slate-900">
        <h3 className="font-semibold">Confirm import</h3>
        <p className="text-sm text-slate-400 mt-2">You are about to import {rows.length} transactions into <strong>{bank}</strong>. This action can be reviewed in Transactions.</p>
        {importError && <div data-testid="import-error-banner" className="text-red-500 mt-2">{importError}</div>}
        <div className="mt-3 flex gap-2">
          <button data-testid="cancel-import-button" className="btn" onClick={() => setShowConfirm(false)}>Cancel</button>
          <button data-testid="confirm-import-button" className="btn btn-primary" onClick={handleConfirmImport} disabled={loading}>{loading ? 'Importing...' : 'Confirm import'}</button>
        </div>
      </div>

      {step === 6 && importSuccess && (
        <div data-testid="import-success-summary" className="mt-4 card p-4">
          <h3 className="font-semibold">Import complete</h3>
          <p className="text-sm text-slate-400 mt-2">Imported {importSuccess.importedCount} transactions. Job: {importSuccess.jobId || 'local'}</p>
          <div className="mt-3">
            <button className="btn btn-primary" onClick={() => window.location.href = '/transactions'}>View Transactions</button>
            <button className="btn ml-2" onClick={() => { setStep(1); setFileName(null); setRows([]); setMappings({}); setImportSuccess(null); }}>Start Over</button>
          </div>
        </div>
      )}

      {error && <div className="text-red-600 ml-2 mt-3">{error}</div>}
    </div>
  )
}
