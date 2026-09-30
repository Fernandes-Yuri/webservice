'use client'

import { useEffect, useState } from 'react'

export interface ChallengeAnswer { id: string; answer: number }
interface Puzzle { id: string; y: number; image: string; piece: string }

export default function NativeChallenge({ purpose, resetKey, onAnswer }: {
  purpose: 'login' | 'register' | 'reset'; resetKey: number; onAnswer: (answer: ChallengeAnswer | null) => void
}) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [position, setPosition] = useState(0)
  const [error, setError] = useState('')
  const [generation, setGeneration] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    onAnswer(null)
    fetch('/api/auth/challenge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ purpose }), signal: controller.signal })
      .then(async (res) => { const data = await res.json(); if (!res.ok) throw new Error(data.message); return data })
      .then((data: Puzzle) => {
        setPuzzle(data); setPosition(0); setError('')
        timer = setTimeout(() => { onAnswer(null); setPuzzle(null); setError('Desafio expirado. Gere outro.'); }, 120000)
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Falha ao carregar desafio.') })
    return () => { controller.abort(); clearTimeout(timer) }
  }, [purpose, resetKey, generation, onAnswer])
  return <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
    <p className="text-xs font-semibold text-slate-700">Verificação de segurança</p>
    <div id={`challenge-help-${purpose}`} className="text-xs text-slate-600 space-y-1">
      <p><strong>Critério de acerto:</strong> encaixe a peça exatamente sobre o espaço escuro da imagem — o contorno branco da peça deve coincidir com o buraco.</p>
      <p>Arraste a peça com o slider ou use as setas ← → do teclado. A cada erro você pode gerar um novo desafio. Prazo: 2 minutos.</p>
    </div>
    {puzzle && <>
      <svg viewBox="0 0 320 160" className="w-full rounded-lg" role="img" aria-label="Encaixe a peça no espaço escuro da imagem">
        <image href={puzzle.image} width="320" height="160" />
        <image href={puzzle.piece} x={position} y={puzzle.y} width="40" height="40" />
        <rect x={position} y={puzzle.y} width="40" height="40" fill="none" stroke="white" strokeWidth="2" />
      </svg>
      <input aria-label="Posição da peça" aria-describedby={`challenge-help-${purpose}`} type="range" min="0" max="260" step="1" value={position}
        onChange={(e) => { const answer = Number(e.target.value); setPosition(answer); onAnswer({ id: puzzle.id, answer }) }} className="w-full accent-emerald-600" />
    </>}
    {!puzzle && !error && <p className="text-xs">Carregando desafio...</p>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    <button type="button" onClick={() => { setPuzzle(null); setError(''); onAnswer(null); setGeneration(v => v + 1) }} className="text-xs text-emerald-800 underline">Gerar outro desafio</button>
  </div>
}
