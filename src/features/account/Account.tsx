import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Leaf, LockKeyhole } from 'lucide-react'
import { supabase, configured, transport } from '../../core/sync/supabase'
import { AccountRepository } from '../../core/sync/repository'
interface AccountValue {
  repo: AccountRepository | null
  email: string
  online: boolean
  verified: boolean
  login: () => void
  logout: () => Promise<void>
}
const Context = createContext<AccountValue | null>(null)
const VERIFIED = 'dayflow.verified-account.v1'
function cached() {
  try {
    return JSON.parse(localStorage.getItem(VERIFIED) ?? 'null') as {
      id: string
      email: string
    } | null
  } catch {
    return null
  }
}
// Context and its provider intentionally share one boundary.
// eslint-disable-next-line react/only-export-components
export function useAccount() {
  return useContext(Context)
}
export function AccountBoundary({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [verified, setVerified] = useState(false)
  const [mode, setMode] = useState<'local' | 'login' | 'account'>(configured ? 'login' : 'local')
  const [identity, setIdentity] = useState<{ id: string; email: string } | null>(null)
  const ownerId = identity?.id
  const [repo, setRepo] = useState<AccountRepository | null>(null)
  const [error, setError] = useState('')
  const [recovery, setRecovery] = useState(false)
  useEffect(() => {
    const change = () => setOnline(navigator.onLine)
    addEventListener('online', change)
    addEventListener('offline', change)
    if (!supabase)
      return () => {
        removeEventListener('online', change)
        removeEventListener('offline', change)
      }
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session)
    })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      setVerified(false)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
      removeEventListener('online', change)
      removeEventListener('offline', change)
    }
  }, [])
  useEffect(() => {
    let active = true
    if (session && online) {
      void supabase!.auth.getUser().then(({ data, error }) => {
        if (!active) return
        if (error || !data.user) {
          setVerified(false)
          return
        }
        const account = { id: data.user.id, email: data.user.email ?? '' }
        localStorage.setItem(VERIFIED, JSON.stringify(account))
        setIdentity(account)
        setVerified(true)
        setMode('account')
      })
    } else if (!online) {
      const account = cached()
      if (account) {
        // Synchronize the verified local identity with the offline browser state.
        // eslint-disable-next-line react/set-state-in-effect
        setIdentity(account)
        setMode('account')
      }
      setVerified(false)
    }
    return () => {
      active = false
    }
  }, [session, online])
  useEffect(() => {
    if (mode !== 'account' || !ownerId) return
    let alive = true
    let release: () => void = () => {}
    // IndexedDB/Web Locks are external resources tied to this account.
    // eslint-disable-next-line react/set-state-in-effect
    setRepo(null)
    setError('')
    if (!navigator.locks) {
      setError(
        'El acceso a la cuenta requiere HTTPS y un navegador compatible con bloqueo de pestañas.',
      )
      return
    }
    void navigator.locks.request(
      `dayflow-editor:${ownerId}`,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          if (alive)
            setError('Esta cuenta ya está abierta en otra pestaña. Ciérrala y vuelve a entrar.')
          return
        }
        const held = new Promise<void>((resolve) => {
          release = resolve
          if (!alive) resolve()
        })
        try {
          const instance = await new AccountRepository(ownerId, transport(ownerId)).open()
          if (alive) setRepo(instance)
        } catch {
          if (alive) setError('No se pudo abrir la copia local. No se ha sustituido ningún dato.')
        }
        await held
      },
    )
    return () => {
      alive = false
      release()
    }
  }, [mode, ownerId])
  useEffect(() => {
    if (!repo || !online || !verified) return
    const sync = () => {
      void repo.sync()
    }
    sync()
    const timer = setInterval(sync, 30000)
    addEventListener('focus', sync)
    return () => {
      clearInterval(timer)
      removeEventListener('focus', sync)
    }
  }, [repo, online, verified])
  async function logout() {
    localStorage.removeItem(VERIFIED)
    setSession(null)
    setRepo(null)
    setIdentity(null)
    setVerified(false)
    setMode('login')
    try {
      if (supabase) await supabase.auth.signOut({ scope: 'local' })
    } finally {
      localStorage.removeItem('dayflow.auth.v1')
      setSession(null)
    }
  }
  if (recovery) return <Access recovery close={() => setRecovery(false)} />
  if (mode === 'login') return <Access close={() => setMode('local')} />
  if (mode === 'account' && !repo)
    return (
      <div className="account-screen">
        <div className="account-card">
          <h1>{error ? 'No se ha abierto la cuenta' : 'Preparando tu espacio…'}</h1>
          <p role="status">{error}</p>
          {error && (
            <button className="button secondary" onClick={() => setMode('login')}>
              Volver al acceso
            </button>
          )}
        </div>
      </div>
    )
  return (
    <Context.Provider
      value={{
        repo: mode === 'account' ? repo : null,
        email: identity?.email ?? '',
        online,
        verified,
        login: () => setMode('login'),
        logout,
      }}
    >
      <div key={mode === 'account' ? identity?.id : 'local'}>{children}</div>
    </Context.Provider>
  )
}
function Access({ close, recovery = false }: { close: () => void; recovery?: boolean }) {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  async function run(action: 'login' | 'recover' | 'update') {
    if (!supabase) {
      setMessage('Supabase aún no está configurado. Puedes continuar con tus datos locales.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const result =
        action === 'login'
          ? await supabase.auth.signInWithPassword({ email, password })
          : action === 'recover'
            ? await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: location.origin + location.pathname,
              })
            : await supabase.auth.updateUser({ password })
      if (result.error) {
        setMessage(
          'No se ha podido completar el acceso. Revisa los datos, la conexión o el enlace de recuperación.',
        )
        return
      }
      if (action === 'recover')
        setMessage(
          'Si la cuenta puede recibir el correo, encontrarás un enlace para recuperar el acceso.',
        )
      if (action === 'update') close()
    } catch {
      setMessage('No hay conexión con el servicio. Tus datos locales se conservan.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="account-screen">
      <section className="account-card">
        <span className="brand">
          <span className="brand-mark">
            <Leaf size={22} />
          </span>
          dayflow.
        </span>
        <h1>{recovery ? 'Recupera tu acceso.' : 'Tu espacio, contigo.'}</h1>
        <p>Accede a tu cuenta personal para recuperar y sincronizar tus datos.</p>
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault()
            void run(recovery ? 'update' : 'login')
          }}
        >
          {!recovery && (
            <label>
              Correo electrónico
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          <label>
            {recovery ? 'Nueva contraseña' : 'Contraseña'}
            <input
              type="password"
              autoComplete={recovery ? 'new-password' : 'current-password'}
              minLength={recovery ? 12 : undefined}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="button primary" disabled={busy || !configured}>
            {busy ? 'Conectando…' : recovery ? 'Guardar contraseña' : 'Iniciar sesión'}
          </button>
        </form>
        {!recovery && (
          <button
            className="text-button"
            disabled={busy || !email || !configured}
            onClick={() => void run('recover')}
          >
            Recuperar acceso
          </button>
        )}
        <p role="status">
          {message ||
            (!configured ? 'Sin configuración remota. Tu versión local sigue disponible.' : '')}
        </p>
        <button className="button secondary" onClick={close}>
          {recovery ? 'Volver' : 'Continuar solo en este dispositivo'}
        </button>
        <p className="caption">
          <LockKeyhole size={14} /> Sin registro público. El almacenamiento local no está cifrado.
        </p>
      </section>
    </main>
  )
}
