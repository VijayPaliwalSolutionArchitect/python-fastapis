import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity,
  AlertCircle,
  ArrowDownUp,
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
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
type FormField = keyof EmployeeForm
type FormErrors = Partial<Record<FormField, string>>
type ToastMessage = { message: string; type: 'success' | 'error' }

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
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new Error('Could not reach the API. Check that the backend is running and the Vite proxy target is correct.')
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json() as { detail?: string | { loc?: string[]; msg?: string }[] }
      if (typeof body.detail === 'string') message = body.detail
      else if (Array.isArray(body.detail)) {
        message = body.detail
          .map((item) => {
            const field = item.loc?.at(-1)
            const fieldName = field && field !== 'body' ? `${field}: ` : ''
            return item.msg ? `${fieldName}${item.msg}` : ''
          })
          .filter(Boolean)
          .join(' ')
      }
    } catch {
      // Keep the HTTP status message when the server does not return JSON.
    }
    if (response.status === 429) message = 'You’ve reached the 5 requests per minute limit. Please wait a moment and try again.'
    throw new Error(message)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function validateEmployee(form: EmployeeForm): FormErrors {
  const errors: FormErrors = {}
  const name = form.name.trim()
  const email = form.email.trim()
  const department = form.department.trim()
  const role = form.role.trim()
  const salary = form.salary.trim()

  if (!name) errors.name = 'Enter the employee’s full name.'
  else if (name.length < 5) errors.name = 'Use at least 5 characters.'
  else if (name.length > 50) errors.name = 'Keep the name under 50 characters.'

  if (!email) errors.email = 'Enter an email address.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.'

  if (!department) errors.department = 'Enter a department.'
  else if (department.length < 4) errors.department = 'Use at least 4 characters.'
  else if (department.length > 50) errors.department = 'Keep the department under 50 characters.'

  if (!role) errors.role = 'Enter a job title.'
  else if (role.length < 5) errors.role = 'Use at least 5 characters.'
  else if (role.length > 50) errors.role = 'Keep the job title under 50 characters.'

  if (!salary) errors.salary = 'Enter an annual salary.'
  else {
    const salaryValue = Number(salary)
    const [wholePart, fractionalPart = ''] = salary.split('.')
    if (!Number.isFinite(salaryValue) || salaryValue <= 0) errors.salary = 'Enter a salary greater than zero.'
    else if (wholePart.length > 8 || fractionalPart.length > 2) errors.salary = 'Use up to 8 whole digits and 2 decimal places.'
  }

  return errors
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
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null)
  const [deleting, setDeleting] = useState(false)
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
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4500)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    function closeDialog(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDialogOpen(false)
        if (!deleting) setDeleteTarget(null)
      }
    }

    window.addEventListener('keydown', closeDialog)
    return () => window.removeEventListener('keydown', closeDialog)
  }, [deleting])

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

  function showToast(message: string, type: ToastMessage['type'] = 'success') {
    setToast({ message, type })
  }

  function updateField<K extends FormField>(field: K, value: EmployeeForm[K]) {
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
    setFormError('')
  }

  function openCreateDialog() {
    setEditing(null)
    setForm(emptyForm)
    setFieldErrors({})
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
    setFieldErrors({})
    setFormError('')
    setDialogOpen(true)
  }

  async function saveEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const validationErrors = validateEmployee(form)
    setFieldErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      event.currentTarget.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }

    setSaving(true)
    setFormError('')
    const payload = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      department: form.department.trim(),
      role: form.role.trim(),
      salary: Number(form.salary),
    }
    try {
      if (editing) {
        const updated = await request<Employee>(`/employees/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setEmployees((current) => current.map((employee) => employee.id === updated.id ? updated : employee))
        setApiConnected(true)
        showToast('Employee details updated.')
      } else {
        const created = await request<Employee>('/employees/', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setEmployees((current) => [created, ...current])
        setApiConnected(true)
        showToast('Employee added to your team.')
      }
      setDialogOpen(false)
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : 'Unable to save employee.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteEmployee() {
    if (!deleteTarget) return
    setError('')
    setDeleting(true)
    try {
      await request<void>(`/employees/${deleteTarget.id}`, { method: 'DELETE' })
      setEmployees((current) => current.filter((item) => item.id !== deleteTarget.id))
      setApiConnected(true)
      showToast(`${deleteTarget.name} was removed.`)
      setDeleteTarget(null)
    } catch (deleteError) {
      showToast(deleteError instanceof Error ? deleteError.message : 'Unable to delete employee.', 'error')
    } finally {
      setDeleting(false)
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
                <AlertCircle size={18} />
                <span className="error-copy">{error}</span>
                <button className="retry-button" onClick={() => void loadEmployees()}>Try again</button>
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
                            <button className="delete-action" onClick={() => setDeleteTarget(employee)} aria-label={`Delete ${employee.name}`} title="Delete"><Trash2 size={15} /></button>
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
            <form onSubmit={saveEmployee} noValidate>
              {formError && <div className="form-alert" role="alert"><AlertCircle size={18} /><span>{formError}</span><button type="button" onClick={() => setFormError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
              <div className="form-grid">
                <label className={`form-field full-field ${fieldErrors.name ? 'has-error' : ''}`}><span>Full name</span><input id="employee-name" name="name" aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'employee-name-error' : undefined} value={form.name} onChange={(event) => updateField('name', event.target.value)} placeholder="e.g. Alex Morgan" autoFocus />{fieldErrors.name && <small className="field-error" id="employee-name-error">{fieldErrors.name}</small>}</label>
                <label className={`form-field full-field ${fieldErrors.email ? 'has-error' : ''}`}><span>Email address</span><input id="employee-email" name="email" type="email" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'employee-email-error' : undefined} value={form.email} onChange={(event) => updateField('email', event.target.value)} placeholder="alex@company.com" />{fieldErrors.email && <small className="field-error" id="employee-email-error">{fieldErrors.email}</small>}</label>
                <label className={`form-field ${fieldErrors.department ? 'has-error' : ''}`}><span>Department</span><input id="employee-department" name="department" aria-invalid={Boolean(fieldErrors.department)} aria-describedby={fieldErrors.department ? 'employee-department-error' : undefined} value={form.department} onChange={(event) => updateField('department', event.target.value)} placeholder="e.g. Design" />{fieldErrors.department && <small className="field-error" id="employee-department-error">{fieldErrors.department}</small>}</label>
                <label className={`form-field ${fieldErrors.role ? 'has-error' : ''}`}><span>Job title</span><input id="employee-role" name="role" aria-invalid={Boolean(fieldErrors.role)} aria-describedby={fieldErrors.role ? 'employee-role-error' : undefined} value={form.role} onChange={(event) => updateField('role', event.target.value)} placeholder="e.g. Product Designer" />{fieldErrors.role && <small className="field-error" id="employee-role-error">{fieldErrors.role}</small>}</label>
                <label className={`form-field full-field ${fieldErrors.salary ? 'has-error' : ''}`}><span>Annual salary <small>USD</small></span><div className="currency-input"><span>$</span><input id="employee-salary" name="salary" type="text" inputMode="decimal" aria-invalid={Boolean(fieldErrors.salary)} aria-describedby={fieldErrors.salary ? 'employee-salary-error' : undefined} value={form.salary} onChange={(event) => updateField('salary', event.target.value)} placeholder="75,000" /></div>{fieldErrors.salary && <small className="field-error" id="employee-salary-error">{fieldErrors.salary}</small>}</label>
                {editing && <label className="active-toggle"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} /><span className="toggle-track" /><span>Active employee</span></label>}
              </div>
              <div className="dialog-actions"><button type="button" className="cancel-button" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="primary-button" disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}{editing ? 'Save changes' : 'Add employee'}</button></div>
            </form>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="dialog-backdrop confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteTarget(null) }}>
          <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description">
            <div className="confirm-icon"><Trash2 size={21} /></div>
            <h2 id="delete-title">Remove this teammate?</h2>
            <p id="delete-description"><strong>{deleteTarget.name}</strong> will be removed from your directory. This action can’t be undone.</p>
            <div className="confirm-actions"><button className="cancel-button" onClick={() => setDeleteTarget(null)} disabled={deleting}>Keep employee</button><button className="danger-button" onClick={() => void deleteEmployee()} disabled={deleting}>{deleting ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />}{deleting ? 'Removing…' : 'Remove employee'}</button></div>
          </section>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}><span className="toast-icon">{toast.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}</span><span className="toast-message">{toast.message}</span><button className="toast-close" onClick={() => setToast(null)} aria-label="Dismiss notification"><X size={16} /></button></div>}
    </div>
  )
}

export default App
