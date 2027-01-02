import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowDownUp,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronDown,
  CircleHelp,
  Filter,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Mail,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import './App.css'

type Employee = {
  id: number
  name: string
  email: string
  department: string
  role: string
  salary: number
  is_active: boolean
}

type EmployeeForm = Omit<Employee, 'id' | 'salary'> & { salary: string }

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

const emptyForm: EmployeeForm = {
  name: '',
  email: '',
  department: '',
  role: '',
  salary: '',
  is_active: true,
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json() as { detail?: string | { msg?: string }[] }
      if (typeof body.detail === 'string') message = body.detail
      else if (Array.isArray(body.detail)) message = body.detail.map((item) => item.msg).filter(Boolean).join(', ')
    } catch {
      // Keep the HTTP status message when the server does not return JSON.
    }
    if (response.status === 429) message = 'You’ve reached the 5 requests per minute limit. Please wait a moment and try again.'
    throw new Error(message)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function App() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [apiConnected, setApiConnected] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('All departments')
  const [activeFilter, setActiveFilter] = useState('All employees')
  const [sortAscending, setSortAscending] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState<EmployeeForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const initialLoadStarted = useRef(false)
  const searchInput = useRef<HTMLInputElement>(null)

  const loadEmployees = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await request<Employee[]>('/employees/')
      setEmployees(data)
      setApiConnected(true)
    } catch (loadError) {
      setApiConnected(false)
      setError(loadError instanceof Error ? loadError.message : 'Unable to load employees.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (initialLoadStarted.current) return
    initialLoadStarted.current = true
    void loadEmployees()
  }, [loadEmployees])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInput.current?.focus()
      }
    }

    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  const departments = useMemo(
    () => ['All departments', ...new Set(employees.map((employee) => employee.department))],
    [employees],
  )

  const filteredEmployees = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return employees
      .filter((employee) => {
        const matchesQuery = !normalizedQuery
          || [employee.name, employee.email, employee.role, employee.department]
            .some((value) => value.toLowerCase().includes(normalizedQuery))
        const matchesDepartment = department === 'All departments' || employee.department === department
        const matchesStatus = activeFilter === 'All employees'
          || (activeFilter === 'Active' ? employee.is_active : !employee.is_active)
        return matchesQuery && matchesDepartment && matchesStatus
      })
      .sort((left, right) => left.name.localeCompare(right.name) * (sortAscending ? 1 : -1))
  }, [activeFilter, department, employees, query, sortAscending])

  const activeCount = employees.filter((employee) => employee.is_active).length
  const departmentsCount = new Set(employees.map((employee) => employee.department)).size
  const payroll = employees.reduce((total, employee) => total + Number(employee.salary || 0), 0)

  function openCreateDialog() {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setDialogOpen(true)
  }

  function openEditDialog(employee: Employee) {
    setEditing(employee)
    setForm({
      name: employee.name,
      email: employee.email,
      department: employee.department,
      role: employee.role,
      salary: String(employee.salary),
      is_active: employee.is_active,
    })
    setFormError('')
    setDialogOpen(true)
  }

  async function saveEmployee(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setFormError('')
    const payload = { ...form, salary: Number(form.salary) }
    try {
      if (editing) {
        const updated = await request<Employee>(`/employees/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setEmployees((current) => current.map((employee) => employee.id === updated.id ? updated : employee))
        setApiConnected(true)
        setNotice('Employee details updated.')
      } else {
        const created = await request<Employee>('/employees/', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setEmployees((current) => [created, ...current])
        setApiConnected(true)
        setNotice('Employee added to your team.')
      }
      setDialogOpen(false)
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : 'Unable to save employee.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteEmployee(employee: Employee) {
    if (!window.confirm(`Remove ${employee.name} from the team? This cannot be undone.`)) return
    setError('')
    try {
      await request<void>(`/employees/${employee.id}`, { method: 'DELETE' })
      setEmployees((current) => current.filter((item) => item.id !== employee.id))
      setApiConnected(true)
      setNotice(`${employee.name} was removed.`)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete employee.')
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#" aria-label="PeopleOS home">
          <span className="brand-mark"><Users size={20} strokeWidth={2.5} /></span>
          <span>people<span className="brand-light">OS</span></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <button className="workspace-switcher">
          <span className="workspace-avatar">N</span>
          <span className="workspace-copy"><strong>Northstar Studio</strong><small>Workspace</small></span>
          <ChevronDown size={16} />
        </button>

        <div className="nav-label">MENU</div>
        <nav className="side-nav" aria-label="Main navigation">
          <button className="nav-item" disabled title="Coming soon"><LayoutDashboard size={18} /> Overview</button>
          <button className="nav-item selected"><Users size={18} /> People <span className="nav-count">{employees.length}</span></button>
          <button className="nav-item" disabled title="Coming soon"><Building2 size={18} /> Departments</button>
          <button className="nav-item" disabled title="Coming soon"><Activity size={18} /> Reports</button>
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-icon"><ShieldCheck size={17} /></div>
            <strong>Your team, in sync.</strong>
            <p>Keep employee details organized in one place.</p>
            <div className="plan-progress"><span /></div>
            <small>{employees.length} team members</small>
          </div>
          <button className="nav-item" disabled title="Help is not configured"><CircleHelp size={18} /> Help center</button>
          <button className="nav-item" disabled title="Authentication is not configured"><LogOut size={18} /> Sign out</button>
          <div className="profile">
            <div className="profile-avatar">VP</div>
            <div className="profile-copy"><strong>Vijay Paliwal</strong><small>Administrator</small></div>
            <MoreHorizontal size={19} />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle navigation"><Menu size={21} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>People</strong></div>
          <div className="topbar-actions">
            <span className={`api-status ${apiConnected ? 'api-online' : loading ? 'api-loading' : 'api-offline'}`}><span className="status-dot" /> {apiConnected ? 'API connected' : loading ? 'Connecting...' : 'API unavailable'}</span>
            <button className="topbar-help" aria-label="Help"><CircleHelp size={18} /></button>
            <div className="topbar-avatar">VP</div>
          </div>
        </header>

        <div className="page-wrap">
          <section className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> PEOPLE DIRECTORY</div>
              <h1>Your people, <span>all in one place.</span></h1>
              <p className="page-subtitle">A little organization goes a long way. Manage your team with ease.</p>
            </div>
            <button className="primary-button add-button" onClick={openCreateDialog}><Plus size={18} /> Add employee</button>
          </section>

          <section className="stats-grid" aria-label="Team summary">
            <article className="stat-card">
              <div className="stat-top"><span>Total team members</span><span className="stat-icon violet"><Users size={18} /></span></div>
              <div className="stat-value">{employees.length}<span className="stat-caption">people</span></div>
              <div className="stat-foot"><span className="stat-muted">Across your organization</span></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Active employees</span><span className="stat-icon green"><Check size={18} /></span></div>
              <div className="stat-value">{activeCount}<span className="stat-caption">active</span></div>
              <div className="stat-foot"><span className="mini-dot" /> <span className="stat-muted">{employees.length ? Math.round((activeCount / employees.length) * 100) : 0}% of your team</span></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Departments</span><span className="stat-icon blue"><Building2 size={18} /></span></div>
              <div className="stat-value">{departmentsCount}<span className="stat-caption">teams</span></div>
              <div className="stat-foot"><span className="stat-muted">Working better together</span></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Monthly payroll</span><span className="stat-icon amber"><BriefcaseBusiness size={18} /></span></div>
              <div className="stat-value payroll-value">{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(payroll)}</div>
              <div className="stat-foot"><span className="stat-muted">Based on employee salaries</span></div>
            </article>
          </section>

          <section className="directory-panel">
            <div className="directory-heading">
              <div>
                <h2>Team directory <span className="result-count">{employees.length}</span></h2>
                <p>Everyone who makes the work happen.</p>
              </div>
              <button className="subtle-button" onClick={() => void loadEmployees()} disabled={loading}><Activity size={16} /> Refresh</button>
            </div>
            <div className="directory-toolbar">
              <div className="search-box"><Search size={17} /><input ref={searchInput} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people, roles..." aria-label="Search employees" /><kbd>⌘ K</kbd></div>
              <label className="select-wrap"><Filter size={16} /><select value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Filter by department">{departments.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label>
              <label className="select-wrap status-select"><select value={activeFilter} onChange={(event) => setActiveFilter(event.target.value)} aria-label="Filter by status"><option>All employees</option><option>Active</option><option>Inactive</option></select><ChevronDown size={14} /></label>
              <button className="sort-button" onClick={() => setSortAscending((current) => !current)} aria-label="Toggle name sorting"><ArrowDownUp size={16} /></button>
            </div>

            {error && (
              <div className="error-banner" role="alert">
                <span>{error}</span>
                <button onClick={() => setError('')} aria-label="Dismiss error"><X size={17} /></button>
              </div>
            )}

            {loading ? (
              <div className="loading-state"><LoaderCircle className="spin" size={25} /><span>Getting your team together...</span></div>
            ) : filteredEmployees.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon"><Users size={24} /></div>
                <h3>{employees.length === 0 ? 'Your team starts here' : 'No people found'}</h3>
                <p>{employees.length === 0 ? 'Add your first employee to start building your directory.' : 'Try a different search or filter to find who you’re looking for.'}</p>
                {employees.length === 0 && <button className="primary-button" onClick={openCreateDialog}><Plus size={17} /> Add your first employee</button>}
              </div>
            ) : (
              <div className="table-scroll">
                <table className="employee-table">
                  <thead><tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>ROLE</th><th>STATUS</th><th>SALARY</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {filteredEmployees.map((employee, index) => (
                      <tr key={employee.id}>
                        <td>
                          <div className="employee-cell">
                            <div className={`employee-avatar avatar-${index % 6}`}>{initials(employee.name)}</div>
                            <div className="employee-details"><strong>{employee.name}</strong><span><Mail size={12} /> {employee.email}</span></div>
                          </div>
                        </td>
                        <td><span className="department-cell"><span className="department-mark">{employee.department.slice(0, 1).toUpperCase()}</span>{employee.department}</span></td>
                        <td className="role-cell">{employee.role}</td>
                        <td><span className={`status-pill ${employee.is_active ? 'is-active' : 'is-inactive'}`}><span />{employee.is_active ? 'Active' : 'Inactive'}</span></td>
                        <td className="salary-cell">{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(employee.salary))}</td>
                        <td>
                          <div className="row-actions">
                            <button onClick={() => openEditDialog(employee)} aria-label={`Edit ${employee.name}`} title="Edit"><Pencil size={15} /></button>
                            <button className="delete-action" onClick={() => void deleteEmployee(employee)} aria-label={`Delete ${employee.name}`} title="Delete"><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="table-footer"><span>Showing <strong>{filteredEmployees.length}</strong> of <strong>{employees.length}</strong> employees</span><span className="secure-note"><ShieldCheck size={14} /> Your team data is private</span></div>
              </div>
            )}
          </section>

          <footer className="page-footer"><span>Made for people who make things happen.</span><span>PeopleOS <i>·</i> Employee management</span></footer>
        </div>
      </main>

      {dialogOpen && (
        <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false) }}>
          <section className="employee-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            <div className="dialog-heading">
              <div><span className="dialog-kicker">{editing ? 'MAKE IT OFFICIAL' : 'GROWING TOGETHER'}</span><h2 id="dialog-title">{editing ? 'Edit employee' : 'Add to your team'}</h2><p>{editing ? 'Keep their details current.' : 'Add someone wonderful to your directory.'}</p></div>
              <button className="dialog-close" onClick={() => setDialogOpen(false)} aria-label="Close dialog"><X size={19} /></button>
            </div>
            <form onSubmit={saveEmployee}>
              {formError && <div className="error-banner form-error" role="alert"><span>{formError}</span><button type="button" onClick={() => setFormError('')} aria-label="Dismiss error"><X size={17} /></button></div>}
              <div className="form-grid">
                <label className="form-field full-field"><span>Full name</span><input required minLength={5} maxLength={50} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Alex Morgan" autoFocus /></label>
                <label className="form-field full-field"><span>Email address</span><input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="alex@company.com" /></label>
                <label className="form-field"><span>Department</span><input required minLength={4} maxLength={50} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} placeholder="e.g. Design" /></label>
                <label className="form-field"><span>Job title</span><input required minLength={5} maxLength={50} value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} placeholder="e.g. Product Designer" /></label>
                <label className="form-field full-field"><span>Annual salary <small>USD</small></span><div className="currency-input"><span>$</span><input required type="number" min="0.01" step="0.01" value={form.salary} onChange={(event) => setForm({ ...form, salary: event.target.value })} placeholder="75,000" /></div></label>
                {editing && <label className="active-toggle"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} /><span className="toggle-track" /><span>Active employee</span></label>}
              </div>
              <div className="dialog-actions"><button type="button" className="cancel-button" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="primary-button" disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}{editing ? 'Save changes' : 'Add employee'}</button></div>
            </form>
          </section>
        </div>
      )}

      {notice && <div className="toast" role="status"><span className="toast-check"><Check size={14} /></span>{notice}</div>}
    </div>
  )
}

export default App
