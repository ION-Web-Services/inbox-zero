'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { Sender, Stats } from '@/lib/types'

type SwipeDirection = 'left' | 'right' | null

export default function TriagePage() {
  const router = useRouter()
  const [user, setUser] = useState<{ id: string; email: string } | null>(null)
  const [gmailConnected, setGmailConnected] = useState(false)
  const [senders, setSenders] = useState<Sender[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [swipeDirection, setSwipeDirection] = useState<SwipeDirection>(null)
  const [scanning, setScanning] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      // Check auth status
      const authRes = await fetch('/api/auth/status')
      const authData = await authRes.json()
      
      if (!authData.user) {
        router.push('/login')
        return
      }
      
      setUser(authData.user)
      setGmailConnected(authData.gmailConnected)

      if (authData.gmailConnected) {
        // Fetch pending senders
        const [sendersRes, statsRes] = await Promise.all([
          fetch('/api/senders?decision=pending&limit=50'),
          fetch('/api/stats'),
        ])
        
        const sendersData = await sendersRes.json()
        const statsData = await statsRes.json()
        
        setSenders(sendersData.senders || [])
        setStats(statsData)
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (processing || !currentSender) return
      
      switch (e.key.toLowerCase()) {
        case 'k': handleDecision('keep'); break
        case 'a': handleDecision('archive'); break
        case 'u': handleDecision('unsubscribe'); break
        case 'b': handleDecision('ban_domain'); break
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [processing, currentIndex, senders])

  const handleDecision = async (decision: 'keep' | 'archive' | 'unsubscribe' | 'ban_domain') => {
    const sender = senders[currentIndex]
    if (!sender || processing) return

    setProcessing(true)
    setSwipeDirection(decision === 'keep' ? 'right' : 'left')

    try {
      const response = await fetch(`/api/senders/${sender.id}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      })

      if (!response.ok) throw new Error('Failed to process decision')

      // Move to next sender after animation
      setTimeout(() => {
        setSwipeDirection(null)
        setCurrentIndex(prev => prev + 1)
        setProcessing(false)
        fetchData() // Refresh stats
      }, 300)
    } catch (error) {
      console.error('Decision failed:', error)
      setSwipeDirection(null)
      setProcessing(false)
    }
  }

  const startScan = async () => {
    setScanning(true)
    try {
      await fetch('/api/gmail/scan', { method: 'POST' })
      await fetchData()
    } catch (error) {
      console.error('Scan failed:', error)
    } finally {
      setScanning(false)
    }
  }

  const connectGmail = () => {
    window.location.href = '/api/gmail/connect'
  }

  const currentSender = senders[currentIndex]

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-6xl animate-bounce">📧</div>
      </div>
    )
  }

  // Not logged in (shouldn't happen, redirect should catch it)
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <a href="/login" className="text-blue-400 underline">Login</a>
      </div>
    )
  }

  // Gmail not connected
  if (!gmailConnected) {
    return (
      <main className="min-h-screen p-4 flex flex-col items-center justify-center">
        <div className="max-w-md text-center">
          <h1 className="text-4xl font-bold mb-4">📧 Inbox Zero</h1>
          <p className="text-zinc-400 mb-8">
            Connect your Gmail to start triaging your inbox.
          </p>
          <button
            onClick={connectGmail}
            className="bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-xl font-medium flex items-center gap-3 mx-auto"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Connect Gmail
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen p-4">
      {/* Header */}
      <div className="max-w-lg mx-auto mb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            📧 Inbox Zero
          </h1>
          <div className="flex gap-2">
            <button
              onClick={startScan}
              disabled={scanning}
              className="text-sm px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50"
            >
              {scanning ? '⏳ Scanning...' : '🔄 Scan'}
            </button>
            <a
              href="/stats"
              className="text-sm px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700"
            >
              📊 Stats
            </a>
          </div>
        </div>
        <p className="text-zinc-400 text-sm mt-1">{user.email}</p>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="max-w-lg mx-auto mb-6">
          <div className="grid grid-cols-4 gap-2">
            <div className="bg-zinc-900 rounded-lg p-3 text-center">
              <div className="text-xl font-bold text-yellow-400">{stats.pending}</div>
              <div className="text-xs text-zinc-500">Pending</div>
            </div>
            <div className="bg-zinc-900 rounded-lg p-3 text-center">
              <div className="text-xl font-bold text-green-400">{stats.kept}</div>
              <div className="text-xs text-zinc-500">Keep</div>
            </div>
            <div className="bg-zinc-900 rounded-lg p-3 text-center">
              <div className="text-xl font-bold text-orange-400">{stats.archived}</div>
              <div className="text-xs text-zinc-500">Archived</div>
            </div>
            <div className="bg-zinc-900 rounded-lg p-3 text-center">
              <div className="text-xl font-bold text-red-400">{stats.banned}</div>
              <div className="text-xs text-zinc-500">Banned</div>
            </div>
          </div>
        </div>
      )}

      {/* Triage Card */}
      <div className="max-w-lg mx-auto">
        {currentSender ? (
          <div
            className={`swipe-card bg-zinc-900 rounded-2xl p-6 ${
              swipeDirection === 'left' ? 'swipe-left' :
              swipeDirection === 'right' ? 'swipe-right' : ''
            }`}
          >
            {/* Category Badge */}
            <div className="flex justify-between items-start mb-4">
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                currentSender.category === 'promo' ? 'bg-purple-500/20 text-purple-300' :
                currentSender.category === 'social' ? 'bg-blue-500/20 text-blue-300' :
                currentSender.category === 'updates' ? 'bg-green-500/20 text-green-300' :
                currentSender.category === 'forums' ? 'bg-orange-500/20 text-orange-300' :
                'bg-zinc-700 text-zinc-300'
              }`}>
                {currentSender.category || 'primary'}
              </span>
              <span className="text-zinc-500 text-sm">
                {currentIndex + 1} / {senders.length}
              </span>
            </div>

            {/* Sender Info */}
            <div className="text-center mb-4">
              <div className="text-5xl mb-3">
                {currentSender.category === 'promo' ? '🛒' :
                 currentSender.category === 'social' ? '👥' :
                 currentSender.category === 'updates' ? '🔔' :
                 currentSender.category === 'forums' ? '💬' : '📧'}
              </div>
              <h2 className="text-2xl font-bold mb-1">{currentSender.name}</h2>
              <p className="text-zinc-400 text-sm mb-2 truncate">{currentSender.email}</p>
              <div className="text-3xl font-bold text-zinc-300">
                {currentSender.email_count}
                <span className="text-base text-zinc-500 ml-1">emails</span>
              </div>
            </div>

            {/* Sample Subjects */}
            {currentSender.sample_subjects?.length > 0 && (
              <div className="bg-zinc-800/50 rounded-lg p-3 mb-6">
                <div className="text-xs text-zinc-500 mb-2">Recent subjects:</div>
                <ul className="text-sm text-zinc-400 space-y-1">
                  {currentSender.sample_subjects.slice(0, 3).map((subject, i) => (
                    <li key={i} className="truncate">• {subject}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-between items-end">
              {/* Ban Domain - Left side */}
              <button
                onClick={() => handleDecision('ban_domain')}
                disabled={processing}
                className="bg-zinc-800 hover:bg-red-900/50 text-zinc-400 hover:text-red-400 px-3 py-2 rounded-xl text-sm transition disabled:opacity-50"
                title={`Ban @${currentSender.email.split('@')[1]}`}
              >
                <span className="text-lg">☠️</span>
                <div className="text-xs mt-1">Ban</div>
              </button>

              {/* Main actions - Right side */}
              <div className="flex gap-2">
                <button
                  onClick={() => handleDecision('unsubscribe')}
                  disabled={processing}
                  className="bg-red-500/20 hover:bg-red-500/30 text-red-400 px-4 py-3 rounded-xl font-medium transition disabled:opacity-50"
                >
                  <span className="text-xl">🚫</span>
                  <div className="text-xs mt-1">Unsub</div>
                </button>
                <button
                  onClick={() => handleDecision('archive')}
                  disabled={processing}
                  className="bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 px-4 py-3 rounded-xl font-medium transition disabled:opacity-50"
                >
                  <span className="text-xl">📦</span>
                  <div className="text-xs mt-1">Archive</div>
                </button>
                <button
                  onClick={() => handleDecision('keep')}
                  disabled={processing}
                  className="bg-green-500/20 hover:bg-green-500/30 text-green-400 px-4 py-3 rounded-xl font-medium transition disabled:opacity-50"
                >
                  <span className="text-xl">✅</span>
                  <div className="text-xs mt-1">Keep</div>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-zinc-900 rounded-2xl p-8 text-center">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold mb-2">All caught up!</h2>
            <p className="text-zinc-400 mb-4">No more senders to review.</p>
            <button
              onClick={startScan}
              disabled={scanning}
              className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg disabled:opacity-50"
            >
              {scanning ? 'Scanning...' : 'Scan for new senders'}
            </button>
          </div>
        )}
      </div>

      {/* Keyboard Hints */}
      <div className="max-w-lg mx-auto mt-6 text-center text-xs text-zinc-600">
        Keyboard: <kbd className="px-1 py-0.5 bg-zinc-800 rounded">K</kbd> Keep
        {' '}<kbd className="px-1 py-0.5 bg-zinc-800 rounded">A</kbd> Archive
        {' '}<kbd className="px-1 py-0.5 bg-zinc-800 rounded">U</kbd> Unsub
        {' '}<kbd className="px-1 py-0.5 bg-zinc-800 rounded">B</kbd> Ban
      </div>
    </main>
  )
}
