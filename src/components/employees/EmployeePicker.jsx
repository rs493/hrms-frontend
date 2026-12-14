import { useEffect, useState } from 'react'
import { Button } from '../ui/Button'
import { getErrorMessage } from '../../utils/errors'

export function employeeLabel(employee) {
  return `${employee.firstName ?? ''} ${employee.lastName ?? ''}`.trim() + ` (${employee.employeeCode})`
}

// One editable combobox; only an explicitly selected employee ID reaches the form.
export function EmployeePicker({ id, value, onChange, query, allowed, activeOnly = false, disabled = false }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [highlight, setHighlight] = useState(-1)
  const employees = (query.data ?? []).filter(e => !activeOnly || e.status === 'ACTIVE')
  const selected = employees.find(e => String(e.employeeId) === String(value))
  const matches = employees.filter(e => employeeLabel(e).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => employeeLabel(a).localeCompare(employeeLabel(b)))
  const unavailable = disabled || !allowed || !query.isSuccess
  const expanded = open && !unavailable
  const active = expanded && highlight >= 0 ? matches[highlight] : undefined
  const activeId = active ? `${id}-option-${active.employeeId}` : undefined
  const listId = `${id}-listbox`

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
  }, [activeId])

  function openList() {
    if (unavailable || open) return
    setSearch('')
    setHighlight(-1)
    setOpen(true)
  }

  function closeList() {
    setOpen(false)
    setSearch('')
    setHighlight(-1)
  }

  function choose(employee) {
    onChange(String(employee.employeeId))
    closeList()
  }

  function changeSearch(event) {
    setSearch(event.target.value)
    setOpen(true)
    setHighlight(0)
    // Editing the visible text invalidates the old selection until another is chosen.
    if (value !== '' && value != null) onChange('')
  }

  function handleKey(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!expanded) {
        setSearch('')
        setOpen(true)
        setHighlight(0)
      } else if (matches.length) {
        const direction = event.key === 'ArrowDown' ? 1 : -1
        setHighlight(previous => previous < 0 ? (direction > 0 ? 0 : matches.length - 1) : (previous + direction + matches.length) % matches.length)
      }
    } else if (event.key === 'Enter' && expanded) {
      event.preventDefault()
      if (active) choose(active)
      else if (matches.length === 1) choose(matches[0])
    } else if (event.key === 'Escape' && expanded) {
      event.preventDefault()
      event.stopPropagation()
      closeList()
    }
  }

  return <>
    <div style={{ position: 'relative' }}>
      <input
        className="input"
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={activeId}
        autoComplete="off"
        placeholder={query.isLoading && allowed ? 'Loading employees…' : expanded && selected ? employeeLabel(selected) : 'Search or select employee'}
        value={expanded ? search : selected ? employeeLabel(selected) : ''}
        disabled={unavailable}
        style={{ paddingRight: '2rem' }}
        onFocus={openList}
        onClick={openList}
        onBlur={closeList}
        onChange={changeSearch}
        onKeyDown={handleKey}
      />
      <span aria-hidden="true" style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>▾</span>
      {expanded && <ul id={listId} role="listbox" aria-label="Employees" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 30, maxHeight: '15rem', overflowY: 'auto', listStyle: 'none', margin: '4px 0 0', padding: '4px', background: 'var(--color-surface)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', boxShadow: '0 4px 14px rgba(28, 36, 48, 0.12)' }}>
        {matches.map((employee, index) => <li
          key={employee.employeeId}
          id={`${id}-option-${employee.employeeId}`}
          role="option"
          aria-selected={String(employee.employeeId) === String(value)}
          onPointerDown={event => event.preventDefault()}
          onMouseEnter={() => setHighlight(index)}
          onClick={() => choose(employee)}
          style={{ padding: '0.55rem 0.65rem', cursor: 'pointer', borderRadius: 'var(--radius-sm)', overflowWrap: 'anywhere', background: index === highlight ? 'var(--color-primary-soft)' : undefined, fontWeight: String(employee.employeeId) === String(value) ? 600 : 400 }}
        >{employeeLabel(employee)}{employee.status !== 'ACTIVE' ? ` — ${employee.status}` : ''}</li>)}
        {matches.length === 0 && <li role="presentation" className="hint" style={{ padding: '0.65rem' }}>No matching employees.</li>}
      </ul>}
    </div>
    {!allowed && <span className="hint">Employee directory access (EMPLOYEE_VIEW) is required.</span>}
    {allowed && query.isError && <><span className="error" role="alert">{getErrorMessage(query.error)}</span><Button type="button" size="sm" variant="secondary" onClick={() => query.refetch()}>Retry employee directory</Button></>}
  </>
}
