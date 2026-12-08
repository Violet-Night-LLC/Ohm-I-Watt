import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { createAppliedProblem, createProblem, solveMathInput } from './math.js'
import { classifyProblem } from './problemClassifier.js'
import { LED_PRESETS, ledResistor, voltageDivider } from './benchTools.js'
import { prepareMathPreviewContent } from './math-markdown.js'
import { askOllamaStream, checkOllama, extractSolverInput, getInferenceMetrics, normalizeTutorResponse } from './ollama.js'
import { MAX_TUTOR_IMAGES, readImageFile } from './imageFiles.js'
import NotationZoomLayer from './NotationZoomLayer.jsx'
import { AVATAR_COLORS, DEFAULT_PROFILE, DEFAULT_SETTINGS, PROFILE_KEY, SETTINGS_KEY, profileInitial, profileWithDefaults, settingsWithDefaults } from './adminTools.js'
import ScratchPad from './ScratchPad.jsx'
import CircuitBuilder from './CircuitBuilder.jsx'
import AiDisclaimer from './AiDisclaimer.jsx'
import CircuitSchematic from './CircuitSchematic.jsx'
import MathNotationPicker from './MathNotationPicker.jsx'
import CalculatorPage from './CalculatorPage.jsx'

async function loadOhmiwattData() {
  try {
    const response = await fetch('/src/data/ohmiwatt_data.json')
    if (response.ok) return response.json()
  } catch {
    // Fallback to embedded data if fetch fails
  }
  return null
}

const FALLBACK_NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'coursebook', label: 'Coursebook', icon: 'book' },
  { id: 'vocabulary', label: 'Vocabulary', icon: 'dictionary' },
  { id: 'solver', label: 'The Solver', icon: 'spark' },
  { id: 'calculator', label: 'Calculator', icon: 'calculator' },
  { id: 'tutor', label: 'Physics Tutor', icon: 'chat' },
  { id: 'agent', label: 'AI Performance', icon: 'agent' },
  { id: 'scratch', label: 'Scratch pad', icon: 'pencil' },
  { id: 'applied', label: 'The Lab', icon: 'bolt' },
  { id: 'chiplab', label: 'Chip Lab', icon: 'chip' },
  { id: 'circuitlab', label: 'Circuit Lab', icon: 'circuit' },
  { id: 'practice', label: 'Practice', icon: 'spark' },
  { id: 'quizzes', label: 'Quizzes', icon: 'clipboard' },
  { id: 'progress', label: 'My progress', icon: 'chart' },
  { id: 'admin', label: 'Admin', icon: 'settings' },
]

const FALLBACK_SKILLS = [
  { name: "Ohm's Law", detail: 'V = I R', icon: 'Ω', tone: 'blue', progress: 0 },
  { name: 'Power', detail: 'P = V I = I²R = V²/R', icon: 'P', tone: 'mint', progress: 0 },
  { name: 'Series/Parallel', detail: 'Equivalent resistance', icon: '∥', tone: 'peach', progress: 0 },
  { name: 'Drift Velocity', detail: 'I = n A e v_d', icon: 'v_d', tone: 'lavender', progress: 0 },
  { name: 'Carrier Concentration', detail: 'n p = n_i²', icon: 'n,p', tone: 'blue', progress: 0 },
  { name: 'Diode Equation', detail: 'I = I₀[e^(qV/nkT) - 1]', icon: 'I₀', tone: 'mint', progress: 0 },
  { name: 'BJT Gains', detail: 'β = I_C/I_B, α = I_C/I_E', icon: 'β', tone: 'peach', progress: 0 },
  { name: 'JFET/MOSFET', detail: 'I_D = I_DSS(1 - V_GS/V_P)²', icon: 'I_D', tone: 'lavender', progress: 0 },
]

const FALLBACK_QUIZ_TOPICS = [
  { name: "Ohm's Law & Resistance", skill: "Ohm's Law", questions: 5, time: '5 min', icon: 'Ω', tone: 'blue' },
  { name: 'Drift Velocity & Current Density', skill: 'Drift Velocity', questions: 5, time: '5 min', icon: 'v_d', tone: 'mint' },
  { name: "Kirchhoff's Laws", skill: 'Series/Parallel', questions: 5, time: '5 min', icon: '∑', tone: 'peach' },
  { name: 'Semiconductor Doping', skill: 'Carrier Concentration', questions: 5, time: '5 min', icon: 'n,p', tone: 'lavender' },
  { name: 'PN Junction & Diodes', skill: 'Diode Equation', questions: 5, time: '5 min', icon: 'I₀', tone: 'blue' },
  { name: 'BJT & FET Operation', skill: 'BJT Gains', questions: 5, time: '5 min', icon: 'β', tone: 'mint' },
]

const FALLBACK_APPLIED_FIELDS = [
  { name: 'Circuit Analysis', icon: '⚡', detail: "Analyze DC circuits using Ohm's Law, Kirchhoff's Laws, and equivalent resistance.", example: 'Multi-loop circuit', tone: 'blue' },
  { name: 'Semiconductor Devices', icon: '🔬', detail: 'Calculate carrier concentrations, diode currents, and transistor biasing.', example: 'Diode/transistor design', tone: 'mint' },
  { name: 'Electronic Design', icon: '📐', detail: 'Design simple amplifiers, switches, and voltage regulators.', example: 'Amplifier biasing', tone: 'lavender' },
]

const SOLVER_EXAMPLES = {
  "Ohm's Law": 'V = 12, R = 6',
  Power: 'V = 12, I = 2',
  'Series/Parallel': 'net = R1 || (R2 + R3), R1 = 10, R2 = 20, R3 = 30, V = 12',
  'Drift Velocity': 'n = 8.5e28, A = 1e-6, I = 5',
  'Carrier Concentration': 'Nd = 1e16, ni = 1.5e10',
  'Diode Equation': 'I0 = 1e-12, V = 0.7, n = 1',
  'BJT Gains': 'β = 100, IB = 20',
  'JFET/MOSFET': 'IDSS = 8, VP = -4, VGS = -1',
}

const LazyMathDisplay = lazy(() => import('./MathDisplay.jsx').then((module) => ({ default: module.MathDisplay })))
const LazyMathContent = lazy(() => import('./MathContent.jsx'))
const LazyAgentPage = lazy(() => import('./AgentPage.jsx'))
const LazyChipDesignLab = lazy(() => import('./ChipDesignLab.jsx'))
const LazyUniversalSearch = lazy(() => import('./UniversalSearch.jsx'))
const LazyAdminPage = lazy(() => import('./AdminPage.jsx'))
const LazyCircuitLab = lazy(() => import('./CircuitLab.jsx'))
const LazyCoursebookPage = lazy(() => import('./CoursebookPage.jsx'))
const LazyVocabularyPage = lazy(() => import('./VocabularyPage.jsx'))

const initialProgress = { records: [] }

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem('ohmiwatt-progress'))
    return saved && Array.isArray(saved.records) ? { ...initialProgress, ...saved } : initialProgress
  } catch {
    return initialProgress
  }
}

function loadSettings() {
  try {
    return settingsWithDefaults(JSON.parse(localStorage.getItem(SETTINGS_KEY)))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

function loadProfile() {
  try {
    return profileWithDefaults(JSON.parse(localStorage.getItem(PROFILE_KEY)))
  } catch {
    return { ...DEFAULT_PROFILE }
  }
}

function loadInferenceHistory() {
  try {
    const history = JSON.parse(localStorage.getItem('ohmiwatt-inference-history'))
    return Array.isArray(history) ? history.slice(0, 30) : []
  } catch {
    return []
  }
}

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z" /></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.8-3.2A7.5 7.5 0 1 1 20 11.5Z" /><path d="M9 11h.01M12.5 11h.01M16 11h.01" /></>,
    pencil: <><path d="m4 20 4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z" /><path d="m14.5 6.5 3 3" /></>,
    agent: <><rect x="4" y="5" width="16" height="14" rx="3" /><path d="M9 9h6M9 13h3M8 2v3M16 2v3M8 19v3M16 19v3" /><circle cx="17" cy="13" r="1" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0 2 2h3" /></>,
    image: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.5" /><path d="m21 14.5-4.2-4.2a1.5 1.5 0 0 0-2.1 0L7 18" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z" /><path d="M4 5.5v16M8 7h8M8 11h8" /></>,
    dictionary: <><path d="M5 4h14v16H5z" /><path d="M9 8h6M9 12h6M9 16h3" /><path d="M3 6v14a2 2 0 0 0 2 2" /></>,
    calculator: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2M8 18h2M14 18h2" /></>,
    clipboard: <><rect x="5" y="5" width="14" height="16" rx="2" /><path d="M9 5.5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.5M9 11h6M9 15h6" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /><path d="M16 6h4v4" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
    bolt: <path d="m13 2-3 8h7l-6 12 2-9H6l7-11Z" />,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    volume: <><path d="M4 10v4h4l5 4V6l-5 4H4Z" /><path d="M17 9a5 5 0 0 1 0 6M19.5 6.5a9 9 0 0 1 0 11" /></>,
    chip: <><rect x="7" y="7" width="10" height="10" rx="2" /><rect x="10.5" y="10.5" width="3" height="3" /><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.01a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55h.01a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.01a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z" /></>,
    circuit: <><path d="M3 12h3.5l2-5.5 5 11 2-5.5H21" /><circle cx="5" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name] || paths.spark}</svg>
}

function App() {
  const [ohmiwattData, setOhmiwattData] = useState(null)
  const [page, setPage] = useState('overview')
  const [progress, setProgress] = useState(loadProgress)
  const [skill, setSkill] = useState("Ohm's Law")
  const [problem, setProblem] = useState(() => createProblem("Ohm's Law"))
  const [selected, setSelected] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [quiz, setQuiz] = useState(null)
  const [quizIndex, setQuizIndex] = useState(0)
  const [quizAnswers, setQuizAnswers] = useState([])
  const [voiceMessage, setVoiceMessage] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [solverMode, setSolverMode] = useState("Ohm's Law")
  const [solverResult, setSolverResult] = useState(null)
  const [solverError, setSolverError] = useState('')
  const [tutorContext, setTutorContext] = useState('')
  const [tutorReturnPage, setTutorReturnPage] = useState('overview')
  const [scratchContext, setScratchContext] = useState('')
  const [scratchReturnPage, setScratchReturnPage] = useState('overview')
  const [appliedField, setAppliedField] = useState('Circuit Analysis')
  const [appliedProblem, setAppliedProblem] = useState(() => createAppliedProblem('Circuit Analysis'))
  const [appliedSelected, setAppliedSelected] = useState('')
  const [appliedFeedback, setAppliedFeedback] = useState(null)
  const [scratchModalOpen, setScratchModalOpen] = useState(false)
  const [calculatorModalOpen, setCalculatorModalOpen] = useState(false)
  const [searchModalOpen, setSearchModalOpen] = useState(false)
  const [searchContext, setSearchContext] = useState('')
  const [inferenceHistory, setInferenceHistory] = useState(loadInferenceHistory)
  const [settings, setSettings] = useState(loadSettings)
  const [profile, setProfile] = useState(loadProfile)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [copiedMessage, setCopiedMessage] = useState(null)
  const [copyError, setCopyError] = useState('')
  const scratchUtilityRef = useRef(null)
  const calculatorUtilityRef = useRef(null)
  const searchUtilityRef = useRef(null)

  useEffect(() => {
    loadOhmiwattData().then((data) => {
      if (data) setOhmiwattData(data)
    })
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('ohmiwatt-progress', JSON.stringify(progress))
    } catch {
      setVoiceMessage('Progress could not be saved in this browser.')
    }
  }, [progress])

  useEffect(() => {
    try {
      localStorage.setItem('ohmiwatt-inference-history', JSON.stringify(inferenceHistory))
    } catch {
      // Keep the running session usable if browser storage is full.
    }
  }, [inferenceHistory])

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // Keep the running session usable if browser storage is full.
    }
    document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion)
  }, [settings])

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    } catch {
      // Keep the running session usable if browser storage is full.
    }
  }, [profile])

  useEffect(() => {
    if (!profileModalOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function closeOnEscape(event) {
      if (event.key === 'Escape') setProfileModalOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileModalOpen])

  useEffect(() => {
    if (!scratchModalOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function closeOnEscape(event) {
      if (event.key === 'Escape') closeScratchModal()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [scratchModalOpen])

  useEffect(() => {
    if (!calculatorModalOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function closeOnEscape(event) {
      if (event.key === 'Escape') closeCalculatorModal()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [calculatorModalOpen])

  useEffect(() => {
    if (!searchModalOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function closeOnEscape(event) {
      if (event.key === 'Escape') closeSearchModal()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [searchModalOpen])

  const NAV_ITEMS = ohmiwattData?.navItems || FALLBACK_NAV_ITEMS
  const SKILLS = ohmiwattData?.solverSkills || FALLBACK_SKILLS
  const QUIZ_TOPICS = ohmiwattData?.quizTopics || FALLBACK_QUIZ_TOPICS
  const APPLIED_FIELDS = ohmiwattData?.appliedFields || FALLBACK_APPLIED_FIELDS

  const SEARCH_INDEX = useMemo(() => {
    const items = NAV_ITEMS.map((nav) => ({ kind: 'page', id: nav.id, title: nav.label, detail: 'Open the page', keywords: `${nav.id} navigate go` }))
    for (const s of SKILLS) {
      items.push({ kind: 'practice', name: s.name, title: `Practice ${s.name}`, detail: s.detail, keywords: 'practice problems skill learn' })
      items.push({ kind: 'solver', name: s.name, title: `Solve with ${s.name}`, detail: s.detail, keywords: 'solver equation calculate compute' })
    }
    for (const q of QUIZ_TOPICS) items.push({ kind: 'quiz', name: q.name, skill: q.skill, title: `${q.name} quiz`, detail: `${q.questions} questions · ${q.time}`, keywords: 'quiz test check knowledge' })
    for (const f of APPLIED_FIELDS) items.push({ kind: 'field', name: f.name, title: `The Lab: ${f.name}`, detail: f.detail, keywords: 'lab applied scenario design' })
    for (const c of ohmiwattData?.courseChapters || []) items.push({ kind: 'chapter', id: c.id, title: c.title, detail: c.unit, keywords: 'coursebook chapter read theory' })
    for (const v of ohmiwattData?.vocabulary || []) items.push({ kind: 'vocab', id: v.id, title: v.title, detail: v.meaning.slice(0, 90), keywords: 'vocabulary term definition ' + v.say })
    return items
  }, [NAV_ITEMS, SKILLS, QUIZ_TOPICS, APPLIED_FIELDS, ohmiwattData])

  const records = progress.records
  const practiceRecords = records.filter((record) => record.source !== 'solver')
  const accuracy = practiceRecords.length ? Math.round((practiceRecords.filter((record) => record.correct).length / practiceRecords.length) * 100) : 0
  const level = Math.min(5, Math.max(1, 1 + Math.floor(practiceRecords.filter((record) => record.correct).length / 3) - Math.floor(practiceRecords.filter((record) => !record.correct).length / 4)))
  const streak = calculateStreak(records)

  const pageSearchContext = (() => {
    const label = NAV_ITEMS.find((item) => item.id === page)?.label || page
    const parts = [`the "${label}" page`]
    if (page === 'practice' && problem) parts.push(`practicing ${skill}: "${problem.prompt}"`)
    if (page === 'quizzes' && quiz) parts.push(`on question ${quizIndex + 1} of a ${skill} quiz`)
    if (page === 'applied') parts.push(`in the ${appliedField} lab field`)
    if (page === 'solver') parts.push(`using the ${solverMode} solver`)
    return `User is on ${parts.join('; ')}.`
  })()

  function startPractice(nextSkill = "Ohm's Law", asQuiz = false) {
    setSkill(nextSkill)
    setProblem(createProblem(nextSkill, level))
    setSelected('')
    setFeedback(null)
    setVoiceMessage('')
    setPage(asQuiz ? 'quizzes' : 'practice')
    setMobileNavOpen(false)
    if (asQuiz) {
      setQuiz({ skill: nextSkill, complete: false })
      setQuizIndex(0)
      setQuizAnswers([])
    } else {
      setQuiz(null)
    }
  }

  function saveAnswer(correct, currentProblem = problem, source = 'practice') {
    const record = {
      userId: 'local-learner',
      problem: `${currentProblem.prompt}: ${currentProblem.expression}`,
      solutionSteps: currentProblem.steps,
      correct,
      timestamp: new Date().toISOString(),
      skill: currentProblem.skill,
      field: currentProblem.field,
      expression: currentProblem.expression,
      mathLatex: currentProblem.mathLatex,
      source,
    }
    setProgress((previous) => ({ ...previous, records: [record, ...previous.records].slice(0, 100) }))
  }

  function submitAnswer() {
    if (!selected || feedback) return
    const correct = selected === problem.answer
    saveAnswer(correct)
    setFeedback({ correct, answer: problem.answer, steps: problem.steps })
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const message = correct ? `That's right. ${problem.steps.join(' ')}` : `Not quite. The answer is ${problem.answer}. ${problem.steps.join(' ')}`
      const utterance = new SpeechSynthesisUtterance(message)
      utterance.rate = 0.92 * settings.speechRate
      window.speechSynthesis.speak(utterance)
    }
  }

  function solveProblem(input) {
    try {
      const result = solveMathInput(solverMode, input)
      setSolverResult({ ...result, input })
      setSolverError('')
      saveAnswer(true, { skill: result.skill, prompt: 'Solved', expression: input, steps: result.steps }, 'solver')
    } catch (error) {
      setSolverResult(null)
      setSolverError(error.message)
    }
  }

  function nextProblem() {
    setProblem(createProblem(skill, level))
    setSelected('')
    setFeedback(null)
    setVoiceMessage('')
  }

  function handleQuizAnswer() {
    if (!selected || quizIndex > 4) return
    const correct = selected === problem.answer
    saveAnswer(correct)
    const answers = [...quizAnswers, { correct, problem, selected }]
    setQuizAnswers(answers)
    if (quizIndex === 4) {
      setQuiz((current) => ({ ...current, complete: true }))
      return
    }
    setQuizIndex((index) => index + 1)
    setProblem(createProblem(skill, level))
    setSelected('')
  }

  function startListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setVoiceMessage('Voice input is not available in this browser. You can still choose an answer below.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const spoken = event.results[0][0].transcript.toLowerCase()
      const letter = spoken.match(/\b(?:option|choice|answer)?\s*([a-d])\b/)
      const match = letter
        ? problem.options[letter[1].charCodeAt(0) - 97]
        : problem.options.find((option) => spoken.includes(option.toLowerCase()))
      if (match) {
        setSelected(match)
        setVoiceMessage(`Heard: "${event.results[0][0].transcript}"`)
      } else {
        setVoiceMessage('I didn\'t catch an answer letter. Try saying option A, B, C, or D.')
      }
    }
    recognition.onerror = () => setVoiceMessage('Voice input stopped. Select an answer or try again.')
    try {
      recognition.start()
      setVoiceMessage('Listening... say the answer letter, such as "option B."')
    } catch {
      setVoiceMessage('Voice input could not start. Select an answer below instead.')
    }
  }

  function navigate(nextPage) {
    setPage(nextPage)
    if (nextPage === 'scratch') {
      setScratchContext('')
      setScratchReturnPage(page)
    } else if (nextPage === 'tutor') {
      setTutorReturnPage(page)
    } else {
      setQuiz(null)
    }
    setMobileNavOpen(false)
  }

  function openTutor(context = '') {
    setScratchModalOpen(false)
    setCalculatorModalOpen(false)
    setSearchModalOpen(false)
    if (scratchModalOpen) window.requestAnimationFrame(() => scratchUtilityRef.current?.focus())
    setTutorContext(context)
    setTutorReturnPage(page)
    setPage('tutor')
    setMobileNavOpen(false)
  }

  function openScratchPad(context = '') {
    setScratchContext(context)
    setScratchReturnPage(page)
    setPage('scratch')
    setMobileNavOpen(false)
  }

  function openAppliedField(field) {
    setAppliedField(field)
    setAppliedProblem(createAppliedProblem(field, level))
    setAppliedSelected('')
    setAppliedFeedback(null)
    setQuiz(null)
    setPage('applied')
    setMobileNavOpen(false)
  }

  function openScratchModal(context = '') {
    setScratchContext(context)
    setScratchModalOpen(true)
  }

  function closeScratchModal() {
    setScratchModalOpen(false)
    window.requestAnimationFrame(() => scratchUtilityRef.current?.focus())
  }

  function openCalculatorModal() {
    setCalculatorModalOpen(true)
  }

  function closeCalculatorModal() {
    setCalculatorModalOpen(false)
    window.requestAnimationFrame(() => calculatorUtilityRef.current?.focus())
  }

  function openSearchModal(context = '') {
    setSearchContext(context)
    setSearchModalOpen(true)
  }

  function closeSearchModal() {
    setSearchModalOpen(false)
    window.requestAnimationFrame(() => searchUtilityRef.current?.focus())
  }

  function runSearchAction(item) {
    setSearchModalOpen(false)
    if (item.kind === 'page') setPage(item.id)
    else if (item.kind === 'solver') {
      setSolverMode(item.name)
      setSolverResult(null)
      setSolverError('')
      setPage('solver')
    } else if (item.kind === 'practice') {
      startPractice(item.name)
      return
    } else if (item.kind === 'quiz') {
      startPractice(item.skill, true)
      return
    } else if (item.kind === 'field') {
      openAppliedField(item.name)
      return
    } else if (item.kind === 'chapter') setPage('coursebook')
    else if (item.kind === 'vocab') setPage('vocabulary')
    setMobileNavOpen(false)
  }

  function recordInference(metrics) {
    if (!metrics) return
    setInferenceHistory((history) => [{ ...metrics, timestamp: metrics.timestamp || new Date().toISOString() }, ...history].slice(0, 30))
  }

  async function copyTutorResponse(content, index) {
    try {
      let copied = false
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(content)
          copied = true
        } catch {
          copied = false
        }
      }
      if (!copied) {
        const temporary = document.createElement('textarea')
        temporary.value = content
        temporary.style.position = 'fixed'
        temporary.style.opacity = '0'
        document.body.appendChild(temporary)
        let copied = false
        try {
          temporary.select()
          copied = document.execCommand('copy')
        } finally {
          temporary.remove()
        }
        if (!copied) throw new Error('Copy is unavailable in this browser.')
      }
      setCopiedMessage(index)
      setCopyError('')
      window.setTimeout(() => setCopiedMessage(null), 1800)
    } catch {
      setCopyError('Could not copy this response. Select its text and copy it manually.')
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); navigate('overview') }} aria-label="Ohm I Watt! home">
          <img className="brand-wordmark" src="/ohmiwatt-wordmark-circuit.svg" alt="Ohm I Watt!" />
        </a>
        <div className="sidebar-label">LEARN</div>
        <nav className="main-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => <button key={item.id} className={`nav-link ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)} aria-current={page === item.id ? 'page' : undefined}><Icon name={item.icon} /><span>{item.label}</span>{item.id === 'practice' && <span className="nav-dot" />}</button>)}
        </nav>
        <div className="sidebar-label topics-label">YOUR TOPICS</div>
        <div className="topic-links">{SKILLS.map((item) => <button key={item.name} className="topic-link" onClick={() => startPractice(item.name)}><span className={`topic-symbol ${item.tone}`}>{item.icon}</span>{item.name}</button>)}</div>
        <div className="sidebar-spacer" />
        <div className="offline-card"><span className="offline-icon"><Icon name="bolt" size={16} /></span><div><strong>Learning offline</strong><span>Your progress stays on this device.</span></div><span className="online-dot" aria-label="Offline-ready" /></div>
        <button className="profile-button" aria-label="Learner profile and preferences" onClick={() => setProfileModalOpen(true)}><span className="avatar" style={{ '--avatar-bg': profile.avatarColor }}>{profileInitial(profile.name)}</span><span className="profile-copy"><strong>{profile.name}</strong><small>{profile.tagline}</small></span><span className="profile-more">···</span></button>
      </aside>
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileNavOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Open menu" onClick={() => setMobileNavOpen(true)}><Icon name="menu" /></button>
          <div className="breadcrumb">Ohm I Watt! <span>/</span> <strong>{pageLabel(page)}</strong></div>
          <div className="topbar-right"><button ref={scratchUtilityRef} className="scratch-utility-trigger" onClick={() => openScratchModal()} disabled={page === 'scratch'} aria-label="Open scratch pad utility"><Icon name="pencil" size={15} /><span>Scratch pad</span></button><button ref={calculatorUtilityRef} className="scratch-utility-trigger calculator-utility-trigger" onClick={openCalculatorModal} disabled={page === 'calculator'} aria-label="Open calculator utility"><Icon name="calculator" size={15} /><span>Calculator</span></button><button ref={searchUtilityRef} className="scratch-utility-trigger search-utility-trigger" onClick={() => openSearchModal()} aria-label="Open universal search"><Icon name="search" size={15} /><span>Search</span></button><span className="streak-pill"><span>✳</span> {streak} day streak</span><span className="topbar-divider" /><span className="topbar-date">{new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</span></div>
        </header>
        <div className="page-content">
          {page === 'overview' && <Dashboard onNavigate={navigate} onPractice={startPractice} progress={progress} accuracy={accuracy} level={level} streak={streak} skills={SKILLS} learnerName={profile.name} />}
          {page === 'coursebook' && <Suspense fallback={<div className="course-loading">Opening the coursebook…</div>}><LazyCoursebookPage onPractice={startPractice} onApplied={openAppliedField} onAgent={() => navigate('agent')} onAskTutor={openTutor} onOpenScratch={openScratchModal} /></Suspense>}
          {page === 'vocabulary' && <Suspense fallback={<div className="course-loading">Opening the vocabulary guide…</div>}><LazyVocabularyPage onPractice={startPractice} onApplied={openAppliedField} onAgent={() => navigate('agent')} onAskTutor={openTutor} onOpenScratch={openScratchModal} onInference={recordInference} speechRate={settings.speechRate} /></Suspense>}
          {page === 'solver' && <ProblemSolverPage mode={solverMode} setMode={(mode) => { setSolverMode(mode); setSolverResult(null); setSolverError('') }} result={solverResult} error={solverError} onSolve={solveProblem} onAskTutor={openTutor} skills={SKILLS} speechRate={settings.speechRate} />}
          {page === 'calculator' && <CalculatorPage onAskTutor={openTutor} />}
          {page === 'tutor' && <OllamaTutorPage initialContext={tutorContext} returnPage={tutorReturnPage} onBack={() => setPage(tutorReturnPage)} onOpenScratch={openScratchModal} onInference={recordInference} copiedMessage={copiedMessage} copyError={copyError} onCopy={copyTutorResponse} />}
          {page === 'agent' && <Suspense fallback={<div className="agent-loading">Loading local agent tools…</div>}><LazyAgentPage inferenceHistory={inferenceHistory} onInference={recordInference} /></Suspense>}
          {page === 'scratch' && <ScratchPad context={scratchContext} returnPage={scratchReturnPage} onBack={() => setPage(scratchReturnPage)} onAskTutor={openTutor} />}
          {page === 'applied' && <AppliedCalculusPage records={records} level={level} onRecord={saveAnswer} onAskTutor={openTutor} onOpenScratch={openScratchModal} field={appliedField} setField={setAppliedField} problem={appliedProblem} setProblem={setAppliedProblem} selected={appliedSelected} setSelected={setAppliedSelected} feedback={appliedFeedback} setFeedback={setAppliedFeedback} appliedFields={APPLIED_FIELDS} />}
          {page === 'chiplab' && <Suspense fallback={<div className="course-loading">Opening the chip lab…</div>}><LazyChipDesignLab onAskTutor={openTutor} reduceMotion={settings.reduceMotion} /></Suspense>}
          {page === 'circuitlab' && <Suspense fallback={<div className="course-loading">Opening the circuit lab…</div>}><LazyCircuitLab onAskTutor={openTutor} onPractice={startPractice} reduceMotion={settings.reduceMotion} /></Suspense>}
          {page === 'practice' && <PracticePage skill={skill} records={records} setSkill={(next) => { setSkill(next); setProblem(createProblem(next, level)); setFeedback(null); setSelected('') }} problem={problem} selected={selected} setSelected={setSelected} feedback={feedback} onSubmit={submitAnswer} onNext={nextProblem} onVoice={startListening} voiceMessage={voiceMessage} level={level} onAskTutor={openTutor} skills={SKILLS} />}
          {page === 'quizzes' && <QuizPage quiz={quiz} quizIndex={quizIndex} quizAnswers={quizAnswers} skill={skill} problem={problem} selected={selected} setSelected={setSelected} onStart={startPractice} onNext={handleQuizAnswer} onAskTutor={openTutor} onOpenScratch={openScratchModal} quizTopics={QUIZ_TOPICS} />}
          {page === 'progress' && <ProgressPage progress={progress} accuracy={accuracy} level={level} onPractice={startPractice} onNavigate={navigate} skills={SKILLS} />}
          {page === 'admin' && <Suspense fallback={<div className="course-loading">Opening admin…</div>}><LazyAdminPage records={records} inferenceHistory={inferenceHistory} settings={settings} onSettingsChange={setSettings} profile={profile} onProfileChange={setProfile} onResetProgress={() => setProgress({ records: [] })} onResetInference={() => setInferenceHistory([])} /></Suspense>}
        </div>
        <footer className="footer"><span>Physics learning, offline-first.</span><span><Icon name="lock" size={13} /> Your learning data stays yours</span></footer>
      </main>
      {scratchModalOpen && <ScratchPadModal context={scratchContext} onClose={closeScratchModal} onAskTutor={openTutor} />}
      {calculatorModalOpen && <CalculatorModal onClose={closeCalculatorModal} onAskTutor={openTutor} />}
      {profileModalOpen && <ProfileModal profile={profile} onProfile={setProfile} settings={settings} onSettings={setSettings} stats={{ solved: records.length, accuracy, level, streak }} onOpenAdmin={() => { setProfileModalOpen(false); navigate('admin') }} onClose={() => setProfileModalOpen(false)} />}
      {searchModalOpen && <Suspense fallback={null}><LazyUniversalSearch context={searchContext} pageContext={pageSearchContext} index={SEARCH_INDEX} onAction={runSearchAction} onClose={closeSearchModal} onInference={recordInference} /></Suspense>}
      <NotationZoomLayer />
    </div>
  )
}

function pageLabel(page) {
  return ({ overview: 'Overview', coursebook: 'Coursebook', vocabulary: 'Vocabulary', solver: 'The Solver', calculator: 'Calculator', tutor: 'Physics Tutor', agent: 'AI Performance', scratch: 'Scratch pad', applied: 'The Lab', practice: 'Practice', quizzes: 'Quizzes', progress: 'My progress' })[page] || 'Overview'
}

function MathDisplay(props) {
  const fallback = props.value || props.latex || ''
  return <Suspense fallback={<span className={`math-fallback ${props.className || ''}`}>{fallback}</span>}><LazyMathDisplay {...props} /></Suspense>
}

function MathContent(props) {
  return <Suspense fallback={<div className={`math-content-fallback ${props.className || ''}`}>{props.content}</div>}><LazyMathContent {...props} /></Suspense>
}

function calculateStreak(records) {
  const days = new Set(records.map((record) => new Date(record.timestamp).toDateString()))
  let cursor = new Date()
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(cursor.toDateString())) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function getSkillProgress(records, skill) {
  return Math.min(100, records.filter((record) => record.skill === skill).length * 12)
}

function preferredTutorModel(models, current) {
  if (models.some((item) => item.name === current)) return current
  const preferred = ['qwen2.5:3b', 'qwen3:4b', 'gemma3:4b', 'llama3.2:3b', 'phi3:mini']
  return preferred.find((name) => models.some((item) => item.name === name))
    || [...models].sort((first, second) => (first.size || Infinity) - (second.size || Infinity))[0]?.name
    || ''
}

function Dashboard({ onNavigate, onPractice, progress, accuracy, level, streak, skills, learnerName }) {
  const count = progress.records.length
  const recent = progress.records.slice(0, 3)
  const weekStart = new Date()
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
  weekStart.setHours(0, 0, 0, 0)
  const thisWeek = progress.records.filter((record) => new Date(record.timestamp) >= weekStart)
  const today = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase()
  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div><p className="eyebrow">{today} <span className="eyebrow-line" /></p><h1>A little progress<br className="mobile-break" /> goes a <em>long way.</em></h1><p className="welcome-subtitle">Good to see you, {(learnerName || 'there').split(' ')[0]}. Ready to make a circuit click?</p></div>
        <div className="welcome-illustration" aria-hidden="true"><span className="illustration-orbit orbit-one" /><span className="illustration-orbit orbit-two" /><span className="illustration-spark spark-a">✳</span><span className="illustration-spark spark-b">·</span><span className="illustration-number">Ω</span><span className="illustration-equation">V = IR</span><span className="illustration-caption">little by little</span></div>
      </section>
      <section className="stats-grid" aria-label="Learning summary">
        <StatCard label="Problems solved" value={count} note={count ? 'You\'re building momentum' : 'Your first one is waiting'} icon="check" accent="purple" />
        <StatCard label="Accuracy" value={`${accuracy}%`} note={count ? 'Keep that thoughtful pace' : 'Every try is a good start'} icon="chart" accent="green" />
        <StatCard label="Current level" value={`Level ${level}`} note="Growing at your own pace" icon="bolt" accent="orange" />
        <StatCard label="Day streak" value={`${streak} days`} note="A little practice adds up" icon="spark" accent="blue" />
      </section>
      <section className="dashboard-columns">
        <div className="left-column">
          <article className="continue-card"><div className="continue-top"><span className="continue-kicker"><span className="live-dot" /> PICK UP WHERE YOU LEFT OFF</span><span className="continue-duration"><Icon name="clock" size={14} /> 5 min</span></div><div className="continue-content"><span className="continue-icon">Ω</span><div><h2>Ohm's Law, made intuitive</h2><p>See how voltage, current, and resistance connect in every circuit.</p><div className="mini-progress"><span className="mini-progress-track"><span style={{ width: `${getSkillProgress(progress.records, "Ohm's Law")}%` }} /></span><span>{getSkillProgress(progress.records, "Ohm's Law") ? `${progress.records.filter((record) => record.skill === "Ohm's Law").length} questions explored` : 'A fresh start'}</span></div></div></div><button className="button button-primary continue-button" onClick={() => onPractice("Ohm's Law")}>Continue learning <Icon name="arrow" size={16} /></button><span className="card-decoration">V = IR</span></article>
          <section className="section-block"><div className="section-heading"><div><p className="eyebrow">YOUR LEARNING PATH</p><h2>Find your flow</h2></div><button className="text-link" onClick={() => onNavigate('practice')}>Explore all <Icon name="arrow" size={15} /></button></div><div className="skill-grid">{skills.map((item) => { const topicProgress = getSkillProgress(progress.records, item.name); return <button className="skill-card" key={item.name} onClick={() => onPractice(item.name)}><span className={`skill-icon ${item.tone}`}>{item.icon}</span><span className="skill-title">{item.name}</span><span className="skill-detail">{item.detail}</span><span className="skill-progress"><span><i style={{ width: `${topicProgress}%` }} /></span><small>{topicProgress}%</small></span><span className="skill-arrow"><Icon name="arrow" size={16} /></span></button> })}</div></section>
          <button className="coursebook-feature-card" onClick={() => onNavigate('coursebook')}><span className="coursebook-feature-icon"><Icon name="book" size={18} /></span><span><small>START WITH THE IDEAS</small><strong>Read the coursebook</strong><span>Follow a chapter, study the worked examples, then move into practice.</span></span><span className="coursebook-feature-arrow"><Icon name="arrow" size={17} /></span></button>
          <button className="applied-feature-card" onClick={() => onNavigate('applied')}><span className="applied-feature-icon">Ω</span><span className="applied-feature-copy"><small>PHYSICS, OUT IN THE LAB</small><strong>The Lab</strong><span>From circuit analysis to semiconductor device design.</span></span><span className="applied-feature-arrow"><Icon name="arrow" size={18} /></span><span className="applied-feature-equation" aria-hidden="true">np=n_i²</span></button>
        </div>
        <aside className="right-column">
          <section className="side-panel"><div className="panel-heading"><div><p className="eyebrow">YOUR WEEK</p><h2>Showing up counts</h2></div><button className="panel-menu" aria-label="Weekly activity options">···</button></div><WeekChart records={thisWeek} /><div className="week-summary"><span><i className="chart-legend-dot" /> Problems solved</span><strong>{thisWeek.length} <small>this week</small></strong></div></section>
          <section className="side-panel recent-panel"><div className="panel-heading"><div><p className="eyebrow">LITTLE WINS</p><h2>Recent activity</h2></div><button className="text-link small-link" onClick={() => onNavigate('progress')}>View all <Icon name="arrow" size={14} /></button></div>{recent.length ? <div className="activity-list">{recent.map((record, index) => <ActivityRow key={`${record.timestamp}-${index}`} record={record} />)}</div> : <div className="empty-activity"><span className="empty-icon">✳</span><p>Your learning story starts here.</p><span>Solve a problem and your wins will show up here.</span></div>}</section>
          <section className="gentle-note"><span>✳</span><p><strong>Small steps, real understanding.</strong><br />There's no rush here. Take the time you need.</p></section>
        </aside>
      </section>
    </div>
  )
}

function StatCard({ label, value, note, icon, accent }) {
  return <article className="stat-card"><span className={`stat-icon ${accent}`}><Icon name={icon} size={17} /></span><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span></article>
}

function WeekChart({ records = [] }) {
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const values = days.map((_, index) => records.filter((record) => new Date(record.timestamp).getDay() === [1, 2, 3, 4, 5, 6, 0][index]).length)
  const heights = values.map((value) => value ? Math.min(100, 24 + value * 22) : 5)
  return <div className="week-chart" role="img" aria-label={`Activity over the week. ${values.reduce((sum, value) => sum + value, 0)} problems solved.`}><div className="chart-grid-line line-top" /><div className="chart-grid-line line-middle" /><div className="chart-bars">{days.map((day, index) => <div className={`chart-day ${index === (new Date().getDay() + 6) % 7 ? 'today' : ''}`} key={index}><span className={`chart-bar ${values[index] ? 'has-activity' : ''}`} style={{ height: `${heights[index]}%` }} /><small>{day}</small></div>)}</div></div>
}

function ActivityRow({ record }) {
  const prefix = ({ "Ohm's Law": 'Find the current: ', Power: 'Find the power: ', 'Series/Parallel': 'Find the equivalent resistance: ', 'Drift Velocity': 'Find the drift velocity: ', 'Carrier Concentration': 'Find the carrier concentration: ', 'Diode Equation': 'Find the diode current: ', 'BJT Gains': 'Find the collector current: ', 'JFET/MOSFET': 'Find the drain current: ' })[record.skill] || ''
  const label = record.field ? `${record.field} · ${record.skill}` : `${record.skill} ${record.source === 'solver' ? 'solver' : 'practice'}`
  return <div className="activity-row"><span className={`activity-check ${record.correct ? 'correct' : 'missed'}`}>{record.correct ? <Icon name="check" size={13} /> : '·'}</span><span className="activity-copy"><strong>{label}</strong><small>{record.expression ? <MathDisplay className="activity-equation" value={record.expression} latex={record.mathLatex} displayMode={false} /> : record.problem.replace(prefix, '')}</small></span><span className="activity-time">{formatTime(record.timestamp)}</span></div>
}

function formatTime(timestamp) {
  const date = new Date(timestamp)
  return date.toDateString() === new Date().toDateString() ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function AppliedCalculusPage({ records, level, onRecord, onAskTutor, onOpenScratch, field, setField, problem, setProblem, selected, setSelected, feedback, setFeedback, appliedFields }) {
  const fieldInfo = appliedFields.find((item) => item.name === field) || appliedFields[0]
  const fieldRecords = records.filter((record) => record.skill === 'Applied Physics' && record.field === field)
  const helpContext = [
    `Physics lab: ${field}.`,
    `Problem: ${problem.prompt}`,
    `Expression: ${problem.expression}`,
    selected ? `My current choice: ${selected}` : '',
    feedback ? `Answer: ${problem.answer}\nWorked steps: ${problem.steps.join(' ')}` : '',
  ].filter(Boolean).join('\n')

  function changeField(nextField) {
    setField(nextField)
    setProblem(createAppliedProblem(nextField, level))
    setSelected('')
    setFeedback(null)
  }

  function checkAnswer() {
    if (!selected || feedback) return
    const correct = selected === problem.answer
    onRecord(correct, problem)
    setFeedback({ correct, answer: problem.answer, steps: problem.steps })
  }

  function nextProblem() {
    setProblem(createAppliedProblem(field, level))
    setSelected('')
    setFeedback(null)
  }

  return (
    <div className="applied-page">
      <div className="page-title-row"><div><p className="eyebrow">PHYSICS, OUT IN THE LAB</p><h1>See the theory <em>at work.</em></h1><p className="page-description">Explore the physics behind circuits, semiconductors, and electronic devices.</p></div><span className="level-chip"><Icon name="bolt" size={15} /> Adaptive level {level}</span></div>
      <section className="applied-intro"><span className="applied-intro-symbol">Ω</span><div><p className="eyebrow">THE LAB TRACK</p><h2>From equations to working devices.</h2><p>Physical laws describe how circuits and devices behave. Work through practical examples, see every step, and connect the mathematics to your lab work.</p></div><span className="applied-intro-decoration" aria-hidden="true">V = IR</span></section>
      <section className="applied-fields" aria-label="Choose an application area">
        {appliedFields.map((item) => <button key={item.name} className={`applied-field-card ${field === item.name ? 'selected' : ''}`} onClick={() => changeField(item.name)} aria-pressed={field === item.name}><span className={`applied-field-icon ${item.tone}`}>{item.icon}</span><span className="applied-field-name">{item.name}</span><span className="applied-field-detail">{item.detail}</span><span className="applied-field-example">{item.example} <Icon name="arrow" size={13} /></span></button>)}
      </section>
      <HelpTools title="Stuck on this scenario?" description="Ask the tutor for a hint or sketch the circuit on your scratch pad." context={helpContext} onAskTutor={onAskTutor} onOpenScratch={onOpenScratch} />
      <div className="applied-workspace">
        <section className="question-card applied-question">
          <div className="question-top"><div className="question-topic"><span className={`applied-field-icon compact ${fieldInfo.tone}`}>{fieldInfo.icon}</span><strong>{field}</strong></div><span className="question-count"><span className="question-count-dot" /> LAB PROBLEM</span></div>
          <div className="question-content"><p className="question-prompt">{problem.prompt}</p><MathDisplay className="math-expression applied-expression" value={problem.expression} latex={problem.mathLatex} /><p className="answer-prompt">Choose the result that best fits the situation.</p></div>
          <fieldset className="answer-options" disabled={Boolean(feedback)}><legend className="sr-only">Answer choices</legend>{problem.options.map((option, index) => <label className={`answer-option ${selected === option ? 'selected' : ''} ${feedback && option === problem.answer ? 'answer-correct' : ''} ${feedback && selected === option && !feedback.correct ? 'answer-wrong' : ''}`} key={option}><input type="radio" name="applied-answer" value={option} checked={selected === option} onChange={() => setSelected(option)} /><span className="answer-letter">{String.fromCharCode(65 + index)}</span><MathDisplay className="answer-value" value={option} displayMode={false} />{feedback && option === problem.answer && <Icon name="check" size={17} />}</label>)}</fieldset>
          {feedback && <div className={`feedback-panel ${feedback.correct ? 'feedback-good' : 'feedback-try'}`} role="status"><span className="feedback-mark">{feedback.correct ? '✓' : '↗'}</span><div><strong>{feedback.correct ? 'That\'s the result.' : 'Let\'s trace the reasoning.'}</strong><p>{feedback.correct ? 'You connected the physics to the system.' : `The answer is ${feedback.answer}. Here's how the physics gets us there.`}</p><ol>{feedback.steps.map((step) => <li key={step}><MathContent className="feedback-step-content" content={step} /></li>)}</ol></div></div>}
          <div className="question-actions">{feedback ? <button className="button button-primary submit-button" onClick={nextProblem}>Try another example <Icon name="arrow" size={16} /></button> : <button className="button button-primary submit-button" onClick={checkAnswer} disabled={!selected}>Check the result <Icon name="arrow" size={16} /></button>}</div>
          <div className="question-footnote"><Icon name="lock" size={13} /> This lab problem is saved with your local progress.</div>
        </section>
        <aside className="applied-aside">
          <section className="coach-card"><span className="coach-orb">{fieldInfo.icon}</span><p className="eyebrow">WHY PHYSICS HERE?</p><h2>{fieldInfo.example}<br />starts with fundamental laws.</h2><p>{fieldInfo.detail} Choose an answer, then unpack the equations and what their units mean.</p></section>
          <section className="practice-progress-card"><div className="panel-heading"><div><p className="eyebrow">YOUR LAB NOTES</p><h2>{field} practice</h2></div></div><div className="applied-progress-number">{fieldRecords.length}<span> examples explored</span></div><div className="topic-progress-track"><span style={{ width: `${Math.min(100, fieldRecords.length * 12)}%` }} /></div><p className="progress-note">Each scenario connects a physics principle to a practical device.</p></section>
          <section className="offline-note"><Icon name="bolt" size={16} /><span>Generated and explained on your device.</span></section>
        </aside>
      </div>
      <section className="agent-labs">
        <div className="agent-section-heading"><div><p className="eyebrow">BENCH TOOLS</p><h2>Try the physics yourself</h2></div><button className="text-link" onClick={() => onOpenScratch('Lab bench: I am working out a voltage divider or LED resistor calculation.')}>Open scratch pad <Icon name="pencil" size={14} /></button></div>
        <div className="agent-lab-grid"><DividerLab /><LedLab /></div>
      </section>
    </div>
  )
}

const fmt = (value, digits = 3) => {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  if (abs !== 0 && (abs >= 10000 || abs < 0.01)) return value.toExponential(2)
  return String(Number(value.toPrecision(digits)))
}

function DividerLab() {
  const [vin, setVin] = useState('12')
  const [r1, setR1] = useState('1000')
  const [r2, setR2] = useState('2000')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  function calculate(event) {
    event.preventDefault()
    try {
      setResult(voltageDivider({ vin, r1, r2 }))
      setError('')
    } catch (calculationError) {
      setResult(null)
      setError(calculationError.message)
    }
  }

  const lines = result ? [
    `V_{out}=V_{in}\\frac{R_2}{R_1+R_2}=${fmt(result.vout)}\\ \\mathrm{V}`,
    `I=\\frac{V_{in}}{R_1+R_2}=${fmt(result.current * 1000)}\\ \\mathrm{mA}`,
    `P_{R_1}=${fmt(result.powerR1 * 1000)}\\ \\mathrm{mW}, \\quad P_{R_2}=${fmt(result.powerR2 * 1000)}\\ \\mathrm{mW}`,
  ] : []

  return <section className="math-lab-card"><div className="math-lab-heading"><span className="math-lab-symbol">V÷</span><div><p className="eyebrow">BENCH TOOL</p><h3>Voltage divider</h3></div></div><p className="math-lab-description">Two series resistors splitting a supply — the circuit behind potentiometers and sensor biasing.</p><form className="calculus-controls" onSubmit={calculate}><label>V<sub>in</sub> (V)<input type="number" value={vin} onChange={(event) => setVin(event.target.value)} step="any" /></label><label>R₁ (Ω)<input type="number" value={r1} onChange={(event) => setR1(event.target.value)} step="any" min="0" /></label><label>R₂ (Ω)<input type="number" value={r2} onChange={(event) => setR2(event.target.value)} step="any" min="0" /></label><button className="button button-primary" type="submit">Calculate</button></form>{error && <p className="solver-error">{error}</p>}{result && <div className="math-lab-result">{lines.map((latex) => <MathDisplay key={latex} latex={latex} />)}</div>}</section>
}

function LedLab() {
  const [supply, setSupply] = useState('9')
  const [ledId, setLedId] = useState('red')
  const [current, setCurrent] = useState('20')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  function calculate(event) {
    event.preventDefault()
    try {
      const led = LED_PRESETS.find((item) => item.id === ledId) || LED_PRESETS[0]
      setResult({ ...ledResistor({ supply, forwardVoltage: led.forwardVoltage, currentMa: current }), vf: led.forwardVoltage })
      setError('')
    } catch (calculationError) {
      setResult(null)
      setError(calculationError.message)
    }
  }

  const lines = result ? [
    `R_{min}=\\frac{V_s-V_f}{I}=\\frac{${fmt(Number(supply))}-${result.vf}}{${fmt(Number(current) / 1000)}}=${fmt(result.requiredR)}\\ \\Omega`,
    `R_{E12}=${fmt(result.standardR)}\\ \\Omega \\Rightarrow I_{\\mathrm{actual}}=${fmt(result.actualCurrentMa)}\\ \\mathrm{mA}`,
    `P_{\\mathrm{resistor}}=${fmt(result.resistorPower * 1000)}\\ \\mathrm{mW} \\Rightarrow \\text{use } \\geq ${fmt(result.rating)}\\ \\mathrm{W}`,
  ] : []

  return <section className="math-lab-card"><div className="math-lab-heading"><span className="math-lab-symbol">ΔV</span><div><p className="eyebrow">BENCH TOOL</p><h3>LED series resistor</h3></div></div><p className="math-lab-description">Size the current-limiting resistor for an LED — a real forward-bias problem from the diode chapter.</p><form className="calculus-controls" onSubmit={calculate}><label>Supply (V)<input type="number" value={supply} onChange={(event) => setSupply(event.target.value)} step="any" min="0" /></label><label>LED<select value={ledId} onChange={(event) => setLedId(event.target.value)}>{LED_PRESETS.map((led) => <option key={led.id} value={led.id}>{led.name} · V_f = {led.forwardVoltage} V</option>)}</select></label><label>Current (mA)<input type="number" value={current} onChange={(event) => setCurrent(event.target.value)} step="any" min="0" /></label><button className="button button-primary" type="submit">Calculate</button></form>{error && <p className="solver-error">{error}</p>}{result && <div className="math-lab-result">{lines.map((latex) => <MathDisplay key={latex} latex={latex} />)}</div>}</section>
}

function InferenceMeter({ metrics }) {
  const rate = Number(metrics.tokensPerSecond) || 0
  const width = Math.max(3, Math.min(100, rate / 80 * 100))
  const approximate = metrics.metricsSource === 'estimate'
  const duration = Number.isFinite(metrics.totalDurationMs)
    ? metrics.totalDurationMs < 1000 ? `${Math.round(metrics.totalDurationMs)} ms` : `${(metrics.totalDurationMs / 1000).toFixed(1)} s`
    : 'time n/a'
  const evaluation = Number.isFinite(metrics.evaluationDurationMs) ? `${Math.round(metrics.evaluationDurationMs)} ms generation` : 'generation time n/a'
  return <div className={`tutor-inference-meter ${approximate ? 'estimated' : ''}`} title={approximate ? 'Estimated from response length and total request time. Restart npm run dev to enable exact Ollama metrics.' : `${metrics.promptTokens} prompt tokens · ${metrics.completionTokens} generated tokens · ${evaluation} · ${duration}`}>
    <span className="inference-meter-track"><i style={{ width: `${width}%` }} /></span>
    <strong>{rate ? `${approximate ? '≈' : ''}${rate.toFixed(1)} tok/s` : '— tok/s'}</strong>
    <small>{metrics.promptTokens || 0} in · {metrics.completionTokens || 0} out · {approximate ? 'estimated' : duration}</small>
  </div>
}

const TUTOR_IMAGE_PLACEHOLDER = '(attached diagram — please read it)'

function stripTutorImages(messages) {
  const lastImageIndex = messages.reduce((latest, message, index) => (message.images?.length ? index : latest), -1)
  return messages.map(({ role, content, images }, index) => (
    index === lastImageIndex && images?.length ? { role, content, images } : { role, content }
  ))
}

function OllamaTutorPage({ initialContext, returnPage, onBack, onOpenScratch, onInference, copiedMessage, copyError, onCopy }) {
  const [connection, setConnection] = useState('checking')
  const [models, setModels] = useState([])
  const [model, setModel] = useState(() => localStorage.getItem('ohmiwatt-ollama-model') || '')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const draftTextareaRef = useRef(null)
  const [context, setContext] = useState(initialContext)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [streamingAnswer, setStreamingAnswer] = useState('')
  const [stoppedNotice, setStoppedNotice] = useState('')
  const abortControllerRef = useRef(null)
  const cancelReasonRef = useRef('')
  const messageEndRef = useRef(null)
  const [attachments, setAttachments] = useState([])
  const [attachNote, setAttachNote] = useState('')
  const fileInputRef = useRef(null)

  async function refreshConnection() {
    setConnection('checking')
    try {
      const status = await checkOllama()
      setModels(status.models)
      setConnection(status.connected ? 'connected' : 'offline')
      setModel((current) => preferredTutorModel(status.models, current))
    } catch {
      setModels([])
      setConnection('offline')
    }
  }

  useEffect(() => {
    refreshConnection()
  }, [])

  useEffect(() => {
    setContext(initialContext)
  }, [initialContext])

  useEffect(() => {
    if (model) localStorage.setItem('ohmiwatt-ollama-model', model)
    setAttachNote('')
  }, [model])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, sending, streamingAnswer])

  useEffect(() => () => {
    cancelReasonRef.current = 'unmount'
    abortControllerRef.current?.abort()
  }, [])

  async function sendMessage(event) {
    event.preventDefault()
    const question = draft.trim()
    if ((!question && !attachments.length) || !model || sending) return
    const selectedModel = model
    const previews = attachments.map((item) => item.dataUrl)
    const userMessage = {
      role: 'user',
      content: question || TUTOR_IMAGE_PLACEHOLDER,
      ...(previews.length ? { images: previews.map((dataUrl) => dataUrl.split(',')[1]), previews } : {}),
    }
    const conversation = [...messages, userMessage].slice(-12)
    const requestMessages = stripTutorImages(conversation)
    const controller = new AbortController()
    let partialAnswer = ''
    const startedAt = performance.now()
    abortControllerRef.current = controller
    cancelReasonRef.current = ''
    setMessages(conversation)
    setDraft('')
    setAttachments([])
    setError('')
    setStoppedNotice('')
    setStreamingAnswer('')
    setSending(true)
    try {
      const answer = await askOllamaStream({
        model: selectedModel,
        messages: requestMessages,
        context,
        walkthrough: false,
        signal: controller.signal,
        onToken: (token) => {
          partialAnswer += token
          setStreamingAnswer(partialAnswer)
        },
      })
      const metrics = getInferenceMetrics(answer, conversation, context, performance.now() - startedAt)
      const inference = { model: answer.model || selectedModel, ...metrics, timestamp: new Date().toISOString() }
      setMessages((current) => [...current, { role: 'assistant', content: answer.message, metrics }].slice(-12))
      onInference(inference)
    } catch (requestError) {
      const cancelReason = cancelReasonRef.current
      if (partialAnswer.trim()) {
        const metrics = getInferenceMetrics({ message: partialAnswer }, conversation, context, performance.now() - startedAt)
        onInference({ model: selectedModel, ...metrics, timestamp: new Date().toISOString() })
        if (!['revise', 'unmount'].includes(cancelReason)) {
          setMessages((current) => [...current, { role: 'assistant', content: partialAnswer, metrics, interrupted: true }].slice(-12))
        }
      }
      if (controller.signal.aborted) {
        if (cancelReason === 'stop' && !partialAnswer.trim()) setStoppedNotice('Generation stopped before a reply arrived.')
      } else {
        if (partialAnswer.trim()) setError(`The response stopped early: ${requestError.message}`)
        else setError(requestError.message)
      }
    } finally {
      const cancelReason = cancelReasonRef.current
      const isUnmounting = cancelReasonRef.current === 'unmount'
      if (abortControllerRef.current === controller) abortControllerRef.current = null
      if (!isUnmounting) {
        cancelReasonRef.current = ''
        setStreamingAnswer('')
        setSending(false)
        if (cancelReason === 'revise') window.requestAnimationFrame(() => draftTextareaRef.current?.focus())
      }
    }
  }

  function stopGeneration() {
    if (!abortControllerRef.current) return
    cancelReasonRef.current = 'stop'
    abortControllerRef.current.abort()
  }

  function reviseMessage(index) {
    const message = messages[index]
    if (message?.role !== 'user') return
    if (abortControllerRef.current) {
      cancelReasonRef.current = 'revise'
      abortControllerRef.current.abort()
    }
    setMessages(messages.slice(0, index))
    setDraft(message.content === TUTOR_IMAGE_PLACEHOLDER ? '' : message.content)
    setAttachments((message.previews || []).map((dataUrl) => ({ dataUrl })))
    setError('')
    setStoppedNotice('')
    setStreamingAnswer('')
    window.requestAnimationFrame(() => draftTextareaRef.current?.focus())
  }

  function insertTutorNotation(insertion, cursorOffset) {
    const textarea = draftTextareaRef.current
    const start = textarea?.selectionStart ?? draft.length
    const end = textarea?.selectionEnd ?? start
    if (draft.length - (end - start) + insertion.length > 4000) return
    setDraft(`${draft.slice(0, start)}${insertion}${draft.slice(end)}`)
    const cursor = start + (cursorOffset ?? insertion.length)
    window.requestAnimationFrame(() => {
      textarea?.focus()
      textarea?.setSelectionRange(cursor, cursor)
    })
  }

  function clearContext() {
    setContext('')
  }

  async function attachFiles(fileList) {
    const files = [...(fileList || [])]
      .filter((file) => file.type.startsWith('image/'))
      .slice(0, Math.max(0, MAX_TUTOR_IMAGES - attachments.length))
    if (!files.length) return
    try {
      const dataUrls = await Promise.all(files.map(readImageFile))
      setAttachments((current) => [...current, ...dataUrls.map((dataUrl) => ({ dataUrl }))].slice(0, MAX_TUTOR_IMAGES))
      setAttachNote('')
    } catch {
      setError('Could not read that image — try a PNG or JPEG file.')
    }
  }

  function pasteImages(event) {
    const files = [...(event.clipboardData?.files || [])].filter((file) => file.type.startsWith('image/'))
    if (!files.length) return
    event.preventDefault()
    if (!visionReady) {
      setAttachNote(`${model || 'The selected model'} cannot read images — pick a model marked · vision in the list above.`)
      return
    }
    attachFiles(files)
  }

  function requestAttach() {
    if (!visionReady) {
      setAttachNote(`${model || 'The selected model'} cannot read images — pick a model marked · vision in the list above.`)
      return
    }
    fileInputRef.current?.click()
  }

  const ready = connection === 'connected' && Boolean(model)
  const visionReady = ready && models.find((item) => item.name === model)?.vision === true
  const draftPreview = prepareMathPreviewContent(draft)
  const showDraftPreview = draftPreview !== draft || ['$', '\\(', '\\[', '**', '__', '`'].some((marker) => draft.includes(marker))
  return (
    <div className="tutor-page">
      <div className="page-title-row"><div><button className="back-link tutor-back" onClick={onBack}>← Back to {pageLabel(returnPage)}</button><p className="eyebrow">YOUR PRIVATE, LOCAL PHYSICS GUIDE</p><h1>Let’s figure it <em>out together.</em></h1><p className="page-description">Ask for a hint, a clearer explanation, or another way to think about the problem.</p></div><span className={`level-chip tutor-connection ${connection}`}><span className="tutor-connection-dot" />{connection === 'connected' ? 'Ollama connected' : connection === 'checking' ? 'Checking Ollama' : 'Ollama not connected'}</span></div>
      <div className="tutor-layout">
        <section className="tutor-chat-card">
          <header className="tutor-chat-header"><div className="tutor-avatar"><Icon name="spark" size={18} /></div><div className="tutor-header-copy"><strong>Ohm I Watt! tutor</strong><span>{ready ? `Running locally with ${model}` : 'Your questions stay on this device'}</span></div><div className="tutor-model-picker"><label htmlFor="ollama-model">MODEL</label><select id="ollama-model" value={model} onChange={(event) => setModel(event.target.value)} disabled={!models.length || sending} aria-label="Choose a local Ollama model" title={sending ? 'Stop the current turn before changing models' : 'Choose an installed local model'}>{models.length ? models.map((item) => <option key={item.name} value={item.name}>{item.name}{item.vision ? ' · vision' : ''}</option>) : <option value="">No local models found</option>}</select></div></header>
          <div className="tutor-transcript" aria-live="polite" aria-label="Tutoring conversation">
            {!messages.length && <div className="tutor-welcome"><img className="tutor-welcome-mark tutor-welcome-logo" src="/ohmiwatt-icon.png" alt="" /><p className="eyebrow">{ready ? 'READY WHEN YOU ARE' : 'LOCAL TUTORING'}</p><h2>{ready ? 'What are you working through?' : connection === 'checking' ? 'Checking for your local model…' : 'Your tutor runs with Ollama.'}</h2><p>{ready ? 'I can offer a hint first, explain a step, or help connect the physics to a circuit or semiconductor problem.' : 'Start Ollama and install a model on this device to enable private, in-app guidance.'}</p>{!ready && <div className="tutor-setup"><span>1</span><p>Start the Ollama app or service.</p><span>2</span><p>Install a model, for example <code>ollama pull qwen2.5:3b</code>.</p><span>3</span><p>Refresh this connection to begin.</p></div>}</div>}
            {messages.map((message, index) => <article className={`tutor-message ${message.role}${message.interrupted ? ' interrupted' : ''}`} key={`${message.role}-${index}`}><div className="tutor-message-head"><span className="tutor-message-label">{message.role === 'assistant' ? `OHM I WATT! TUTOR${message.interrupted ? ' · STOPPED' : ''}` : 'YOU'}</span><div className="tutor-message-actions">{message.role === 'user' && <button className="tutor-message-action" type="button" title="Edit this prompt and remove all later turns" aria-label="Revise this prompt and remove later turns" onClick={() => reviseMessage(index)}>Revise</button>}{message.role === 'assistant' && <button className="tutor-copy-button" onClick={() => onCopy(message.content, index)} aria-label={copiedMessage === index ? 'Tutor response copied' : 'Copy tutor response'}><Icon name={copiedMessage === index ? 'check' : 'copy'} size={13} />{copiedMessage === index ? 'Copied' : 'Copy'}</button>}</div></div>{message.previews?.length > 0 && <div className="tutor-message-images">{message.previews.map((src, imageIndex) => <img key={imageIndex} src={src} alt={`Diagram attached to your message ${imageIndex + 1}`} />)}</div>}<MathContent className="tutor-message-content" content={message.role === 'user' ? prepareMathPreviewContent(message.content) : message.content} />{message.interrupted && <p className="tutor-interrupted-note">Partial response; generation was stopped.</p>}{message.metrics && <InferenceMeter metrics={message.metrics} />}</article>)}
            {sending && (streamingAnswer ? <article className="tutor-message assistant tutor-streaming"><span className="tutor-message-label">OHM I WATT! TUTOR · GENERATING</span><MathContent className="tutor-message-content" content={streamingAnswer} /></article> : <article className="tutor-message assistant tutor-thinking"><span className="tutor-message-label">OHM I WATT! TUTOR</span><p><span /><span /><span /> Thinking through it…</p></article>)}
            {stoppedNotice && <p className="tutor-stopped-notice" role="status">{stoppedNotice}</p>}
            <div ref={messageEndRef} />
          </div>
          {context && <div className="tutor-context"><span><Icon name="check" size={13} /> Problem context attached</span><button onClick={clearContext} aria-label="Remove attached problem context">Remove</button><p>{context.split('\n')[0]}</p></div>}
          {attachments.length > 0 && <div className="tutor-attachments"><span className="tutor-attachments-label"><Icon name="image" size={13} /> {attachments.length} diagram{attachments.length > 1 ? 's' : ''} attached</span>{attachments.map((item, index) => <span className="tutor-attachment" key={index}><img src={item.dataUrl} alt={`Attached diagram ${index + 1}`} /><button type="button" onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove attached diagram ${index + 1}`}>×</button></span>)}</div>}
          {attachNote && <p className="tutor-attach-note" role="status">{attachNote}</p>}
          {error && <div className="tutor-error" role="alert"><span>{error}</span><button onClick={refreshConnection}>Check connection</button></div>}
          {copyError && <p className="copy-error" role="status">{copyError}</p>}
          <form className="tutor-composer" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="tutor-question">Ask the local physics tutor</label>
            <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => { attachFiles(event.target.files); event.target.value = '' }} />
            <textarea ref={draftTextareaRef} id="tutor-question" value={draft} onChange={(event) => setDraft(event.target.value)} onPaste={pasteImages} maxLength={4000} placeholder={ready ? 'Ask a question or request a hint…' : 'Connect a local Ollama model to start tutoring…'} disabled={!ready || sending} rows={2} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form.requestSubmit() } }} />
            {showDraftPreview && <section className="tutor-draft-preview" aria-label="Formatted message preview"><span className="tutor-draft-preview-label">FORMATTED PREVIEW</span><MathContent className="tutor-draft-preview-content" content={draftPreview} /></section>}
            <div className="tutor-composer-tools">
              <span>Build a formula · pasted notation previews below</span>
              <button type="button" className={`tutor-attach-button ${visionReady ? '' : 'no-vision'}`} onClick={requestAttach} disabled={!ready || sending} title={visionReady ? 'Attach a circuit diagram or problem figure' : 'The selected model cannot read images — pick a model marked · vision'}><Icon name="image" size={14} /> Add diagram</button>
              <MathNotationPicker className="tutor-formula-picker" mode="formula" buttonLabel="Formula builder" onSelect={insertTutorNotation} />
            </div>
            <div className="tutor-composer-bottom"><span>{sending ? `Generating with ${model} · stop to switch models` : ready ? `Private local session · ${draft.length}/4,000` : 'No cloud tutor fallback is used'}</span>{sending ? <button className="button tutor-stop-button" type="button" aria-label="Stop the current tutor response" onClick={stopGeneration}>Stop</button> : <button className="button button-primary" type="submit" disabled={!ready || (!draft.trim() && !attachments.length)}>Ask tutor <Icon name="arrow" size={15} /></button>}</div>
          </form>
        </section>
        <aside className="tutor-aside"><section className="coach-card"><span className="coach-orb"><Icon name="lock" size={15} /></span><p className="eyebrow">LOCAL BY DESIGN</p><h2>Your tutor stays<br />on your machine.</h2><p>Ohm I Watt! sends your question to the Ollama service on this device. It does not use a hosted AI or save chat messages to your learning history.</p><p className="tutor-caveat">AI explanations can make mistakes. Check the reasoning, units, and sign against your worked solution.</p></section><section className="tutor-scratch-card"><span className="tutor-scratch-mark"><Icon name="pencil" size={16} /></span><div><p className="eyebrow">WORK IT OUT</p><strong>Scratch alongside your tutor</strong><span>Draw a circuit diagram or keep your steps nearby.</span></div><button className="button button-subtle" onClick={() => onOpenScratch(context)}><Icon name="arrow" size={14} /> Open</button></section><section className="tutor-hints"><p className="eyebrow">A FEW WAYS TO START</p>{['Can you give me a hint, not the answer?', 'Why is the depletion region wider in reverse bias?', 'How does drift velocity relate to current?'].map((question) => <button key={question} onClick={() => setDraft(question)} disabled={!ready}>{question}<Icon name="arrow" size={14} /></button>)}</section><button className="button button-subtle tutor-refresh" onClick={refreshConnection} disabled={connection === 'checking'}><Icon name="bolt" size={15} /> {connection === 'checking' ? 'Checking…' : 'Check Ollama connection'}</button></aside>
      </div>
      <AiDisclaimer />
    </div>
  )
}

function ProblemSolverPage({ mode, setMode, result, error, onSolve, onAskTutor, skills, speechRate = 1 }) {
  const [input, setInput] = useState('')
  const [wordProblem, setWordProblem] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [extracting, setExtracting] = useState(false)
  const [extractStatus, setExtractStatus] = useState('')
  const [extractNote, setExtractNote] = useState('')
  const [analyzerImage, setAnalyzerImage] = useState('')
  const [builderOpen, setBuilderOpen] = useState(false)
  const [solverModels, setSolverModels] = useState([])
  const [solverModel, setSolverModel] = useState(() => localStorage.getItem('ohmiwatt-solver-model') || '')
  const analyzerFileRef = useRef(null)
  const extractAbortRef = useRef(null)
  useEffect(() => () => extractAbortRef.current?.abort(), [])
  const example = SOLVER_EXAMPLES[mode] || 'V = 12, R = 6'
  useEffect(() => {
    let cancelled = false
    checkOllama().then((status) => { if (!cancelled) setSolverModels(status.connected ? status.models : []) }).catch(() => {})
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    if (solverModel) localStorage.setItem('ohmiwatt-solver-model', solverModel)
    else localStorage.removeItem('ohmiwatt-solver-model')
  }, [solverModel])
  function analyze() {
    setAnalysis(classifyProblem(wordProblem))
  }
  function applyAnalysis(domain) {
    setMode(domain)
    setInput(analysis?.best?.mode === domain && analysis.suggestion ? analysis.suggestion.input : SOLVER_EXAMPLES[domain] || '')
  }
  async function attachAnalyzerImage(fileList) {
    const file = [...(fileList || [])].find((item) => item.type.startsWith('image/'))
    if (!file) return
    try {
      setAnalyzerImage(await readImageFile(file))
    } catch {
      setExtractNote('Could not read that image — try a PNG or JPEG file.')
    }
  }
  function pasteAnalyzerImage(event) {
    const files = [...(event.clipboardData?.files || [])].filter((file) => file.type.startsWith('image/'))
    if (!files.length) return
    attachAnalyzerImage(files)
  }
  async function extractWithModel() {
    const target = analysis?.best?.mode || (analyzerImage ? 'auto' : mode)
    setExtracting(true)
    setExtractNote('')
    try {
      const status = await checkOllama()
      if (!status.connected) throw new Error('Ollama is not connected — start it and try again.')
      const saved = localStorage.getItem('ohmiwatt-ollama-model') || ''
      const manual = solverModel && status.models.find((item) => item.name === solverModel)
      const chosen = manual?.name || (analyzerImage
        ? (status.models.find((item) => item.name === saved && item.vision)?.name
          || status.models.find((item) => item.vision)?.name
          || '')
        : preferredTutorModel(status.models, saved))
      if (!chosen) throw new Error(analyzerImage ? 'A diagram is attached but no vision-capable model is installed — pull one like qwen3-vl or llava, or remove the image.' : 'No local model is installed to extract variables.')
      if (analyzerImage && manual && !manual.vision) throw new Error(`${manual.name} cannot read images — the diagram would be ignored. Pick a model marked · vision or remove the diagram.`)
      setExtractStatus(`${chosen} is ${analyzerImage ? 'reading the attached screenshot' : 'extracting the variables'} — vision models can take a minute…`)
      const controller = new AbortController()
      extractAbortRef.current = controller
      const result = await extractSolverInput({
        model: chosen,
        problem: wordProblem.trim() || 'The attached screenshot shows a physics problem — read the diagram, the question text, and the numbers. Ignore the answer choices.',
        mode: target,
        image: analyzerImage ? analyzerImage.split(',')[1] : undefined,
        signal: controller.signal,
      })
      const resolvedMode = skills.some((item) => item.name === result.topic) ? result.topic : (target === 'auto' ? mode : target)
      setMode(resolvedMode)
      setInput(result.extraction)
      try {
        solveMathInput(resolvedMode, result.extraction)
        setExtractNote(`Extracted with ${chosen} into the ${resolvedMode} format${target === 'auto' && result.topic ? ' (topic detected from the screenshot)' : ''} — check the values, then solve.`)
      } catch {
        setExtractNote(`${chosen} produced a line the solver can't fully parse — edit it below, then solve.`)
      }
    } catch (extractError) {
      setExtractNote(extractError.name === 'AbortError' ? 'Stopped — nothing was extracted.' : extractError.message)
    } finally {
      extractAbortRef.current = null
      setExtracting(false)
      setExtractStatus('')
    }
  }
  function readSteps() {
    if (!result || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(`${result.answer}. ${result.steps.join(' ')}`)
    utterance.rate = speechRate
    window.speechSynthesis.speak(utterance)
  }
  return (
    <div className="solver-page">
      <div className="page-title-row"><div><p className="eyebrow">A TOOL FOR THINKING</p><h1>The Solver <em>lab.</em></h1><p className="page-description">Choose a physics topic, type your problem, then work through it step by step.</p></div><span className="level-chip"><Icon name="bolt" size={15} /> Works offline</span></div>
      <div className="solver-layout">
        <section className="solver-card">
          <div className="solver-heading"><span className="solver-icon">Ω</span><div><p className="eyebrow">YOUR PERSONAL PHYSICS HELPER</p><h2>What are you working on?</h2></div></div>
          <section className="solver-analyzer">
            <label className="solver-label" htmlFor="solver-word-problem">Paste a word problem — identify the physics first</label>
            <div className="solver-analyzer-row">
              <textarea id="solver-word-problem" value={wordProblem} onChange={(event) => { setWordProblem(event.target.value); setAnalysis(null) }} onPaste={pasteAnalyzerImage} rows={3} maxLength={3000} placeholder="e.g. A 12 V battery is connected across a 6 Ω resistor. Find the current through it. You can also paste a screenshot of the problem." />
              <button className="button button-subtle" type="button" onClick={analyze} disabled={wordProblem.trim().length < 8}>Identify <Icon name="arrow" size={14} /></button>
            </div>
            {analyzerImage && <div className="solver-analyzer-image"><img src={analyzerImage} alt="Problem diagram to send to the extraction model" /><button type="button" onClick={() => setAnalyzerImage('')} aria-label="Remove attached diagram">×</button><span>A full problem screenshot works too — the vision model reads the diagram, question, and detects the topic.</span></div>}
            <input ref={analyzerFileRef} type="file" accept="image/*" hidden onChange={(event) => { attachAnalyzerImage(event.target.files); event.target.value = '' }} />
            <div className="solver-analyzer-actions">
              <button className="button button-subtle" type="button" onClick={extractWithModel} disabled={(wordProblem.trim().length < 8 && !analyzerImage) || extracting}>{extracting ? 'Extracting…' : 'Extract with local model'}</button>
              <button className="button button-subtle" type="button" onClick={() => analyzerFileRef.current?.click()} title="Attach a screenshot of the whole problem — question, diagram, and answer choices. A vision model detects the topic and reads the values."><Icon name="image" size={14} /> Attach diagram</button>
              {solverModels.length > 0 && <select className="solver-model-picker" value={solverModel} onChange={(event) => setSolverModel(event.target.value)} disabled={extracting} aria-label="Choose the extraction model" title="Which local model reads the problem — Auto picks the saved tutor model, or a vision model when a diagram is attached"><option value="">Auto model</option>{solverModels.map((item) => <option key={item.name} value={item.name}>{item.name}{item.vision ? ' · vision' : ''}</option>)}</select>}
              <span className="solver-analyzer-hint">The model only reads the problem (or a full screenshot of it) and writes solver variables — the lab still does the math.</span>
            </div>
            {extracting && <p className="solver-inference-status" role="status"><span className="solver-inference-dot" aria-hidden="true" />{extractStatus || 'Contacting the local model…'}<button className="button button-subtle solver-stop" type="button" onClick={() => extractAbortRef.current?.abort()}>Stop</button></p>}
            <button className="button button-subtle solver-builder-toggle" type="button" onClick={() => setBuilderOpen((open) => !open)} aria-expanded={builderOpen}>{builderOpen ? 'Hide circuit builder' : 'Or build the circuit yourself'} <Icon name="arrow" size={13} /></button>
            {builderOpen && <CircuitBuilder
              onApply={(line) => { setMode('Series/Parallel'); setInput(line); setExtractNote('Circuit builder wrote the solver line — check it, then solve.') }}
              onExtractImage={async (file, onStatus, signal) => {
                const dataUrl = await readImageFile(file)
                const status = await checkOllama()
                if (!status.connected) throw new Error('Ollama is not connected — start it, then import the diagram again.')
                const saved = localStorage.getItem('ohmiwatt-ollama-model') || ''
                const manual = solverModel && status.models.find((item) => item.name === solverModel)
                if (manual && !manual.vision) throw new Error(`${manual.name} cannot read images — pick a model marked · vision in the extraction model list.`)
                const chosen = manual?.name || status.models.find((item) => item.name === saved && item.vision)?.name
                  || status.models.find((item) => item.vision)?.name
                  || ''
                if (!chosen) throw new Error('No vision-capable model is installed — pull one like qwen3-vl or llava to read diagram images.')
                onStatus?.(`${chosen} is reading the diagram — vision models can take a minute…`)
                const result = await extractSolverInput({
                  model: chosen,
                  problem: 'Read the resistor network in the attached circuit diagram and output the solver input line: the net = expression (series +, parallel ||) plus any resistor values, supply, and find target shown.',
                  mode: 'Series/Parallel',
                  image: dataUrl.split(',')[1],
                  signal,
                })
                return result.extraction
              }}
            />}
            {extractNote && <p className="solver-analysis-note" role="status">{extractNote}</p>}
            {analysis && (analysis.best ? (
              <div className="solver-analysis" aria-live="polite">
                <div className="solver-analysis-head">
                  <span className={`solver-analysis-chip ${analysis.confidence}`}>{analysis.confidence === 'strong' ? 'Strong match' : 'Likely match'}</span>
                  <strong>{analysis.best.mode}</strong>
                  {analysis.matches.length > 1 && <span className="solver-analysis-alt">also possible: {analysis.matches.slice(1).map((m) => <button key={m.mode} type="button" onClick={() => applyAnalysis(m.mode)}>{m.mode}</button>)}</span>}
                </div>
                <ul className="solver-principles">{analysis.best.principles.map((principle) => <li key={principle}>{principle}</li>)}</ul>
                <div className="solver-formulas">{analysis.best.formulas.map((formula) => <MathDisplay key={formula} latex={formula} displayMode />)}</div>
                {analysis.givens.length > 0 && <div className="solver-givens"><span className="solver-givens-label">EXTRACTED GIVENS</span>{analysis.givens.map((given, index) => <span className="solver-given" key={index} title={given.raw}>{given.sym} = {given.value}</span>)}</div>}
                <button className="button button-primary solver-apply" type="button" onClick={() => applyAnalysis(analysis.best.mode)}>
                  {analysis.suggestion ? 'Use this topic & values' : 'Use this topic'} <Icon name="arrow" size={14} />
                </button>
                {!analysis.suggestion && <p className="solver-analysis-note">No complete variable set found — the example format is loaded; fill in your values.</p>}
              </div>
            ) : (
              <div className="solver-analysis solver-analysis-none" aria-live="polite">No confident match — pick a topic below, or rephrase the problem with more physics terms.</div>
            ))}
          </section>
          <div className="solver-modes" role="group" aria-label="Physics topic">{skills.map((item) => <button key={item.name} className={`solver-mode ${mode === item.name ? 'active' : ''}`} onClick={() => setMode(item.name)} aria-pressed={mode === item.name}><span className={`topic-symbol ${item.tone}`}>{item.icon}</span>{item.name}</button>)}</div>
          <form onSubmit={(event) => { event.preventDefault(); onSolve(input) }}>
            <label className="solver-label" htmlFor="physics-problem">Your problem</label>
            <div className="solver-input-row"><input id="physics-problem" value={input} onChange={(event) => setInput(event.target.value)} placeholder={example} autoComplete="off" /><button className="button button-primary" type="submit" disabled={!input.trim()}>Solve it <Icon name="arrow" size={16} /></button></div>
            <p className="solver-example">Try an example: <button type="button" onClick={() => setInput(example)}>{example}</button></p>
          </form>
          {error && <p className="solver-error" role="alert">{error}</p>}
          {result ? <section className="solver-result" aria-live="polite"><div className="result-top"><span className="result-check"><Icon name="check" size={15} /></span><span className="eyebrow">LET’S BREAK IT DOWN</span><button className="text-link" onClick={readSteps}><Icon name="volume" size={15} /> Read it aloud</button></div><div className="result-answer">{result.answer}</div><ol className="solver-steps">{result.steps.map((step) => <li key={step}><MathContent className="solver-step-content" content={step} /></li>)}</ol><button className="button button-subtle tutor-context-button" onClick={() => onAskTutor(`Problem: ${result.input}\nMy current result: ${result.answer}\nMy working: ${result.steps.join(' ')}`)}><Icon name="chat" size={15} /> Ask your local tutor about this</button></section> : <div className="solver-empty"><span className="empty-icon">Ω</span><p>Your explanation will show up here.</p><span>We’ll take it one step at a time.</span></div>}
          <p className="solver-privacy"><Icon name="lock" size={13} /> Your problem and progress stay on this device.</p>
        </section>
        <aside className="solver-aside"><section className="coach-card"><span className="coach-orb">✳</span><p className="eyebrow">A NOTE FROM YOUR STUDY BUDDY</p><h2>Answers are nice.<br />Understanding is better.</h2><p>Use the steps as a guide, then try explaining the idea in your own words. That’s when it really sticks.</p></section><section className="solver-support"><p className="eyebrow">WHAT I CAN HELP WITH</p><div><span>Ω</span><p><strong>Circuits</strong><small>Ohm’s law, power, series & parallel resistance</small></p></div><div><span>n,p</span><p><strong>Semiconductors</strong><small>Drift velocity, carriers, diode equation</small></p></div><div><span>β</span><p><strong>Transistors</strong><small>BJT gains, JFET & MOSFET bias current</small></p></div></section><section className="offline-note"><Icon name="bolt" size={16} /><span>No internet needed. No data leaves your device.</span></section></aside>
      </div>
    </div>
  )
}

function PracticePage({ skill, records, setSkill, problem, selected, setSelected, feedback, onSubmit, onNext, onVoice, voiceMessage, level, onAskTutor, skills }) {
  const skillProgress = useMemo(() => getSkillProgress(records, skill), [records, skill])
  const selectedSkill = skills.find((item) => item.name === skill) || skills[0]
  return (
    <div className="practice-page">
      <div className="page-title-row"><div><p className="eyebrow">PRACTICE, YOUR WAY</p><h1>Make it <em>click.</em></h1><p className="page-description">One thoughtful question at a time. You’ve got this.</p></div><span className="level-chip"><Icon name="bolt" size={15} /> Adaptive level {level}</span></div>
      <div className="practice-layout">
        <section className="question-card">
          <div className="question-top"><div className="question-topic"><span className={`topic-symbol ${selectedSkill.tone}`}>{selectedSkill.icon}</span><select value={skill} onChange={(event) => setSkill(event.target.value)} aria-label="Choose a practice topic">{skills.map((item) => <option key={item.name}>{item.name}</option>)}</select></div><span className="question-count"><span className="question-count-dot" /> YOUR NEXT QUESTION</span></div>
          <div className="question-content"><p className="question-prompt">{problem.prompt}</p><MathDisplay className="math-expression" value={problem.expression} latex={problem.mathLatex} />{problem.diagram && <CircuitSchematic className="practice-diagram" tree={problem.diagram.tree} values={problem.diagram.values} />}<p className="answer-prompt">Choose the answer that feels right.</p></div>
          <fieldset className="answer-options" disabled={Boolean(feedback)}><legend className="sr-only">Answer choices</legend>{problem.options.map((option, index) => <label className={`answer-option ${selected === option ? 'selected' : ''} ${feedback && option === problem.answer ? 'answer-correct' : ''} ${feedback && selected === option && !feedback.correct ? 'answer-wrong' : ''}`} key={option}><input type="radio" name="answer" value={option} checked={selected === option} onChange={() => setSelected(option)} /><span className="answer-letter">{String.fromCharCode(65 + index)}</span><MathDisplay className="answer-value" value={option} displayMode={false} />{feedback && option === problem.answer && <Icon name="check" size={17} />}</label>)}</fieldset>
          {feedback && <><div className={`feedback-panel ${feedback.correct ? 'feedback-good' : 'feedback-try'}`} role="status"><span className="feedback-mark">{feedback.correct ? '✓' : '↗'}</span><div><strong>{feedback.correct ? 'That’s it. Nice work.' : 'Not quite—and that’s okay.'}</strong><p>{feedback.correct ? 'You got there by thinking it through.' : `The answer is ${feedback.answer}. Let’s walk through it together.`}</p><ol>{feedback.steps.map((step) => <li key={step}><MathContent className="feedback-step-content" content={step} /></li>)}</ol></div></div><button className="button button-subtle tutor-context-button" onClick={() => onAskTutor(`Practice problem (${skill}): ${problem.prompt}\n${problem.expression}\nMy answer: ${selected}\nCorrect answer: ${problem.answer}\nWorking: ${problem.steps.join(' ')}`)}><Icon name="chat" size={15} /> Ask your local tutor about this</button></>}
          {voiceMessage && <p className="voice-message" role="status">{voiceMessage}</p>}
          <div className="question-actions">{!feedback ? <><button className="button button-primary submit-button" onClick={onSubmit} disabled={!selected}>Check my answer <Icon name="arrow" size={16} /></button><button className="button button-subtle voice-button" onClick={onVoice}><Icon name="mic" size={16} /> Say your answer</button></> : <button className="button button-primary submit-button" onClick={onNext}>Try another <Icon name="arrow" size={16} /></button>}</div>
          <div className="question-footnote"><Icon name="lock" size={13} /> Your work is saved privately on this device.</div>
        </section>
        <aside className="practice-aside"><section className="coach-card"><span className="coach-orb">✳</span><p className="eyebrow">A FRIENDLY REMINDER</p><h2>Understanding<br />takes its own time.</h2><p>Try a guess, notice what happens, and use the steps to make sense of it.</p></section><section className="practice-progress-card"><div className="panel-heading"><div><p className="eyebrow">YOUR LEARNING PATH</p><h2>Topic progress</h2></div></div><div className="topic-progress-row"><span className={`skill-icon small ${selectedSkill.tone}`}>{selectedSkill.icon}</span><span className="topic-progress-copy"><strong>{skill}</strong><small>{skillProgress}% explored</small></span></div><div className="topic-progress-track"><span style={{ width: `${skillProgress}%` }} /></div><p className="progress-note">Each practice session helps personalize what you see next.</p></section><section className="offline-note"><Icon name="bolt" size={16} /><span>Works offline, too.</span></section></aside>
      </div>
    </div>
  )
}

function QuizPage({ quiz, quizIndex, quizAnswers, skill, problem, selected, setSelected, onStart, onNext, onAskTutor, onOpenScratch, quizTopics }) {
  if (!quiz) {
    return <div className="quiz-page"><div className="page-title-row"><div><p className="eyebrow">LOW-PRESSURE CHECK-IN</p><h1>Practice what <em>you know.</em></h1><p className="page-description">Short quizzes, no timers, and no judgment. Just a way to notice how far you’ve come.</p></div></div><div className="quiz-grid">{quizTopics.map((item) => <article className="quiz-topic-card" key={item.name}><span className={`skill-icon ${item.tone}`}>{item.icon}</span><span className="quiz-duration"><Icon name="clock" size={14} /> {item.time}</span><h2>{item.name}</h2><p>{item.questions} questions to help it all settle in.</p><button className="button button-secondary" onClick={() => onStart(item.skill, true)}>Start a little quiz <Icon name="arrow" size={15} /></button></article>)}</div><HelpTools title="Want a little help before you begin?" description="Ask for a concept refresher or open a page to work things out." context="I am preparing for an Ohm I Watt! physics quiz. Help me review a concept with a hint-first explanation." onAskTutor={onAskTutor} onOpenScratch={onOpenScratch} /><section className="quiz-reassurance"><span>✳</span><p><strong>It’s about learning, not scoring.</strong> Take a breath, take your time, and remember: every answer teaches you something.</p></section></div>
  }

  if (quiz.complete) {
    const score = quizAnswers.filter((answer) => answer.correct).length
    const reviewContext = `I finished a ${skill} quiz and got ${score} out of ${quizAnswers.length} correct. Help me review the ideas I may need to revisit.`
    return <div className="quiz-page"><QuizComplete answers={quizAnswers} onAgain={() => onStart(skill, true)} onBack={() => onStart(skill)} /><HelpTools title="Review anything that felt tricky?" description="Take a question to the tutor or work it through on the scratch pad." context={reviewContext} onAskTutor={onAskTutor} onOpenScratch={onOpenScratch} /></div>
  }

  const questionContext = [
    `I am on question ${quizIndex + 1} of a ${skill} quiz.`,
    `Problem: ${problem.prompt}`,
    `Expression: ${problem.expression}`,
    selected ? `My current choice is ${selected}.` : '',
    'Please give me a hint without revealing the answer.',
  ].filter(Boolean).join('\n')
  return <div className="quiz-page"><button className="back-link" onClick={() => onStart(skill)}><span>←</span> Leave quiz</button><div className="quiz-session"><div className="quiz-session-top"><div><p className="eyebrow">A MOMENT TO CHECK IN</p><h1>{skill} <em>quiz</em></h1></div><span className="quiz-step">Question {quizIndex + 1} <span>/ 5</span></span></div><div className="quiz-step-track"><span style={{ width: `${((quizIndex + 1) / 5) * 100}%` }} /></div><div className="question-content quiz-question-content"><p className="question-prompt">{problem.prompt}</p><MathDisplay className="math-expression" value={problem.expression} latex={problem.mathLatex} />{problem.diagram && <CircuitSchematic className="practice-diagram" tree={problem.diagram.tree} values={problem.diagram.values} />}<p className="answer-prompt">Which answer feels right to you?</p></div><fieldset className="answer-options"><legend className="sr-only">Answer choices</legend>{problem.options.map((option, index) => <label className={`answer-option ${selected === option ? 'selected' : ''}`} key={option}><input type="radio" name="quiz-answer" value={option} checked={selected === option} onChange={() => setSelected(option)} /><span className="answer-letter">{String.fromCharCode(65 + index)}</span><MathDisplay className="answer-value" value={option} displayMode={false} /></label>)}</fieldset><HelpTools title="Need a hand with this question?" description="Get a hint from the local tutor or open it on your scratch pad. Your quiz will be here when you return." context={questionContext} onAskTutor={onAskTutor} onOpenScratch={onOpenScratch} /><button className="button button-primary quiz-next" onClick={onNext} disabled={!selected}>{quizIndex === 4 ? 'See how I did' : 'Next question'} <Icon name="arrow" size={16} /></button><p className="quiz-no-timer"><Icon name="clock" size={14} /> No timer. Take all the time you need.</p></div></div>
}

function HelpTools({ title, description, context, onAskTutor, onOpenScratch }) {
  return <section className="help-tools" aria-label="Study help"><div className="help-tools-copy"><span className="help-tools-mark">?</span><div><strong>{title}</strong><p>{description}</p></div></div><div className="help-tools-actions"><button className="button button-secondary" onClick={() => onAskTutor(context)}><Icon name="chat" size={15} /> Ask physics tutor</button><button className="button button-subtle" onClick={() => onOpenScratch(context)}><Icon name="pencil" size={15} /> Open scratch pad</button></div></section>
}

function QuizComplete({ answers, onAgain, onBack }) {
  const correct = answers.filter((answer) => answer.correct).length
  return <div className="quiz-complete"><span className="complete-burst">✳</span><p className="eyebrow">THAT’S FIVE MOMENTS OF PRACTICE</p><h1>You showed up.<br /><em>That’s what counts.</em></h1><p className="complete-score">{correct} <span>out of</span> {answers.length} <span>felt familiar this time</span></p><div className="complete-review">{answers.map((answer, index) => <div key={index} className="review-row"><span className={`review-icon ${answer.correct ? 'correct' : ''}`}>{answer.correct ? '✓' : '·'}</span><span>{answer.problem.skill}</span><MathDisplay className="review-expression" value={answer.problem.expression} displayMode={false} /><MathDisplay className="review-answer" value={answer.problem.answer} displayMode={false} /></div>)}</div><div className="complete-actions"><button className="button button-primary" onClick={onAgain}>Try another quiz <Icon name="arrow" size={15} /></button><button className="button button-subtle" onClick={onBack}>Practice a topic</button></div></div>
}

function ScratchPadModal({ context, onClose, onAskTutor }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    dialogRef.current?.querySelector('textarea, button')?.focus()
  }, [])

  function keepFocusInside(event) {
    if (event.key !== 'Tab') return
    const focusable = [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)')]
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return <div className="scratch-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section ref={dialogRef} className="scratch-modal" role="dialog" aria-modal="true" aria-labelledby="scratch-modal-title" onMouseDown={(event) => event.stopPropagation()} onKeyDown={keepFocusInside}><ScratchPad context={context} inModal onClose={onClose} onAskTutor={onAskTutor} /></section></div>
}

function CalculatorModal({ onClose, onAskTutor }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    dialogRef.current?.querySelector('button, input')?.focus()
  }, [])

  function keepFocusInside(event) {
    if (event.key !== 'Tab') return
    const focusable = [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return <div className="calculator-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section ref={dialogRef} className="calculator-modal" role="dialog" aria-modal="true" aria-labelledby="calculator-modal-title" onMouseDown={(event) => event.stopPropagation()} onKeyDown={keepFocusInside}>
    <header className="calculator-modal-header"><div><p className="eyebrow">QUICK UTILITY</p><h2 id="calculator-modal-title">Calculator</h2></div><button className="calculator-modal-close" type="button" onClick={onClose} aria-label="Close calculator">×</button></header>
    <CalculatorPage onAskTutor={onAskTutor} />
  </section></div>
}

function ProfileModal({ profile, onProfile, settings, onSettings, stats, onOpenAdmin, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    dialogRef.current?.querySelector('input')?.focus()
  }, [])

  function keepFocusInside(event) {
    if (event.key !== 'Tab') return
    const focusable = [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return <div className="calculator-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section ref={dialogRef} className="calculator-modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title" onMouseDown={(event) => event.stopPropagation()} onKeyDown={keepFocusInside}>
    <header className="calculator-modal-header"><div><p className="eyebrow">YOUR SPACE</p><h2 id="profile-modal-title">Profile &amp; preferences</h2></div><button className="calculator-modal-close" type="button" onClick={onClose} aria-label="Close profile">×</button></header>
    <div className="profile-modal-grid">
      <section className="profile-card-edit">
        <div className="profile-avatar-preview" style={{ background: profile.avatarColor }}><span>{profileInitial(profile.name)}</span></div>
        <label className="profile-field"><span>Display name</span><input value={profile.name} maxLength={40} onChange={(event) => onProfile({ ...profile, name: event.target.value })} placeholder="What should we call you?" /></label>
        <label className="profile-field"><span>Tagline</span><input value={profile.tagline} maxLength={60} onChange={(event) => onProfile({ ...profile, tagline: event.target.value })} placeholder="Physics learner" /></label>
        <div className="profile-field"><span>Avatar color</span><div className="profile-color-row" role="group" aria-label="Avatar color">{AVATAR_COLORS.map((color) => <button key={color} type="button" className={`profile-color-swatch ${profile.avatarColor === color ? 'selected' : ''}`} style={{ background: color }} onClick={() => onProfile({ ...profile, avatarColor: color })} aria-label={`Avatar color ${color}`} aria-pressed={profile.avatarColor === color} />)}</div></div>
      </section>
      <section className="profile-stats" aria-label="Learning snapshot">
        <div className="profile-stat"><small>PROBLEMS SOLVED</small><strong>{stats.solved}</strong></div>
        <div className="profile-stat"><small>ACCURACY</small><strong>{stats.accuracy}%</strong></div>
        <div className="profile-stat"><small>LEVEL</small><strong>{stats.level}</strong></div>
        <div className="profile-stat"><small>STREAK</small><strong>{stats.streak}d</strong></div>
      </section>
    </div>
    <section className="profile-preferences">
      <p className="eyebrow">PREFERENCES</p>
      <label className="profile-field"><span>Read-aloud speed <strong>{Number(settings.speechRate).toFixed(2)}×</strong></span><input type="range" min="0.5" max="2" step="0.05" value={settings.speechRate} onChange={(event) => onSettings({ ...settings, speechRate: Number(event.target.value) })} /></label>
      <label className="profile-toggle-row"><span>Reduce motion <small>Tones down glow pulses and animated transitions.</small></span><button type="button" role="switch" aria-checked={settings.reduceMotion} className={`profile-toggle ${settings.reduceMotion ? 'on' : ''}`} onClick={() => onSettings({ ...settings, reduceMotion: !settings.reduceMotion })}><span /></button></label>
    </section>
    <div className="profile-modal-footer"><button className="button button-subtle" type="button" onClick={() => onProfile({ ...DEFAULT_PROFILE })}>Reset profile</button><button className="button button-subtle" type="button" onClick={onOpenAdmin}>Data, backups &amp; resets →</button></div>
  </section></div>
}

function ProgressPage({ progress, accuracy, level, onPractice, onNavigate, skills }) {
  const records = progress.records
  const correct = records.filter((record) => record.correct).length
  const topics = [...skills, { name: 'Applied Physics', detail: 'Circuits, semiconductors & electronic design', icon: 'Ω', tone: 'mint' }]
  const bySkill = topics.map((item) => ({ ...item, solved: records.filter((record) => record.skill === item.name).length, progress: getSkillProgress(records, item.name) }))
  return <div className="progress-page"><div className="page-title-row"><div><p className="eyebrow">YOUR STORY SO FAR</p><h1>Look how far <em>you’ve come.</em></h1><p className="page-description">Progress isn’t a straight line. Every little bit belongs here.</p></div><span className="level-chip"><Icon name="bolt" size={15} /> Level {level}</span></div><section className="progress-summary"><StatCard label="Problems explored" value={records.length} note="Every attempt matters" icon="check" accent="purple" /><StatCard label="Found your answer" value={correct} note="Thoughtful work adds up" icon="chart" accent="green" /><StatCard label="Accuracy" value={`${accuracy}%`} note="A reflection, not a grade" icon="spark" accent="orange" /></section><div className="progress-content-grid"><section className="progress-panel"><div className="section-heading"><div><p className="eyebrow">GROWING AT YOUR PACE</p><h2>Your topics</h2></div></div><div className="topic-progress-list">{bySkill.map((item) => <div className="topic-detail-row" key={item.name}><span className={`skill-icon ${item.tone}`}>{item.icon}</span><div className="topic-detail-main"><strong>{item.name}</strong><small>{item.solved} {item.solved === 1 ? 'question' : 'questions'} explored</small><span className="topic-progress-track"><i style={{ width: `${item.progress}%` }} /></span></div><button className="text-link" onClick={() => item.name === 'Applied Physics' ? onNavigate('applied') : onPractice(item.name)}>Keep going <Icon name="arrow" size={14} /></button></div>)}</div></section><section className="progress-panel reflection-panel"><span className="reflection-star">✳</span><p className="eyebrow">A THOUGHT TO KEEP</p><h2>Showing up is the hard part. You’re already doing it.</h2><p>Progress is built from the questions you try, the mistakes you learn from, and the curiosity that brings you back.</p><button className="button button-secondary" onClick={() => onPractice("Ohm's Law")}>Try one more <Icon name="arrow" size={15} /></button></section></div></div>
}

export default App
