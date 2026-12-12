import { useEffect, useRef, useState } from 'react'
import { checkOllama, getProviders, saveProvider, removeProvider, testProvider } from './ollama.js'
import {
  APP_VERSION,
  AVATAR_COLORS,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  PROFILE_KEY,
  SETTINGS_KEY,
  buildExportPayload,
  clearPrefixedKeys,
  profileInitial,
  collectStorageData,
  formatBytes,
  recordsToCsv,
  storageUsage,
  validateImportPayload,
} from './adminTools.js'

function download(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function stamp() {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
}

function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    return value ?? fallback
  } catch {
    return fallback
  }
}

function ConfirmButton({ label, confirmLabel = 'Click again to confirm', onConfirm, className = 'admin-danger' }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return undefined
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])
  return (
    <button className={`${className} ${armed ? 'armed' : ''}`} onClick={() => {
      if (armed) {
        setArmed(false)
        onConfirm()
      } else setArmed(true)
    }}>{armed ? confirmLabel : label}</button>
  )
}

function StatRow({ label, value }) {
  return <div className="admin-stat"><span>{label}</span><strong>{value}</strong></div>
}

function Section({ eyebrow, title, children }) {
  return (
    <section className="admin-card">
      <div className="admin-card-head"><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>
      {children}
    </section>
  )
}

function parseModelsText(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [id, ...flags] = line.split('|').map((part) => part.trim())
      return { id, vision: flags.some((flag) => /vision|image|multimodal/i.test(flag)) }
    })
    .filter((model) => model.id)
}

function ProviderSection({ onChanged }) {
  const [providers, setProviders] = useState([])
  const [form, setForm] = useState({ id: '', name: '', baseUrl: '', apiKey: '', modelsText: '' })
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState('')

  useEffect(() => {
    getProviders().then((payload) => setProviders(payload.providers || [])).catch(() => {})
  }, [])

  const models = parseModelsText(form.modelsText)

  function patch(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  function editProvider(provider) {
    setStatus('')
    setForm({
      id: provider.id,
      name: provider.name,
      baseUrl: provider.baseUrl,
      apiKey: '',
      modelsText: provider.models.map((model) => `${model.id}${model.vision ? ' | vision' : ''}`).join('\n'),
    })
  }

  async function testConnection() {
    setBusy('test')
    setStatus('Testing the endpoint…')
    try {
      const result = await testProvider({ baseUrl: form.baseUrl, apiKey: form.apiKey })
      if (!result.ok) {
        setStatus(result.error || 'The endpoint did not accept the key.')
      } else {
        setStatus(`Connected — ${result.modelCount} model${result.modelCount === 1 ? '' : 's'} reported${result.models?.length ? `: ${result.models.slice(0, 8).join(', ')}${result.models.length > 8 ? '…' : ''}` : '.'}`)
      }
    } catch (error) {
      setStatus(error.message || 'Could not reach the endpoint.')
    } finally {
      setBusy('')
    }
  }

  async function submit() {
    if (!form.baseUrl.trim() || !models.length || (!form.apiKey.trim() && !form.id)) {
      setStatus('Add a base URL, at least one model, and an API key.')
      return
    }
    setBusy('save')
    setStatus('Saving provider…')
    try {
      const result = await saveProvider({ id: form.id || undefined, name: form.name, baseUrl: form.baseUrl, apiKey: form.apiKey, models })
      setProviders(result.providers || [])
      setForm({ id: '', name: '', baseUrl: '', apiKey: '', modelsText: '' })
      setStatus('Provider saved — its models now appear in every model picker.')
      onChanged?.()
    } catch (error) {
      setStatus(error.message || 'Could not save the provider.')
    } finally {
      setBusy('')
    }
  }

  async function remove(id) {
    try {
      const result = await removeProvider(id)
      setProviders(result.providers || [])
      setStatus('Provider removed.')
      onChanged?.()
    } catch (error) {
      setStatus(error.message || 'Could not remove the provider.')
    }
  }

  return (
    <Section eyebrow="CLOUD PROVIDERS" title="OpenAI-compatible endpoints">
      <p className="admin-note">Add a frontier model behind an OpenAI-compatible API (OpenAI, OpenRouter, Groq, a LiteLLM relay, …). Its models appear in every picker as <code>provider:model</code> — tutor, diagram import, AI Performance all work the same. The API key is stored only in <code>server/providers.json</code> on this machine — never in browser storage or backups — and is sent only to the endpoint you enter.</p>
      {providers.length > 0 && <ul className="admin-provider-list">
        {providers.map((provider) => (
          <li className="admin-provider-row" key={provider.id}>
            <div className="admin-provider-info"><strong>{provider.name}</strong><small>{provider.baseUrl} · {provider.models.length} model{provider.models.length === 1 ? '' : 's'}{provider.models.some((model) => model.vision) ? ' · vision-capable' : ''}</small></div>
            <div className="admin-provider-actions">
              <button className="button button-subtle" onClick={() => editProvider(provider)}>Edit</button>
              <ConfirmButton label="Remove" onConfirm={() => remove(provider.id)} />
            </div>
          </li>
        ))}
      </ul>}
      <div className="admin-provider-form">
        <div className="admin-provider-grid">
          <label className="admin-profile-input"><small>Display name</small><input value={form.name} maxLength={40} placeholder="OpenAI" onChange={patch('name')} /></label>
          <label className="admin-profile-input"><small>Base URL</small><input value={form.baseUrl} maxLength={200} placeholder="https://api.openai.com/v1" onChange={patch('baseUrl')} /></label>
        </div>
        <label className="admin-profile-input"><small>API key{form.id ? ' — leave blank to keep the saved key' : ''}</small><input type="password" value={form.apiKey} maxLength={300} placeholder="sk-…" autoComplete="off" onChange={patch('apiKey')} /></label>
        <label className="admin-profile-input"><small>Models — one per line, add “ | vision” for image-capable models</small><textarea value={form.modelsText} rows={3} placeholder={'gpt-4o | vision\no3-mini'} onChange={patch('modelsText')} /></label>
        <div className="admin-actions">
          <button className="button button-primary" onClick={submit} disabled={busy === 'save'}>{busy === 'save' ? 'Saving…' : form.id ? 'Update provider' : 'Add provider'}</button>
          <button className="button button-subtle" onClick={testConnection} disabled={busy === 'test' || !form.baseUrl.trim()}>{busy === 'test' ? 'Testing…' : 'Test connection'}</button>
          {form.id && <button className="button button-subtle" onClick={() => setForm({ id: '', name: '', baseUrl: '', apiKey: '', modelsText: '' })}>Cancel edit</button>}
        </div>
      </div>
      {status && <p className="admin-import-status" role="status">{status}</p>}
    </Section>
  )
}

export default function AdminPage({ records, inferenceHistory, settings, onSettingsChange, profile, onProfileChange, onResetProgress, onResetInference }) {
  const [models, setModels] = useState([])
  const [ollamaOnline, setOllamaOnline] = useState(null)
  const [modelChoice, setModelChoice] = useState(() => localStorage.getItem('ohmiwatt-ollama-model') || '')
  const [usage, setUsage] = useState(() => storageUsage(localStorage))
  const [importStatus, setImportStatus] = useState('')
  const fileInputRef = useRef(null)

  const mastered = readJson('ohmiwatt-vocabulary-progress', [])
  const courseProgress = readJson('ohmiwatt-course-progress', {})

  function refreshModels() {
    checkOllama()
      .then((status) => {
        setOllamaOnline(status.connected === true || (Array.isArray(status.models) && status.models.length > 0))
        setModels(Array.isArray(status.models) ? status.models : [])
      })
      .catch(() => setOllamaOnline(false))
  }

  useEffect(refreshModels, [])

  function refreshUsage() {
    setUsage(storageUsage(localStorage))
  }

  function saveModel(name) {
    setModelChoice(name)
    try {
      if (name) localStorage.setItem('ohmiwatt-ollama-model', name)
      else localStorage.removeItem('ohmiwatt-ollama-model')
    } catch {
      // storage unavailable — choice applies to this session's reads only
    }
    refreshUsage()
  }

  function updateSettings(patch) {
    onSettingsChange((previous) => ({ ...previous, ...patch }))
  }

  function exportAll() {
    const data = collectStorageData(localStorage)
    const meta = {
      records: records.length,
      inferenceEntries: inferenceHistory.length,
      masteredTerms: Array.isArray(mastered) ? mastered.length : 0,
      completedChapters: Array.isArray(courseProgress.completedChapters) ? courseProgress.completedChapters.length : 0,
      keys: Object.keys(data).length,
      userAgent: navigator.userAgent,
    }
    download(`ohmiwatt-backup-${stamp()}.json`, JSON.stringify(buildExportPayload(data, meta), null, 2))
  }

  function exportHistoryCsv() {
    download(`ohmiwatt-history-${stamp()}.csv`, recordsToCsv(records), 'text/csv')
  }

  function exportInference() {
    download(`ohmiwatt-inference-${stamp()}.json`, JSON.stringify({ app: 'ohmiwatt', exportedAt: new Date().toISOString(), inferenceHistory }, null, 2))
  }

  async function importFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImportStatus('Reading file…')
    try {
      const payload = JSON.parse(await file.text())
      const result = validateImportPayload(payload)
      if (!result.ok) {
        setImportStatus(result.error)
        return
      }
      const count = Object.keys(result.data).length
      if (!window.confirm(`Restore ${count} saved item${count === 1 ? '' : 's'} from ${result.exportedAt ? new Date(result.exportedAt).toLocaleString() : 'this backup'}? This overwrites the matching data stored in this browser.`)) {
        setImportStatus('Import cancelled.')
        return
      }
      for (const [key, value] of Object.entries(result.data)) {
        localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
      }
      setImportStatus(`Restored ${count} item${count === 1 ? '' : 's'}. Reloading…`)
      window.setTimeout(() => window.location.reload(), 700)
    } catch {
      setImportStatus('Could not read that file — it is not valid JSON.')
    }
  }

  function eraseAndReload(label) {
    clearPrefixedKeys(localStorage)
    onResetProgress()
    onResetInference()
    onSettingsChange(() => ({ ...DEFAULT_SETTINGS }))
    setImportStatus(`${label} Reloading…`)
    window.setTimeout(() => window.location.reload(), 700)
  }

  return (
    <div className="admin-page">
      <div className="page-title-row"><div><p className="eyebrow">BEHIND THE CURTAIN</p><h1>Admin &amp; <em>settings.</em></h1><p className="page-description">Export your data, restore a backup, tune preferences, or clear things out. Everything stays on this device.</p></div><span className="level-chip">v{APP_VERSION}</span></div>

      <div className="admin-grid">
        <Section eyebrow="AT A GLANCE" title="Your data on this device">
          <StatRow label="Practice &amp; lab records" value={records.length} />
          <StatRow label="Inference log entries" value={inferenceHistory.length} />
          <StatRow label="Vocabulary terms mastered" value={Array.isArray(mastered) ? mastered.length : 0} />
          <StatRow label="Chapters completed" value={Array.isArray(courseProgress.completedChapters) ? courseProgress.completedChapters.length : 0} />
          <StatRow label="Storage keys in use" value={usage.length} />
        </Section>

        <Section eyebrow="EXPORT" title="Take your data with you">
          <div className="admin-actions">
            <button className="button button-primary" onClick={exportAll}>Download full backup (.json)</button>
            <button className="button button-subtle" onClick={exportHistoryCsv} disabled={!records.length}>Learning history (.csv)</button>
            <button className="button button-subtle" onClick={exportInference} disabled={!inferenceHistory.length}>Inference log (.json)</button>
          </div>
          <p className="admin-note">The backup contains every Ohm I Watt! key in this browser — progress, history, settings, scratch pad, and preferences.</p>
        </Section>

        <Section eyebrow="IMPORT" title="Restore a backup">
          <div className="admin-actions">
            <button className="button button-subtle" onClick={() => fileInputRef.current?.click()}>Choose a backup file…</button>
            <input ref={fileInputRef} type="file" accept=".json,application/json" className="admin-file-input" onChange={importFile} />
          </div>
          <p className="admin-note">Only files exported from Ohm I Watt! are accepted. Matching keys are overwritten, then the app reloads.</p>
          {importStatus && <p className="admin-import-status" role="status">{importStatus}</p>}
        </Section>

        <Section eyebrow="USER SETTINGS" title="Preferences">
          {profile && onProfileChange && <div className="admin-field">
            <span className="admin-field-label">Learner profile</span>
            <div className="admin-profile-row">
              <span className="admin-profile-avatar" style={{ background: profile.avatarColor }}>{profileInitial(profile.name)}</span>
              <label className="admin-profile-input"><small>Display name</small><input value={profile.name} maxLength={40} onChange={(event) => onProfileChange({ ...profile, name: event.target.value })} /></label>
              <label className="admin-profile-input"><small>Tagline</small><input value={profile.tagline} maxLength={60} onChange={(event) => onProfileChange({ ...profile, tagline: event.target.value })} /></label>
            </div>
            <div className="admin-profile-colors" role="group" aria-label="Avatar color">
              {AVATAR_COLORS.map((color) => <button key={color} type="button" className={`admin-profile-swatch ${profile.avatarColor === color ? 'selected' : ''}`} style={{ background: color }} onClick={() => onProfileChange({ ...profile, avatarColor: color })} aria-label={`Avatar color ${color}`} aria-pressed={profile.avatarColor === color} />)}
            </div>
            <small>Shown in the sidebar, dashboard greeting, and exported backups.</small>
          </div>}
          <label className="admin-field">
            <span className="admin-field-label">Local model for tutor &amp; assistant</span>
            <select value={modelChoice} onChange={(event) => saveModel(event.target.value)} disabled={ollamaOnline === false}>
              {models.length === 0 && <option value="">{ollamaOnline === false ? 'Ollama offline' : 'No models found'}</option>}
              {models.map((model) => <option key={model.name} value={model.name}>{model.name}{model.vision ? ' · vision' : ''}</option>)}
              {modelChoice && !models.some((model) => model.name === modelChoice) && <option value={modelChoice}>{modelChoice} (not installed)</option>}
            </select>
            <small>{ollamaOnline === false ? 'Start your local Ollama service to choose a model.' : 'Saved for the tutor, vocabulary lookup, and universal assistant.'}</small>
            {models.length > 0 && <small className="admin-vision-list">{(() => { const vision = models.filter((model) => model.vision); return vision.length ? `Can read diagram images: ${vision.map((model) => model.name).join(', ')}` : 'No vision-capable models installed — pull one like qwen3-vl or llava to read diagram images.' })()}</small>}
          </label>
          <label className="admin-field">
            <span className="admin-field-label">Read-aloud speed <strong className="admin-field-value">{Number(settings.speechRate).toFixed(2)}×</strong></span>
            <input type="range" min="0.5" max="2" step="0.05" value={settings.speechRate} onChange={(event) => updateSettings({ speechRate: Number(event.target.value) })} />
            <small>Applies to the solver's read-aloud, practice feedback, and vocabulary pronunciation.</small>
          </label>
          <label className="admin-field admin-toggle-row">
            <span><span className="admin-field-label">Reduce motion</span><small>Tones down glow pulses and animated transitions across the app.</small></span>
            <button role="switch" aria-checked={settings.reduceMotion} className={`admin-toggle ${settings.reduceMotion ? 'on' : ''}`} onClick={() => updateSettings({ reduceMotion: !settings.reduceMotion })}><span /></button>
          </label>
        </Section>

        <ProviderSection onChanged={refreshModels} />

        <Section eyebrow="STORAGE" title="What's using space">
          <ul className="admin-usage">
            {usage.map((row) => <li key={row.key}><span className="admin-usage-key">{row.key}</span><strong>{formatBytes(row.bytes)}</strong></li>)}
            {usage.length === 0 && <li><span className="admin-usage-key">No saved data yet</span><strong>0 B</strong></li>}
          </ul>
        </Section>

        <Section eyebrow="DANGER ZONE" title="Clear data">
          <div className="admin-danger-list">
            <div className="admin-danger-row"><div><strong>Learning history</strong><small>All practice, quiz, and lab records.</small></div><ConfirmButton label="Clear history" onConfirm={() => { localStorage.removeItem('ohmiwatt-progress'); onResetProgress(); refreshUsage() }} /></div>
            <div className="admin-danger-row"><div><strong>Inference log</strong><small>Saved Ollama performance metrics.</small></div><ConfirmButton label="Clear log" onConfirm={() => { localStorage.removeItem('ohmiwatt-inference-history'); onResetInference(); refreshUsage() }} /></div>
            <div className="admin-danger-row"><div><strong>Scratch pad</strong><small>Saved drawing strokes and notes.</small></div><ConfirmButton label="Clear pad" onConfirm={() => { localStorage.removeItem('ohmiwatt-scratchpad'); refreshUsage() }} /></div>
            <div className="admin-danger-row"><div><strong>Vocabulary mastery</strong><small>Which terms you marked as learned.</small></div><ConfirmButton label="Clear mastery" onConfirm={() => { localStorage.removeItem('ohmiwatt-vocabulary-progress'); refreshUsage() }} /></div>
            <div className="admin-danger-row"><div><strong>Course progress</strong><small>Read chapters and current position.</small></div><ConfirmButton label="Clear course" onConfirm={() => { localStorage.removeItem('ohmiwatt-course-progress'); refreshUsage() }} /></div>
            <div className="admin-danger-row"><div><strong>Calculator memory</strong><small>History, last expression, and mode.</small></div><ConfirmButton label="Clear calculator" onConfirm={() => { ['ohmiwatt-calculator-mode', 'ohmiwatt-calculator-history', 'ohmiwatt-calculator-expression', 'ohmiwatt-calculator-answer', 'ohmiwatt-calculator-angle', 'ohmiwatt-calculator-graph-angle', 'ohmiwatt-calculator-graph', 'ohmiwatt-calculator-x-min', 'ohmiwatt-calculator-x-max'].forEach((key) => localStorage.removeItem(key)); refreshUsage() }} /></div>
            <div className="admin-danger-row"><div><strong>Learner profile</strong><small>Name, tagline, and avatar color.</small></div><ConfirmButton label="Reset profile" onConfirm={() => { localStorage.removeItem(PROFILE_KEY); onProfileChange?.(() => ({ ...DEFAULT_PROFILE })); refreshUsage() }} /></div>
            <div className="admin-danger-row"><div><strong>Settings</strong><small>Speech rate, motion, and model preference.</small></div><ConfirmButton label="Reset settings" onConfirm={() => { localStorage.removeItem(SETTINGS_KEY); localStorage.removeItem('ohmiwatt-ollama-model'); setModelChoice(''); onSettingsChange(() => ({ ...DEFAULT_SETTINGS })); refreshUsage() }} /></div>
            <div className="admin-danger-row nuclear"><div><strong>Erase everything</strong><small>Every Ohm I Watt! key — a clean slate.</small></div><ConfirmButton className="admin-danger nuclear" label="Erase all data" confirmLabel="Erase it all — confirm" onConfirm={() => eraseAndReload('All data erased.')} /></div>
          </div>
        </Section>
      </div>
      <section className="offline-note chip-offline"><span>⚡</span><span>Admin actions only touch this browser's storage. Nothing is uploaded, ever.</span></section>
    </div>
  )
}
