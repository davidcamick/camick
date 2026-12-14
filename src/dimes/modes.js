// Keep the same states in the real-time walkthrough and the 360° tour.
// The show can run without guests, or the house lights can be on with a crowd.
export const defaultHaze = 8
export const defaultBloom = 6
export const normalDensity = 30
const modes = { closed: 0, normal: normalDensity, slammed: 100 }

export function visibleDensity(state) {
  if (!state.crowd || state.closed) return 0
  return state.density ?? (state.slammed ? 100 : normalDensity)
}

export function modeOf(state) {
  if (state.closed) return 'closed'
  if (!state.crowd) return 'empty'
  const value = visibleDensity(state)
  return value === 100 ? 'slammed' : value === normalDensity ? 'normal' : 'custom'
}

export function setDensity(state, value) {
  if (!Number.isFinite(value)) return
  const density = Math.min(100, Math.max(0, Math.round(value)))
  // Preserve manually selected house lights when comparing two crowd sizes.
  if (!density) state.lights = false
  else if (state.closed) state.lights = true
  state.closed = !density
  state.crowd = !state.closed
  // Toggling guests on from Closed reopens with a normal crowd.
  state.density = density || normalDensity
  state.slammed = density === 100
}

export function setMode(state, mode) {
  if (Object.hasOwn(modes,mode)) setDensity(state, modes[mode])
}

export function nextMode(state) {
  const density = visibleDensity(state)
  return density < normalDensity ? 'normal' : density < 100 ? 'slammed' : 'closed'
}

export function toggleProduction(state, key) {
  state[key] = !state[key]
  state.closed = !state.crowd && !state.lights
}

export function panoramaSet(state, index) {
  // The service wing and other private rooms are isolated from the show.
  if (index >= 15 && index <= 20) return 'full'
  if (!state.crowd) return state.lights ? 'empty' : 'closed'
  if (state.slammed) return state.lights ? 'slammed' : 'slammed-house'
  return state.lights ? 'full' : 'house'
}

export function modeControls(state, onChange) {
  const buttons = document.querySelectorAll('#modes [data-mode]')
  const summary = document.getElementById('modeSummary')
  const scene = document.getElementById('scene')
  const slider = document.getElementById('density')
  const reading = document.getElementById('densityValue')
  slider.oninput = () => {
    setDensity(state, slider.valueAsNumber)
    onChange(modeOf(state))
  }
  function switchTo(mode) {
    setMode(state, mode)
    onChange(mode)
  }
  for (const button of buttons) button.onclick = () => switchTo(button.dataset.mode)
  function update() {
    const mode = modeOf(state)
    for (const button of buttons)
      button.setAttribute('aria-pressed', String(mode === button.dataset.mode))
    slider.value = visibleDensity(state)
    slider.setAttribute('aria-valuetext', slider.value + '%')
    reading.textContent = slider.value + '%'
    scene.dataset.mode = mode
    const guests = { closed:'Empty venue', empty:'DJ only', normal:'Regular crowd', slammed:'Packed throughout', custom:'Custom crowd' }
    summary.textContent = guests[mode] + (state.lights ? ' · Show lights' : ' · House lights on')
    for (const el of document.querySelectorAll('[data-action="co2"],[data-action="confetti"],#auto')) {
      el.disabled = state.closed
    }
    if (!scene.classList.contains('tour')) {
      document.getElementById('status').textContent = state.closed ? 'CLOSED' : mode==='slammed' ? 'SLAMMED' : 'LIVE'
    }
  }
  return { update, cycle: () => switchTo(nextMode(state)) }
}
