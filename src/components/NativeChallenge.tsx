'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export interface ChallengeAnswer { id: string; answer: number }
interface Puzzle { id: string; y: number; image: string; piece: string }
interface CheckResponse { success: boolean; precision?: number; message?: string }

const PRECISION_MINIMA = 98.2

export default function NativeChallenge({ purpose, resetKey, onAnswer }: {
  purpose: 'login' | 'register' | 'reset'; resetKey: number; onAnswer: (answer: ChallengeAnswer | null) => void
}) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [position, setPosition] = useState(0)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [solved, setSolved] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [generation, setGeneration] = useState(0)
  const positionRef = useRef(0)
  const puzzleRef = useRef<Puzzle | null>(null)
  const solvedRef = useRef(false)
  const attemptingRef = useRef(false)

  const regenerar = useCallback(() => {
    onAnswer(null)
    setGeneration(v => v + 1)
  }, [onAnswer])

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    onAnswer(null)
    // Reseta so refs no corpo do efeito (regra do lint); o estado visual
    // e atualizado quando a nova resposta chega.
    solvedRef.current = false
    puzzleRef.current = null
    positionRef.current = 0
    fetch('/api/auth/challenge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ purpose }), signal: controller.signal })
      .then(async (res) => { const data = await res.json(); if (!res.ok) throw new Error(data.message); return data })
      .then((data: Puzzle) => {
        setPuzzle(data)
        puzzleRef.current = data
        setPosition(0)
        positionRef.current = 0
        setSolved(false)
        setError('')
        timer = setTimeout(() => {
          // Expirou: se ainda nao resolveu, gera outro automaticamente.
          if (!solvedRef.current) regenerar()
        }, 120000)
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Falha ao carregar desafio.') })
    return () => { controller.abort(); clearTimeout(timer) }
  }, [purpose, resetKey, generation, onAnswer, regenerar])

  // Avalia a posicao no instante do soltar. Abaixo da precisao minima o
  // gateway consome o desafio e aqui ja disparamos outro automaticamente.
  const attemptar = useCallback(async () => {
    const atual = puzzleRef.current
    if (!atual || solvedRef.current || attemptingRef.current) return
    attemptingRef.current = true
    try {
      const res = await fetch('/api/auth/challenge/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: atual.id, answer: positionRef.current, purpose })
      })
      const data: CheckResponse = await res.json().catch(() => ({}))
      if (res.ok && data.success && typeof data.precision === 'number') {
        solvedRef.current = true
        setSolved(true)
        onAnswer({ id: atual.id, answer: positionRef.current })
        setStatus(`Verificação concluída — precisão ${data.precision}%.`)
        setError('')
      } else if ((res.ok && data.success === false) || res.status === 400 || res.status === 403) {
        // Desafio consumido (fora do alvo, expirado ou vinculo invalido):
        // gera outro automaticamente — o operador nunca fica na mao.
        setStatus(`Fora do alvo (precisão abaixo de ${PRECISION_MINIMA}%). Novo desafio gerado automaticamente.`)
        regenerar()
      } else {
        setError(data.message || 'Não foi possível verificar o desafio. Gere outro desafio e tente de novo.')
      }
    } catch {
      setError('Falha de conexão ao verificar o desafio. Gere outro desafio e tente de novo.')
    } finally {
      attemptingRef.current = false
    }
  }, [purpose, onAnswer, regenerar])

  // Soltar o mouse (em qualquer lugar) encerra o arrasto e valida a posicao.
  useEffect(() => {
    if (!dragging) return
    const fim = () => { setDragging(false); void attemptar() }
    window.addEventListener('pointerup', fim)
    window.addEventListener('pointercancel', fim)
    return () => { window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim) }
  }, [dragging, attemptar])

  return <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
    <p className="text-xs font-semibold text-slate-700">Verificação de segurança</p>
    <div id={`challenge-help-${purpose}`} className="text-xs text-slate-600 space-y-1">
      <p><strong>Critério de acerto:</strong> arraste a peça de uma vez só e solte exatamente sobre o espaço escuro — precisão mínima de {PRECISION_MINIMA}% em relação ao alvo (erro de até 4px).</p>
      <p>Controles: arraste com o slider ou use as setas ← → e pressione Enter. Se soltar fora do alvo, o desafio é invalidado e outro é gerado automaticamente. Prazo: 2 minutos.</p>
    </div>
    {puzzle && <>
      <svg viewBox="0 0 320 160" className="w-full rounded-lg" role="img" aria-label="Encaixe a peça no espaço escuro da imagem">
        <image href={puzzle.image} width="320" height="160" />
        <image href={puzzle.piece} x={position} y={puzzle.y} width="40" height="40" />
        <rect x={position} y={puzzle.y} width="40" height="40" fill="none" stroke="white" strokeWidth="2" />
      </svg>
      <input aria-label="Posição da peça" aria-describedby={`challenge-help-${purpose}`} type="range" min="0" max="260" step="1" value={position}
        disabled={solved}
        onPointerDown={() => { if (puzzle && !solved) setDragging(true) }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); void attemptar() } }}
        onChange={(e) => { const value = Number(e.target.value); setPosition(value); positionRef.current = value }} className="w-full accent-emerald-600" />
    </>}
    {!puzzle && !error && <p className="text-xs">Carregando desafio...</p>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    {status && <p role="status" className={`text-xs ${solved ? 'font-semibold text-emerald-700' : 'text-slate-600'}`}>{status}</p>}
    {!solved && <button type="button" onClick={() => { setStatus(''); regenerar() }} className="text-xs text-emerald-800 underline">Gerar outro desafio</button>}
  </div>
}
