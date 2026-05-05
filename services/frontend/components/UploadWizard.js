import React, { useState, useRef } from 'react'
import Papa from 'papaparse'
import axios from 'axios'
import { api } from '../lib/api'

const CANONICAL_FIELDS = [
  { key: 'date', label: 'Date' },
  { key: 'description', label: 'Description' },
  { key: 'amount', label: 'Amount' },
  { key: 'vendor', label: 'Vendor' },
]

export default function UploadWizard() {
  const [fileName, setFileName] = useState(null)
  const [headers, setHeaders] = useState([])
  const [rows, setRows] = useState([])
  const [mappings, setMappings] = useState({})
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef()

  function handleFiles(files) {
    const f = files[0]
    if (!f) return
    setFileName(f.name)
    Papa.parse(f, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsed = results.data
        const keys = results.meta.fields || []
        setHeaders(keys)
        setRows(parsed.slice(0, 50))
        // initialize mappings heuristically
        const initial = {}
        keys.forEach((k) => {
          const lk = k.toLowerCase()
          if (lk.includes('date')) initial[k] = 'date'
          else if (lk.includes('desc') || lk.includes('note')) initial[k] = 'description'
          else if (lk.includes('amount') || lk.includes('amt')) initial[k] = 'amount'
          else if (lk.includes('vendor') || lk.includes('merchant')) initial[k] = 'vendor'
        })
        setMappings(initial)
      },
      error: (err) => setError(err.message || 'Failed to parse CSV'),
    })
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

  async function commit() {
    setLoading(true)
    setError(null)
    try {
      // Prepare payload: full parsed CSV (not just preview). Reparse to get all rows.
      const fileInput = inputRef.current
      if (!fileInput || !fileInput.files || !fileInput.files[0]) throw new Error('No file')
      const file = fileInput.files[0]
      const parsed = await new Promise((resolve, reject) => {
        Papa.parse(file, { header: true, skipEmptyLines: true, complete: (r) => resolve(r.data), error: (e) => reject(e) })
      })
      const payload = { mappings, rows: parsed }
      await api.uploadCsv(payload)
      alert('Upload successful')
      // reset
      setFileName(null)
      setHeaders([])
      setRows([])
      setMappings({})
      fileInput.value = null
    } catch (err) {
      console.error(err)
      setError(err.message || 'Upload failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div data-testid="upload-wizard" className="p-4 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">CSV Upload</h1>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        className="border-2 border-dashed border-gray-300 rounded-md p-6 text-center cursor-pointer bg-white hover:bg-gray-50"
        onClick={() => inputRef.current?.click()}
      >
        <input data-testid="csv-file-input" ref={inputRef} type="file" accept="text/csv" className="hidden" onChange={onFileChange} />
        <div className="text-sm text-gray-600">Drag & drop CSV here, or click to select file</div>
        {fileName && <div className="mt-2 text-sm text-gray-700">Selected: {fileName}</div>}
      </div>

      {headers.length > 0 && (
        <div className="mt-6">
          <h2 className="text-lg font-medium mb-2">Column mappings</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {headers.map((h) => (
              <div key={h} className="flex items-center justify-between bg-gray-50 p-3 rounded">
                <div className="truncate mr-4">{h}</div>
                <select
                  value={mappings[h] || ''}
                  onChange={(e) => setMapping(h, e.target.value)}
                  className="ml-2 border rounded p-1 text-sm"
                >
                  <option value="">(ignore)</option>
                  {CANONICAL_FIELDS.map((f) => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <h3 className="text-md font-medium mb-2">Preview (first {rows.length} rows)</h3>
            <div className="overflow-auto border rounded">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-100 text-left">
                  <tr>
                    {headers.map((h) => (
                      <th key={h} className="px-2 py-1">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      {headers.map((h) => (
                        <td key={h} className="px-2 py-1 align-top break-words max-w-xs">{r[h]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 flex items-center space-x-3">
            <button
              data-testid="commit-upload"
              onClick={commit}
              disabled={loading}
              className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? 'Uploading...' : 'Commit'}
            </button>
            <button
              onClick={() => {
                setFileName(null); setHeaders([]); setRows([]); setMappings({}); inputRef.current.value = null
              }}
              className="border px-3 py-2 rounded"
            >
              Reset
            </button>
            {error && <div className="text-red-600 ml-2">{error}</div>}
          </div>
        </div>
      )}
    </div>
  )
}
