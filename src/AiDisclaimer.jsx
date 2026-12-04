export default function AiDisclaimer() {
  return (
    <footer className="ai-disclaimer" aria-label="AI output disclaimer">
      <p className="eyebrow">AI OUTPUT — VERIFY BEFORE YOU RELY</p>
      <p>
        Everything a local model produces here — explanations, worked steps, and final answers — depends on the model
        you run and the hardware it runs on, and it can be wrong. Check conclusions and steps against your textbook,
        the deterministic Solver Lab, or another reliable source before you trust them. Ohm I Watt! is for
        educational purposes only.
      </p>
      <p>
        Want the answers to get better? Consider{' '}
        <a href="https://github.com/sponsors/VioletKnightLLC" target="_blank" rel="noreferrer">sponsoring Violet Knight on GitHub</a>,
        or reach out to contribute in other meaningful ways — better problem sets, prompt improvements, or fine-tuned
        small models that run well inside this app all move accuracy forward.{' '}
        <a href="https://github.com/VioletKnightLLC/ElectraLab" target="_blank" rel="noreferrer">Find the project on GitHub</a>.
      </p>
    </footer>
  )
}
