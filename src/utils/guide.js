// src/utils/guide.js
//
// Guía en curso de «¿Qué cosas puedo hacer?»: qué guía y en qué paso vas.
// Es un estado pequeño de la app (no se guarda): lo leen la barra de la
// guía (GuideBar) y las pantallas, que abren lo que pide cada paso.

import { useSyncExternalStore } from 'react'
import { guideById } from '../data/guides'

let state = null            // { id, step } o null
const listeners = new Set()
const emit = () => listeners.forEach(l => l())

export const getGuide = () => state
export const subscribeGuide = l => { listeners.add(l); return () => listeners.delete(l) }
export const useGuide = () => useSyncExternalStore(subscribeGuide, getGuide, getGuide)

/** Paso actual con su guía, o null. */
export function currentStep(s = state) {
  const guide = s && guideById(s.id)
  if (!guide) return null
  const step = guide.steps[s.step]
  return step ? { guide, step, index: s.step, total: guide.steps.length } : null
}

export function startGuide(id) {
  state = guideById(id) ? { id, step: 0 } : null
  emit()
  return currentStep()
}

/** Avanza (+1) o retrocede (−1). Pasado el último paso, la guía termina. */
export function moveGuide(delta) {
  if (!state) return null
  const total = guideById(state.id).steps.length
  const step = state.step + delta
  state = step >= total ? null : { ...state, step: Math.max(0, step) }
  emit()
  return currentStep()
}

export function stopGuide() { state = null; emit() }

/**
 * Lleva a la pestaña del paso. `guideOpen` dice qué abrir allí y `guideTs`
 * hace que se abra otra vez aunque ya estuvieras en esa pestaña.
 */
export function goToStep(navigation, cur) {
  if (!cur || !navigation) return
  navigation.navigate(cur.step.tab, { guideOpen: cur.step.open || null, guideTs: Date.now() })
}
