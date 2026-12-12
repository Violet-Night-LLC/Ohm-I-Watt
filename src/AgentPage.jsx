import { useEffect, useRef, useState } from 'react'
import { askOllamaStream, checkOllama, combineAgentRuntime, getInferenceMetrics, getOllamaMetrics } from './ollama.js'
import { MAX_TUTOR_IMAGES, pickImageFiles, readImageFile } from './imageFiles.js'
import MathContent from './MathContent.jsx'
import AiDisclaimer from './AiDisclaimer.jsx'
import './agent-output.css'

const EXAMPLES = [
  { label: 'Drift velocity', prompt: 'A copper wire carries 2 A through a 1 mm^2 cross-section. With n = 8.5e28 free electrons per cubic metre, find the drift velocity and explain why it is so small.' },
  { label: 'Series-parallel circuit', prompt: 'Two resistors of 6 ohm and 3 ohm are in parallel, in series with a 4 ohm resistor across a 12 V battery. Find the total current and the voltage across the parallel pair.' },
  { label: 'Diode forward bias', prompt: 'Explain why a silicon diode needs about 0.7 V of forward bias before it conducts, and what happens to the depletion region.' },
]

const WALKTHROUGH_STAGES = [
  { label: 'Problem focus', pattern: /^##\s*Problem focus/im },
  { label: 'Rule or principle', pattern: /^##\s*Rule or principle/im },
  { label: 'Work', pattern: /^##\s*Work/im },
  { label: 'Evaluation', pattern: /^##\s*Evaluation/im },
  { label: 'Check', pattern: /^##\s*Check/im },
]

function getWalkthroughStage(answer) {
  let stage = -1
  WALKTHROUGH_STAGES.forEach((item, index) => {
    if (item.pattern.test(answer)) stage = index
  })
  return Math.max(0, stage)
}

function formatBytes(bytes) {
  if (!bytes) return '—'
  const gibibytes = bytes / 1024 ** 3
  return gibibytes >= 0.1 ? `${gibibytes.toFixed(1)} GiB` : `${(bytes / 1024 ** 2).toFixed(0)} MiB`
}

function formatDuration(milliseconds) {
  if (!Number.isFinite(milliseconds)) return '—'
  return milliseconds < 1000 ? `${Math.round(milliseconds)} ms` : `${(milliseconds / 1000).toFixed(1)} s`
}

function AgentIcon({ name }) {
  const path = name === 'pencil'
    ? <path d="m4 20 4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z" />
    : name === 'image'
    ? <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10.5" r="1.5" /><path d="m21 15-5-5-9 9" /></>
    : name === 'copy'
      ? <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>
    : <><path d="M5 12h14M13 6l6 6-6 6" /></>
  return <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{path}</svg>
}

function WalkthroughProgress({ answer, running, workStatus }) {
  const encountered = WALKTHROUGH_STAGES.map((stage) => stage.pattern.test(answer))
  const activeIndex = encountered.lastIndexOf(true) < 0 ? 0 : encountered.lastIndexOf(true)
  const activeLabel = WALKTHROUGH_STAGES[activeIndex].label
  const complete = !running && /complete/i.test(workStatus)
  return <section className="agent-walkthrough" aria-label="Learner-facing solution walkthrough">
    <div className="agent-walkthrough-header" role="status" aria-live="polite"><span className={`agent-stream-indicator ${running ? 'active' : complete ? 'complete' : ''}`} /><div><strong>{running ? `Working on: ${activeLabel}` : complete ? 'Walkthrough ready to review' : 'Partial walkthrough'}</strong><span>{running ? workStatus || 'Generating visible solution steps…' : workStatus || 'Review the visible work below.'}</span></div></div>
    <ol>{WALKTHROUGH_STAGES.map((stage, index) => {
      const reached = encountered[index]
      const state = reached ? index < activeIndex || !running ? 'complete' : 'active' : ''
      return <li className={state} aria-current={state === 'active' ? 'step' : undefined} key={stage.label}><span>{state === 'complete' ? '✓' : index + 1}</span>{stage.label}</li>
    })}</ol>
  </section>
}

export default function AgentPage({ inferenceHistory, onInference }) {
  const [runtime, setRuntime] = useState(null)
  const [checking, setChecking] = useState(true)
  const [model, setModel] = useState(() => localStorage.getItem('ohmiwatt-ollama-model') || '')
  const [prompt, setPrompt] = useState(EXAMPLES[0].prompt)
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const [showWalkthrough, setShowWalkthrough] = useState(true)
  const [workStatus, setWorkStatus] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const [compareMode, setCompareMode] = useState(false)
  const [compareSelection, setCompareSelection] = useState([])
  const [compareRuns, setCompareRuns] = useState([])
  const [attachments, setAttachments] = useState([])
  const abortRef = useRef(null)
  const fileInputRef = useRef(null)

  async function refreshRuntime() {
    setChecking(true)
    try {
      const health = await checkOllama()
      const telemetry = health.connected ? await getOllamaMetrics().catch(() => null) : null
      const result = combineAgentRuntime(health, telemetry)
      setRuntime(result)
      setModel((current) => result.installedModels?.some((item) => item.name === current)
        ? current
        : result.installedModels?.find((item) => item.name === 'qwen2.5:3b')?.name
          || result.installedModels?.[0]?.name
          || '')
    } catch {
      setRuntime({ connected: false, installedModels: [], runningModels: [] })
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    refreshRuntime()
    const timer = window.setInterval(refreshRuntime, 15000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (model) localStorage.setItem('ohmiwatt-ollama-model', model)
  }, [model])

  function buildUserMessage() {
    const images = attachments.map((item) => item.dataUrl.split(',')[1])
    return {
      role: 'user',
      content: prompt.trim() || '(attached diagram — please read it)',
      ...(images.length ? { images } : {}),
    }
  }

  async function attachImages(fileList) {
    const files = pickImageFiles(fileList, Math.max(0, MAX_TUTOR_IMAGES - attachments.length))
    if (!files.length) return
    try {
      const dataUrls = await Promise.all(files.map(readImageFile))
      setAttachments((current) => [...current, ...dataUrls.map((dataUrl) => ({ dataUrl }))].slice(0, MAX_TUTOR_IMAGES))
    } catch {
      setError('Could not read that image — try a PNG or JPEG file.')
    }
  }

  function visionWarning() {
    if (!attachments.length) return ''
    const installed = runtime?.installedModels || []
    const nonVision = compareMode
      ? compareSelection.filter((name) => !installed.find((item) => item.name === name)?.vision)
      : installed.find((item) => item.name === model)?.vision ? [] : [model]
    if (!nonVision.length) return ''
    return `${nonVision.join(', ')} ${nonVision.length > 1 ? 'are' : 'is'} not vision-capable — attached diagrams will be ignored.`
  }

  async function runExample(event) {
    event.preventDefault()
    if (!runtime?.connected || !model || (!prompt.trim() && !attachments.length) || running) return
    const userMessage = buildUserMessage()
    setRunning(true)
    setError('')
    setAnswer('')
    setCopyStatus('')
    setAttachments([])
    setWorkStatus('Connecting to the selected local model…')
    const startedAt = performance.now()
    const controller = new AbortController()
    abortRef.current = controller
    let partialAnswer = ''
    try {
      const result = await askOllamaStream({
        model,
        messages: [userMessage],
        context: '',
        walkthrough: showWalkthrough,
        signal: controller.signal,
        onStarted: () => setWorkStatus('The model is generating the learner-facing walkthrough…'),
        onToken: (token) => {
          partialAnswer += token
          setAnswer((current) => current + token)
        },
      })
      const metrics = getInferenceMetrics(result, [userMessage], '', performance.now() - startedAt)
      setAnswer(result.message)
      onInference({ model: result.model, ...metrics, timestamp: new Date().toISOString() })
      setWorkStatus('Walkthrough complete.')
    } catch (requestError) {
      if (controller.signal.aborted) {
        const metrics = getInferenceMetrics({ message: partialAnswer }, [userMessage], '', performance.now() - startedAt)
        if (partialAnswer.trim()) onInference({ model, ...metrics, timestamp: new Date().toISOString() })
        setWorkStatus(partialAnswer.trim() ? 'Generation stopped — partial work is shown.' : 'Generation stopped before a reply arrived.')
      } else {
        setError(requestError.message)
        setWorkStatus(partialAnswer ? 'The stream stopped early; partial work is shown.' : '')
      }
    } finally {
      setRunning(false)
      if (abortRef.current === controller) abortRef.current = null
      refreshRuntime()
    }
  }

  function stopGeneration() {
    abortRef.current?.abort()
  }

  function toggleCompareModel(name) {
    setCompareSelection((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name])
  }

  async function runComparison() {
    if (!runtime?.connected || compareSelection.length < 2 || (!prompt.trim() && !attachments.length) || running) return
    const userMessage = buildUserMessage()
    const queue = compareSelection.map((name) => ({ name, status: 'queued', answer: '', metrics: null, elapsedMs: null, error: '' }))
    setCompareRuns(queue)
    setRunning(true)
    setError('')
    setAnswer('')
    setAttachments([])
    const controller = new AbortController()
    abortRef.current = controller
    for (const entry of queue) {
      if (controller.signal.aborted) {
        setCompareRuns((runs) => runs.map((run) => run.status === 'queued' ? { ...run, status: 'skipped', error: 'Stopped.' } : run))
        break
      }
      const startedAt = performance.now()
      let partial = ''
      setCompareRuns((runs) => runs.map((run) => run.name === entry.name ? { ...run, status: 'running' } : run))
      try {
        const result = await askOllamaStream({
          model: entry.name,
          messages: [userMessage],
          context: '',
          walkthrough: showWalkthrough,
          signal: controller.signal,
          onToken: (token) => {
            partial += token
            setCompareRuns((runs) => runs.map((run) => run.name === entry.name ? { ...run, answer: run.answer + token } : run))
          },
        })
        const metrics = getInferenceMetrics(result, [userMessage], '', performance.now() - startedAt)
        onInference({ model: result.model, ...metrics, timestamp: new Date().toISOString() })
        setCompareRuns((runs) => runs.map((run) => run.name === entry.name ? { ...run, status: 'done', answer: result.message, metrics, elapsedMs: performance.now() - startedAt } : run))
      } catch (requestError) {
        const aborted = controller.signal.aborted
        if (aborted && partial.trim()) {
          const metrics = getInferenceMetrics({ message: partial }, [userMessage], '', performance.now() - startedAt)
          onInference({ model: entry.name, ...metrics, timestamp: new Date().toISOString() })
        }
        setCompareRuns((runs) => runs.map((run) => run.name === entry.name ? { ...run, status: aborted ? 'stopped' : 'error', error: aborted ? 'Stopped.' : requestError.message } : run))
      }
    }
    setRunning(false)
    if (abortRef.current === controller) abortRef.current = null
    refreshRuntime()
  }

  async function copyAnswer() {
    if (!answer) return
    try {
      await navigator.clipboard.writeText(answer)
      setCopyStatus('Agent output copied.')
    } catch {
      setCopyStatus('Clipboard access failed. Select the output and copy it manually.')
    }
  }

  const lastInference = inferenceHistory[0]
  return (
    <div className="agent-page">
      <div className="page-title-row">
        <div><p className="eyebrow">LOCAL MODEL CONTROL ROOM</p><h1>AI performance <em>workbench.</em></h1><p className="page-description">Inspect Ollama runtime health, measure inference, and experiment with electronics bench tools.</p></div>
        <span className={`level-chip agent-status ${runtime?.connected ? 'connected' : 'offline'}`}><span className="tutor-connection-dot" />{checking ? 'Refreshing metrics' : runtime?.connected ? (runtime.localConnected ? 'Local runtime connected' : 'Cloud providers connected') : 'Ollama unavailable'}</span>
      </div>

      <section className="agent-metric-grid" aria-label="Ollama runtime overview">
        <AgentMetric label="Ollama version" value={runtime?.version || '—'} note={runtime?.telemetryAvailable ? 'Local runtime' : 'Runtime details unavailable'} />
        <AgentMetric label="Installed models" value={runtime?.installedModelCount ?? '—'} note="Chat-capable models" />
        <AgentMetric label="Models in memory" value={runtime?.telemetryAvailable ? runtime.runningModelCount : '—'} note={runtime?.telemetryAvailable ? 'Currently loaded' : 'Runtime details unavailable'} />
        <AgentMetric label="Latest generation" value={lastInference?.tokensPerSecond ? `${lastInference.metricsSource === 'estimate' ? '≈' : ''}${lastInference.tokensPerSecond.toFixed(1)} tok/s` : '—'} note={lastInference ? `${lastInference.completionTokens} ${lastInference.metricsSource === 'estimate' ? 'estimated ' : ''}output tokens` : 'Run a local inference'} />
      </section>

      <section className="agent-model-panel">
        <div className="agent-section-heading"><div><p className="eyebrow">RUNTIME TELEMETRY</p><h2>Models currently running</h2></div><button className="button button-subtle" onClick={refreshRuntime} disabled={checking}>{checking ? 'Refreshing…' : 'Refresh metrics'}</button></div>
        {!runtime?.telemetryAvailable && runtime?.localConnected && <p className="agent-telemetry-warning">Ollama is available for tutoring. Detailed running-model telemetry is temporarily unavailable; the local calculator and inference playground remain ready.</p>}
        {runtime?.runningModels?.length ? <div className="agent-model-list">{runtime.runningModels.map((item) => { const vramShare = item.sizeBytes ? Math.min(100, Math.round(item.vramBytes / item.sizeBytes * 100)) : 0; return <article className="agent-model-row" key={`${item.name}-${item.expiresAt}`}><span className="agent-model-dot" /><div className="agent-model-name"><strong>{item.name}</strong><small>{[item.parameterSize, item.family, item.quantization, item.format].filter(Boolean).join(' · ') || 'Loaded in local Ollama memory'}</small></div><div className="agent-model-stat"><small>MODEL SIZE</small><strong>{formatBytes(item.sizeBytes)}</strong></div><div className="agent-model-stat"><small>VRAM</small><strong>{formatBytes(item.vramBytes)}</strong></div><div className="agent-model-stat"><small>CONTEXT</small><strong>{item.contextLength ? `${item.contextLength.toLocaleString()} tokens` : '—'}</strong></div><div className="agent-model-stat"><small>GPU RESIDENT</small><strong>{vramShare}%</strong></div><div className="agent-model-stat"><small>EXPIRES</small><strong>{item.expiresAt ? new Date(item.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'}</strong></div></article> })}</div> : <div className="agent-empty-models"><span className="agent-pulse" /><p>{runtime?.connected ? runtime.telemetryAvailable ? 'No model is currently loaded. Run a tutor request to load one.' : 'No runtime model list yet. You can still run an inference to refresh the metrics.' : 'Start Ollama locally to see model runtime and memory metrics.'}</p></div>}
      </section>

      <div className="agent-workbench-grid">
        <section className="agent-playground">
          <div className="agent-section-heading"><div><p className="eyebrow">LOCAL INFERENCE PLAYGROUND</p><h2>Run an agent example</h2></div><span className="agent-local-badge">127.0.0.1 · local only</span></div>
          <div className="agent-example-chips" aria-label="Example prompts">{EXAMPLES.map((example) => <button key={example.label} className="agent-example-chip" onClick={() => setPrompt(example.prompt)}>{example.label}</button>)}</div>
          <form onSubmit={compareMode ? (event) => { event.preventDefault(); runComparison() } : runExample} className="agent-prompt-form"><label className="solver-label" htmlFor="agent-prompt">Prompt for the selected local model{compareMode ? 's' : ''}</label><textarea id="agent-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={4000} rows={3} placeholder="Try a physics or circuit question…" />{attachments.length > 0 && <div className="agent-attachments">{attachments.map((item, index) => <span className="agent-attachment" key={index}><img src={item.dataUrl} alt={`Attached diagram ${index + 1}`} /><button type="button" onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove attached diagram ${index + 1}`}>×</button></span>)}</div>}<input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => { attachImages(event.target.files); event.target.value = '' }} /><div className="agent-prompt-controls">{compareMode ? <div className="agent-compare-picker" role="group" aria-label="Models to compare">{runtime?.installedModels?.length ? runtime.installedModels.map((item) => <button key={item.name} type="button" className={`agent-compare-chip ${compareSelection.includes(item.name) ? 'selected' : ''}`} onClick={() => toggleCompareModel(item.name)} aria-pressed={compareSelection.includes(item.name)} title={item.vision ? 'Vision-capable — can read attached diagrams' : 'Text only'}>{item.name}{item.vision ? ' · vision' : ''}</button>) : <span>No models installed</span>}</div> : <select value={model} onChange={(event) => setModel(event.target.value)} disabled={!runtime?.installedModels?.length} aria-label="Choose a local model">{runtime?.installedModels?.length ? runtime.installedModels.map((item) => <option key={item.name} value={item.name}>{item.name}{item.vision ? ' · vision' : ''}</option>) : <option value="">No model installed</option>}</select>}<button type="button" className="button button-subtle" onClick={() => fileInputRef.current?.click()} disabled={running} title="Attach a circuit diagram or problem figure for vision models"><AgentIcon name="image" /> Diagram</button><button className="button button-primary" type="submit" disabled={!runtime?.connected || (!prompt.trim() && !attachments.length) || running || (compareMode ? compareSelection.length < 2 : !model)}>{running ? 'Streaming solution…' : compareMode ? `Compare ${compareSelection.length || ''} models` : 'Run inference'} <AgentIcon name="arrow" /></button>{running && <button type="button" className="button button-subtle agent-stop" onClick={stopGeneration}>Stop inference</button>}</div><div className="agent-prompt-toggles"><label className="agent-walkthrough-toggle"><input type="checkbox" checked={showWalkthrough} onChange={(event) => setShowWalkthrough(event.target.checked)} /> Show learner-facing work as it is generated</label><label className="agent-walkthrough-toggle"><input type="checkbox" checked={compareMode} onChange={(event) => setCompareMode(event.target.checked)} /> Compare the same prompt across models</label>{compareMode && <span className="agent-compare-hint">{compareSelection.length < 2 ? 'Pick at least two models.' : 'Models run one at a time so each gets clean timing.'}</span>}</div>{visionWarning() && <p className="agent-vision-warning" role="status">{visionWarning()}</p>}</form>
          {error && <p className="solver-error" role="alert">{error}</p>}
          {running && !answer && !compareMode && <p className="agent-stream-status" role="status">{workStatus}</p>}
          {compareMode && compareRuns.length > 0 && <div className="agent-compare-grid" aria-label="Model comparison results">{compareRuns.map((run) => <article className={`agent-answer agent-compare-card ${run.status}`} key={run.name}><div className="agent-answer-heading"><div><strong>{run.name}</strong><span className="agent-answer-model">{run.status === 'queued' ? 'queued' : run.status === 'running' ? 'generating…' : run.status === 'done' ? `done in ${(run.elapsedMs / 1000).toFixed(1)} s` : run.status === 'skipped' ? 'skipped' : run.status === 'stopped' ? 'stopped' : 'failed'}</span></div>{run.metrics && <InferenceMeter metrics={run.metrics} />}</div>{run.error ? <p className="solver-error">{run.error}</p> : run.answer ? <div className="agent-answer-live"><MathContent className="agent-answer-content" content={run.answer} /></div> : <p className="agent-compare-waiting">{run.status === 'running' ? 'Loading model and generating…' : 'Waiting for earlier models to finish…'}</p>}</article>)}</div>}
          {!compareMode && answer && <div className="agent-answer"><div className="agent-answer-heading"><div><strong>Model response</strong><span className="agent-answer-model">{model} · local</span></div><div className="agent-answer-tools">{lastInference && !running && <InferenceMeter metrics={lastInference} />}<button className="agent-copy-output" onClick={copyAnswer} aria-label="Copy Agent output"><AgentIcon name="copy" /> Copy output</button></div></div>{showWalkthrough && <WalkthroughProgress answer={answer} running={running} workStatus={workStatus} />}<div className="agent-answer-live" aria-live={running ? 'off' : 'polite'}><MathContent className="agent-answer-content" content={answer} /></div>{copyStatus && <p className="agent-copy-status" role="status">{copyStatus}</p>}</div>}
        </section>
        <section className="agent-history-panel">
          <div className="agent-section-heading"><div><p className="eyebrow">INFERENCE HISTORY</p><h2>Recent performance</h2></div></div>
          {inferenceHistory.length ? <div className="agent-history-list">{inferenceHistory.slice(0, 6).map((item, index) => <div className="agent-history-row" key={`${item.timestamp}-${index}`}><span className="agent-history-model">{item.model}</span><InferenceMeter metrics={item} /><time>{new Date(item.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div>)}</div> : <div className="agent-history-empty"><span>↗</span><p>Run a prompt to record local inference metrics.</p></div>}
        </section>
      </div>

      <AiDisclaimer />
    </div>
  )
}

function AgentMetric({ label, value, note }) {
  return <article className="agent-metric"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function InferenceMeter({ metrics }) {
  const rate = Number(metrics.tokensPerSecond) || 0
  const fill = Math.max(4, Math.min(100, rate / 80 * 100))
  const generation = Number.isFinite(metrics.evaluationDurationMs) ? `${Math.round(metrics.evaluationDurationMs)} ms gen` : 'gen time n/a'
  const promptRate = Number(metrics.promptTokensPerSecond) || 0
  const promptWork = Number.isFinite(metrics.promptEvaluationDurationMs) ? `${Math.round(metrics.promptEvaluationDurationMs)} ms prompt` : 'prompt time n/a'
  const modelLoad = Number.isFinite(metrics.modelLoadDurationMs) ? `${Math.round(metrics.modelLoadDurationMs)} ms model load` : 'model load n/a'
  const approximate = metrics.metricsSource === 'estimate'
  return <div className={`inference-meter ${approximate ? 'estimated' : ''}`} title={approximate ? 'Estimated from response length and end-to-end request time; restart the local tutor API for exact Ollama token metrics.' : `${metrics.promptTokens} prompt tokens (${promptRate.toFixed(1)} tok/s), ${metrics.completionTokens} generated tokens (${rate.toFixed(1)} tok/s), ${promptWork}, ${generation}, ${modelLoad}, ${formatDuration(metrics.totalDurationMs)} total`}>
    <span className="inference-meter-track" aria-hidden="true"><i style={{ width: `${fill}%` }} /></span>
    <strong>{rate ? `${approximate ? '≈' : ''}${rate.toFixed(1)} tok/s` : '— tok/s'}</strong>
    <small>{metrics.promptTokens || 0} in · {metrics.completionTokens || 0} out · {approximate ? 'estimated from response length' : `${generation} · ${formatDuration(metrics.totalDurationMs)} total`}</small>
    <details className="agent-inference-details"><summary>Metrics</summary><span>{metrics.totalTokens || 0} total tokens · prompt {promptRate.toFixed(1)} tok/s · {promptWork} · {modelLoad}</span></details>
  </div>
}

