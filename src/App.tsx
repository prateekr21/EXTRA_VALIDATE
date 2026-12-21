import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

type View = 'home' | 'browse' | 'history' | 'parts' | 'dashboard'

type Listing = {
  id: number
  name: string
  variant: string
  year: number
  price: number
  mileage: string
  location: string
  image: string
  status: string
  fuel: string
  transmission: string
}

type User = {
  id: number
  name: string
  email: string
}

type VehicleInput = Omit<Listing, 'id' | 'status' | 'image'> & { image?: string }

const rupees = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    search: <><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    wrench: <><path d="M14.7 6.3a4 4 0 0 0-5-5l2.3 2.3-3.4 3.4L6.3 4.7a4 4 0 0 0 5 5l7.4 7.4a2.1 2.1 0 0 1-3 3l-7.4-7.4" /></>,
    parts: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2H10V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" /></>,
    arrow: <><path d="M5 12h14" /><path d="m14 7 5 5-5 5" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function App() {
  const [view, setView] = useState<View>('home')
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [selected, setSelected] = useState<Listing | null>(null)
  const [addVehicleOpen, setAddVehicleOpen] = useState(false)
  const [make, setMake] = useState('')
  const [location, setLocation] = useState('')
  const [favorite, setFavorite] = useState<number[]>([])
  const [listings, setListings] = useState<Listing[]>([])
  const [loadingListings, setLoadingListings] = useState(true)
  const [listingsError, setListingsError] = useState('')
  const [vehicles, setVehicles] = useState<Listing[]>([])
  const [loadingVehicles, setLoadingVehicles] = useState(false)
  const [vehiclesError, setVehiclesError] = useState('')
  const [appError, setAppError] = useState('')

  useEffect(() => {
    let active = true
    void fetch('/api/auth/me', { credentials: 'include' }).then(async (response) => {
      if (response.ok) {
        const account = await response.json() as User
        if (active) {
          setLoadingVehicles(true)
          setUser(account)
        }
      }
    }).catch(() => {
      if (active) setUser(null)
    }).finally(() => {
      if (active) setAuthLoading(false)
    })
    return () => { active = false }
  }, [])

  const fetchListings = useCallback(async () => {
    const response = await fetch('/api/listings')
    if (!response.ok) {
      throw new Error(`Listings API returned ${response.status}`)
    }
    return await response.json() as Listing[]
  }, [])

  const loadListings = useCallback(async () => {
    try {
      setListings(await fetchListings())
    } catch (error) {
      setListingsError(error instanceof Error ? error.message : 'Unable to load listings')
    } finally {
      setLoadingListings(false)
    }
  }, [fetchListings])

  useEffect(() => {
    let active = true
    void fetchListings().then(
      (data) => { if (active) setListings(data) },
      (error: unknown) => { if (active) setListingsError(error instanceof Error ? error.message : 'Unable to load listings') },
    ).finally(() => { if (active) setLoadingListings(false) })
    return () => { active = false }
  }, [fetchListings])

  const visibleListings = useMemo(() => {
    if (!make && !location) return listings
    return listings.filter((car) =>
      (!make || car.name.toLowerCase().includes(make.toLowerCase())) &&
      (!location || car.location.toLowerCase().includes(location.toLowerCase()))
    )
  }, [listings, make, location])

  const retryListings = () => {
    setLoadingListings(true)
    setListingsError('')
    void loadListings()
  }

  useEffect(() => {
    if (!user) return
    let active = true
    void fetch('/api/vehicles', { credentials: 'include' }).then(async (response) => {
      if (!response.ok) throw new Error(`Vehicles API returned ${response.status}`)
      const data = await response.json() as Listing[]
      if (active) setVehicles(data)
    }).catch((error: unknown) => {
      if (active) setVehiclesError(error instanceof Error ? error.message : 'Unable to load vehicles')
    }).finally(() => {
      if (active) setLoadingVehicles(false)
    })
    return () => { active = false }
  }, [user])

  const navigate = (next: View) => {
    setView(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openAuth = (mode: 'signin' | 'signup') => {
    setAuthMode(mode)
    setAuthOpen(true)
  }

  const toggleFavorite = (id: number) => {
    setFavorite((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  const createVehicle = async (vehicle: VehicleInput) => {
    const response = await fetch('/api/vehicles', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(vehicle),
    })
    if (!response.ok) {
      const result = await response.json() as { detail?: string }
      throw new Error(result.detail ?? `Vehicles API returned ${response.status}`)
    }
    const savedVehicle = await response.json() as Listing
    setVehicles((current) => [...current, savedVehicle])
    setAddVehicleOpen(false)
  }

  const onAuthenticated = (account: User) => {
    setVehicles([])
    setLoadingVehicles(true)
    setVehiclesError('')
    setAppError('')
    setUser(account)
  }

  const openAddVehicle = () => {
    if (user) setAddVehicleOpen(true)
    else openAuth('signin')
  }

  const signOut = async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    if (!response.ok) throw new Error(`Sign out failed (${response.status})`)
    setVehicles([])
    setLoadingVehicles(false)
    setVehiclesError('')
    setAppError('')
    setUser(null)
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('home')} aria-label="Extra Validate home">
          <span className="brand-mark"><Icon name="shield" size={21} /></span>
          <span>EXTRA <b>VALIDATE</b></span>
        </button>
        <nav className="nav" aria-label="Primary navigation">
          <button className={view === 'home' ? 'active' : ''} onClick={() => navigate('home')}>Home</button>
          <button className={view === 'browse' ? 'active' : ''} onClick={() => navigate('browse')}>Browse Cars</button>
          <button className={view === 'history' ? 'active' : ''} onClick={() => navigate('history')}>Insurance &amp; History</button>
          <button className={view === 'parts' ? 'active' : ''} onClick={() => navigate('parts')}>Parts &amp; Services</button>
          <button onClick={() => navigate('dashboard')}>List Your Car</button>
        </nav>
        <button className="account-button" onClick={() => user ? void signOut().catch((error: unknown) => setAppError(error instanceof Error ? error.message : 'Could not sign out. Please try again.')) : openAuth('signin')}><Icon name="user" size={18} /> {user ? 'Sign out' : 'Sign in'}</button>
      </header>

      {appError && <div className="app-error" role="alert">{appError}</div>}
      {view === 'home' && (
        <main>
          <section className="hero">
            <div className="hero-overlay" />
            <div className="hero-content">
              <span className="eyebrow">BUY WITH CONFIDENCE</span>
              <h1>Know more.<br />Choose better.</h1>
              <p>Find a used car with important records, insurance details, and service history in one clear place.</p>
              <div className="hero-actions">
                <button className="primary" onClick={() => navigate('browse')}>Browse cars <Icon name="arrow" /></button>
                <button className="secondary-light" onClick={() => navigate('dashboard')}>List your car</button>
              </div>
            </div>
          </section>

          <section className="search-wrap" aria-label="Vehicle search">
            <div className="search-panel">
              <label><span>Make</span><select value={make} onChange={(e) => setMake(e.target.value)}><option value="">All makes</option><option>Toyota</option><option>BMW</option><option>Hyundai</option></select></label>
              <label><span>Model</span><select><option>All models</option><option>Fortuner</option><option>5 Series</option><option>Creta</option></select></label>
              <label><span>Year</span><select><option>Any year</option><option>2023</option><option>2022</option><option>2021</option></select></label>
              <label><span>Price</span><select><option>Any budget</option><option>Under ₹20 lakh</option><option>₹20–40 lakh</option><option>Above ₹40 lakh</option></select></label>
              <label><span>Location</span><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City or PIN" /></label>
              <button className="search-button" onClick={() => navigate('browse')}><Icon name="search" /> Search</button>
            </div>
          </section>

          <section className="section featured">
            <div className="section-heading">
              <div><span className="kicker">CURATED DEMO LISTINGS</span><h2>Cars worth a closer look</h2></div>
              <button className="text-button" onClick={() => navigate('browse')}>View all cars <Icon name="arrow" /></button>
            </div>
            <div className="listing-grid"><ListingResults listings={visibleListings} loading={loadingListings} error={listingsError} onRetry={retryListings} onOpen={setSelected} favorite={favorite} onFavorite={toggleFavorite} /></div>
          </section>

          <section className="trust-section">
            <div className="trust-copy">
              <span className="kicker">MORE THAN A LISTING</span>
              <h2>One place to understand the vehicle</h2>
              <p>Extra Validate brings key ownership information together, while clearly separating supplied documents from independently checked records.</p>
              <button className="text-button" onClick={() => navigate('history')}>Explore vehicle records <Icon name="arrow" /></button>
            </div>
            <div className="trust-grid">
              <div><span className="feature-icon"><Icon name="shield" /></span><h3>Insurance</h3><p>Policy dates and provider details in one view.</p></div>
              <div><span className="feature-icon"><Icon name="wrench" /></span><h3>Service history</h3><p>Mileage, work done and service provider records.</p></div>
              <div><span className="feature-icon"><Icon name="parts" /></span><h3>Genuine parts</h3><p>Source-backed parts and trusted service options.</p></div>
            </div>
          </section>
        </main>
      )}

      {view === 'browse' && (
        <main className="page">
          <div className="page-heading"><div><span className="kicker">EXPLORE DEMO INVENTORY</span><h1>Used cars</h1></div><button className="filter-button">Filters <span>3</span></button></div>
          <div className="browse-layout">
            <aside className="filters">
              <h3>Filters</h3>
              <label>Make<select value={make} onChange={(e) => setMake(e.target.value)}><option value="">All makes</option><option>Toyota</option><option>BMW</option><option>Hyundai</option></select></label>
              <label>Year range<div className="range-row"><select><option>2018</option></select><select><option>2024</option></select></div></label>
              <label>Price range<div className="range-row"><input placeholder="Min" /><input placeholder="Max" /></div></label>
              <label>Transmission<select><option>Any</option><option>Automatic</option><option>Manual</option></select></label>
              <button className="primary full" onClick={() => setMake(make)}>Apply filters</button>
            </aside>
            <section className="results">
              <div className="results-toolbar"><span>{visibleListings.length} demo listings</span><select><option>Newest first</option><option>Price: low to high</option><option>Price: high to low</option></select></div>
              <div className="listing-grid browse-grid"><ListingResults listings={visibleListings} loading={loadingListings} error={listingsError} onRetry={retryListings} onOpen={setSelected} favorite={favorite} onFavorite={toggleFavorite} /></div>
            </section>
          </div>
        </main>
      )}

      {view === 'history' && <HistoryView user={user} vehicles={vehicles} loading={loadingVehicles} error={vehiclesError} onAddVehicle={openAddVehicle} />}
      {view === 'parts' && <PartsView />}
      {view === 'dashboard' && <DashboardView user={user} vehicles={vehicles} loading={loadingVehicles || authLoading} error={vehiclesError} favoriteCount={favorite.length} openAuth={openAuth} onAddVehicle={openAddVehicle} />}

      <footer className="footer">
        <button className="brand footer-brand" onClick={() => navigate('home')}><span className="brand-mark"><Icon name="shield" size={21} /></span><span>EXTRA <b>VALIDATE</b></span></button>
        <p>Make a more informed used-car decision.</p>
        <div className="footer-links"><button onClick={() => navigate('browse')}>Browse</button><button onClick={() => navigate('history')}>Vehicle records</button><button onClick={() => navigate('parts')}>Services</button></div>
        <span className="demo-label">Demo prototype · Sample data only</span>
      </footer>

      {selected && <ListingModal car={selected} onClose={() => setSelected(null)} onContact={() => openAuth('signin')} />}
      {authOpen && <AuthModal mode={authMode} onMode={setAuthMode} onAuthenticated={onAuthenticated} onClose={() => setAuthOpen(false)} />}
      {addVehicleOpen && <VehicleModal onClose={() => setAddVehicleOpen(false)} onCreate={createVehicle} />}
    </div>
  )
}

function ListingCard({ car, favorite, onFavorite, onOpen }: { car: Listing; favorite: boolean; onFavorite: () => void; onOpen: () => void }) {
  return (
    <article className="listing-card">
      <div className="listing-image"><img src={car.image} alt={`${car.year} ${car.name}`} /><button className={favorite ? 'heart active' : 'heart'} onClick={onFavorite} aria-label="Save listing"><Icon name="heart" size={19} /></button><span className={`status ${car.status === 'Records available' ? 'green' : car.status === 'Owner provided' ? 'amber' : 'grey'}`}>{car.status}</span></div>
      <div className="listing-body"><div className="listing-title"><div><span>{car.year}</span><h3>{car.name}</h3></div><strong>{rupees(car.price)}</strong></div><p className="variant">{car.variant}</p><div className="spec-row"><span>{car.mileage}</span><i /><span>{car.fuel}</span><i /><span>{car.transmission}</span></div><div className="listing-footer"><span><Icon name="pin" size={15} /> {car.location}</span><button onClick={onOpen}>View details <Icon name="arrow" size={16} /></button></div></div>
    </article>
  )
}

function ListingResults({
  listings,
  loading,
  error,
  onRetry,
  onOpen,
  favorite,
  onFavorite,
}: {
  listings: Listing[]
  loading: boolean
  error: string
  onRetry: () => void
  onOpen: (listing: Listing) => void
  favorite: number[]
  onFavorite: (id: number) => void
}) {
  if (loading) return <div className="listing-state" role="status">Loading cars from the database…</div>
  if (error) {
    return (
      <div className="listing-state error-state" role="alert">
        <b>Could not load car listings</b>
        <p>{error}. Check that the backend API is running, then try again.</p>
        <button className="secondary" onClick={onRetry}>Retry</button>
      </div>
    )
  }
  if (listings.length === 0) return <div className="listing-state">No listings match your search. Try another make or location.</div>
  return <>{listings.map((car) => <ListingCard key={car.id} car={car} favorite={favorite.includes(car.id)} onFavorite={() => onFavorite(car.id)} onOpen={() => onOpen(car)} />)}</>
}

function ListingModal({ car, onClose, onContact }: { car: Listing; onClose: () => void; onContact: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="listing-modal" role="dialog" aria-modal="true" aria-label={`${car.name} details`} onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        <img src={car.image} alt={`${car.name} listing`} />
        <div className="modal-content">
          <span className="kicker">{car.year} · DEMO LISTING</span>
          <div className="modal-title"><h2>{car.name}</h2><strong>{rupees(car.price)}</strong></div>
          <p className="variant">{car.variant}</p>
          <div className="modal-specs"><span><b>Mileage</b>{car.mileage}</span><span><b>Fuel</b>{car.fuel}</span><span><b>Transmission</b>{car.transmission}</span><span><b>Location</b>{car.location}</span></div>
          <h3>Vehicle records</h3>
          <div className="record-list"><div><Icon name="shield" /><span><b>Insurance</b><small>Policy dates shown · owner provided</small></span><em>Owner provided</em></div><div><Icon name="wrench" /><span><b>Service history</b><small>3 entries available</small></span><em>Owner provided</em></div></div>
          <button className="primary full" onClick={onContact}>Contact seller securely</button>
          <small className="privacy-note">Private contact details are hidden until you sign in.</small>
        </div>
      </div>
    </div>
  )
}

function AuthModal({ mode, onMode, onAuthenticated, onClose }: { mode: 'signin' | 'signup'; onMode: (mode: 'signin' | 'signup') => void; onAuthenticated: (user: User) => void; onClose: () => void }) {
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    const formData = new FormData(event.currentTarget)
    const payload = {
      name: String(formData.get('name') ?? ''),
      email: String(formData.get('email') ?? ''),
      password: String(formData.get('password') ?? ''),
    }
    try {
      const response = await fetch(`/api/auth/${mode === 'signin' ? 'login' : 'register'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json() as { id?: number; name?: string; email?: string; detail?: unknown }
      if (!response.ok) {
        const detail = typeof result.detail === 'string'
          ? result.detail
          : Array.isArray(result.detail) ? result.detail.map((item) => typeof item === 'object' && item !== null && 'msg' in item ? String(item.msg) : '').filter(Boolean).join(', ')
            : `Request failed (${response.status})`
        throw new Error(detail || `Request failed (${response.status})`)
      }
      if (typeof result.id !== 'number' || typeof result.name !== 'string' || typeof result.email !== 'string') {
        throw new Error('The server returned an invalid account')
      }
      onAuthenticated({ id: result.id, name: result.name, email: result.email })
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to sign in')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="auth-modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        <span className="brand-mark auth-mark"><Icon name="shield" size={24} /></span>
        <h2>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
        <p>{mode === 'signin' ? 'Sign in to save cars and contact sellers.' : 'Join Extra Validate to manage cars and records.'}</p>
        <form onSubmit={(event) => void submit(event)}>
          {mode === 'signup' && <label>Full name<input required name="name" maxLength={120} placeholder="Your name" /></label>}
          <label>Email address<input required name="email" type="email" maxLength={254} placeholder="you@example.com" /></label>
          <label>Password<div className="password-input"><input required name="password" type={showPassword ? 'text' : 'password'} minLength={8} maxLength={256} placeholder="Minimum 8 characters" /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary full" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
        </form>
        <div className="auth-switch">{mode === 'signin' ? 'New to Extra Validate?' : 'Already have an account?'} <button onClick={() => { setError(''); onMode(mode === 'signin' ? 'signup' : 'signin') }}>{mode === 'signin' ? 'Create account' : 'Sign in'}</button></div>
      </div>
    </div>
  )
}

function VehicleModal({ onClose, onCreate }: { onClose: () => void; onCreate: (vehicle: VehicleInput) => Promise<void> }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const image = String(form.get('image') ?? '').trim()
    try {
      await onCreate({
        name: String(form.get('name') ?? ''),
        variant: String(form.get('variant') ?? ''),
        year: Number(form.get('year')),
        price: Number(form.get('price')),
        mileage: String(form.get('mileage') ?? ''),
        location: String(form.get('location') ?? ''),
        image: image || undefined,
        fuel: String(form.get('fuel') ?? ''),
        transmission: String(form.get('transmission') ?? ''),
      })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save vehicle')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="auth-modal vehicle-modal" role="dialog" aria-modal="true" aria-labelledby="add-vehicle-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <span className="kicker">YOUR GARAGE</span>
        <h2 id="add-vehicle-title">Add a vehicle</h2>
        <p>Save your vehicle details to your account.</p>
        <form onSubmit={(event) => void submit(event)}>
          <div className="vehicle-form-grid">
            <label>Make and model<input name="name" required maxLength={120} placeholder="e.g. Toyota Fortuner" /></label>
            <label>Variant<input name="variant" required maxLength={160} placeholder="e.g. Legender 2.8 AT" /></label>
            <label>Year<input name="year" type="number" required min={1886} max={2100} placeholder="2022" /></label>
            <label>Expected price (₹)<input name="price" type="number" required min={1} placeholder="2500000" /></label>
            <label>Mileage<input name="mileage" required maxLength={40} placeholder="24,600 km" /></label>
            <label>Location<input name="location" required maxLength={120} placeholder="City, State" /></label>
            <label>Fuel<select name="fuel" required defaultValue=""><option value="" disabled>Select fuel</option><option>Petrol</option><option>Diesel</option><option>Electric</option><option>Hybrid</option><option>CNG</option></select></label>
            <label>Transmission<select name="transmission" required defaultValue=""><option value="" disabled>Select transmission</option><option>Automatic</option><option>Manual</option></select></label>
          </div>
          <label>Image URL <span className="optional-label">(optional)</span><input name="image" type="url" maxLength={500} placeholder="https://example.com/vehicle.jpg" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary full" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save vehicle'}</button>
        </form>
      </div>
    </div>
  )
}

function HistoryView({ user, vehicles, loading, error, onAddVehicle }: { user: User | null; vehicles: Listing[]; loading: boolean; error: string; onAddVehicle: () => void }) {
  return (
    <main className="page history-page">
      <div className="page-heading"><div><span className="kicker">VEHICLE VALIDATION</span><h1>Insurance &amp; history</h1></div><button className="primary" onClick={onAddVehicle}>Add vehicle</button></div>
      {!user && <div className="listing-state">Sign in to add and manage your vehicles.</div>}
      {user && loading && <div className="listing-state" role="status">Loading your vehicles…</div>}
      {user && error && <div className="listing-state error-state" role="alert">{error}</div>}
      {user && !loading && !error && vehicles.length === 0 && <div className="listing-state">You haven’t added a vehicle yet. Add one to start your vehicle profile.</div>}
      {user && vehicles.map((vehicle) => (
        <div className="vehicle-banner" key={vehicle.id}>
          <div className="vehicle-thumb"><img src={vehicle.image} alt={`${vehicle.year} ${vehicle.name}`} /></div>
          <div><span className="kicker">YOUR VEHICLE</span><h2>{vehicle.year} {vehicle.name}</h2><p>{vehicle.variant} · {vehicle.mileage} · {vehicle.location}</p></div>
          <span className="status amber">{vehicle.status}</span>
        </div>
      ))}
      <div className="integration-note"><Icon name="shield" /><div><b>Vehicle records</b><p>Insurance and independent vehicle records are not checked until a verified provider is connected.</p></div></div>
    </main>
  )
}

function PartsView() {
  const products = [
    { name: 'Brembo brake kit', detail: 'Compatible: select Toyota SUV models', claim: 'Genuine claim', image: 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=700&q=85' },
    { name: 'Premium oil filter', detail: 'Compatibility details pending', claim: 'User submitted', image: 'https://images.unsplash.com/photo-1625047509168-a7026f36de04?auto=format&fit=crop&w=700&q=85' },
    { name: 'Authorized service plan', detail: 'Demo provider · Bengaluru', claim: 'Provider listed', image: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=700&q=85' },
  ]
  return (
    <main className="page parts-page">
      <div className="page-heading"><div><span className="kicker">PARTS &amp; SERVICES</span><h1>Find the right fit</h1></div><div className="parts-search"><Icon name="search" /><input placeholder="Search parts or service" /></div></div>
      <div className="claim-banner"><Icon name="shield" /><p><b>Before you buy:</b> genuine and verified claims are labelled only when evidence is available. Demo listings are not independently confirmed.</p></div>
      <div className="parts-grid">{products.map((product) => <article className="part-card" key={product.name}><img src={product.image} alt={product.name} /><div><span className="claim">{product.claim}</span><h3>{product.name}</h3><p>{product.detail}</p><button className="text-button">View details <Icon name="arrow" /></button></div></article>)}</div>
    </main>
  )
}

function DashboardView({ user, vehicles, loading, error, favoriteCount, openAuth, onAddVehicle }: { user: User | null; vehicles: Listing[]; loading: boolean; error: string; favoriteCount: number; openAuth: (mode: 'signin' | 'signup') => void; onAddVehicle: () => void }) {
  return (
    <main className="page dashboard-page">
      <div className="dashboard-head"><div><span className="kicker">YOUR ACCOUNT</span><h1>{user ? `Welcome, ${user.name}` : 'Your garage'}</h1></div><button className="primary" onClick={user ? onAddVehicle : () => openAuth('signup')}>Add a vehicle</button></div>
      <div className="dashboard-grid">
        <aside className="account-nav"><button className="active">Overview</button><button>My vehicles</button><button>My listings</button><button>Saved cars</button><button>Account settings</button></aside>
        <section className="dashboard-main">
          {!user ? <div className="listing-state">Sign in or create an account to save vehicles to your garage.</div> : (
            <>
              <div className="next-steps"><div><span className="kicker">YOUR GARAGE</span><h2>Manage your vehicles</h2><p>Vehicles you add are saved to your account and private to you.</p></div><button className="secondary" onClick={onAddVehicle}>Add vehicle</button></div>
              <div className="dashboard-stats"><div><span>Vehicles</span><strong>{loading ? '…' : vehicles.length}</strong><small>Saved to your account</small></div><div><span>Active listings</span><strong>0</strong><small>Not listed yet</small></div><div><span>Saved cars</span><strong>{favoriteCount}</strong><small>Saved from browse</small></div></div>
              {error && <div className="listing-state error-state" role="alert">{error}</div>}
              <div className="activity-card"><h2>My vehicles</h2>{loading ? <p>Loading your vehicles…</p> : vehicles.length === 0 ? <p>You haven’t added any vehicles yet.</p> : vehicles.map((vehicle) => <div className="activity-row" key={vehicle.id}><span className="feature-icon"><Icon name="wrench" /></span><div><b>{vehicle.year} {vehicle.name}</b><p>{vehicle.variant} · {vehicle.mileage} · {vehicle.location}</p></div></div>)}</div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}

export default App
