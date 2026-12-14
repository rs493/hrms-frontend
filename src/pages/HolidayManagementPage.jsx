import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createHoliday, deleteHoliday, listHolidays, updateHoliday } from '../api/holidayApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { localClock, validCalendarDate } from '../utils/attendance'
import { getErrorMessage } from '../utils/errors'

const emptyForm = () => ({ holidayName: '', holidayDate: '', description: '' })
const validId = value => /^\d+$/.test(String(value)) && Number(value) > 0 && Number(value) <= 2147483647

export function HolidayManagementPage() {
  const { can } = useAuth()
  const canView = can(Permissions.HOLIDAY_VIEW)
  const canCreate = can(Permissions.HOLIDAY_CREATE)
  const canUpdate = can(Permissions.HOLIDAY_UPDATE)
  const canDelete = can(Permissions.HOLIDAY_DELETE)
  const queryClient = useQueryClient()
  const [yearInput, setYearInput] = useState(() => localClock().date.slice(0, 4))
  const [year, setYear] = useState(() => Number(localClock().date.slice(0, 4)))
  const [yearError, setYearError] = useState('')
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState(null)
  const [idInput, setIdInput] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(null)
  const list = useQuery({ queryKey: ['holidays', year], queryFn: ({ signal }) => listHolidays(year, signal), enabled: canView })
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['holidays'] })
  const clearForm = () => { setForm(null); setEditing(null); setErrors({}) }
  const save = useMutation({
    mutationFn: ({ id, request }) => id == null ? createHoliday(request) : updateHoliday(id, request),
    retry: false,
    onSuccess: async (record, { id }) => {
      clearForm(); setMessage({ variant: 'success', text: id == null ? 'Holiday created.' : 'Holiday updated.' })
      if (canView && year != null && record?.holidayDate) {
        const recordYear = Number(record.holidayDate.slice(0, 4))
        setYear(recordYear); setYearInput(String(recordYear)); setYearError('')
      }
      await invalidate()
    },
    onError: error => setMessage({ variant: 'error', text: getErrorMessage(error) }),
  })
  const remove = useMutation({
    mutationFn: deleteHoliday, retry: false,
    onSuccess: async () => { setPendingDelete(null); setMessage({ variant: 'success', text: 'Holiday deleted.' }); await invalidate() },
    onError: error => { setPendingDelete(null); setMessage({ variant: 'error', text: getErrorMessage(error) }) },
  })
  const busy = save.isPending || remove.isPending
  const maySave = editing == null ? canCreate : canUpdate
  function startCreate() { setMessage(null); setErrors({}); setEditing(null); setForm(emptyForm()) }
  function startEdit(holiday) { setMessage(null); setErrors({}); setEditing(holiday.holidayId); setForm({ holidayName: holiday.holidayName, holidayDate: holiday.holidayDate, description: holiday.description ?? '' }) }
  function submit(event) {
    event.preventDefault()
    if (!form || !maySave || busy) return
    setMessage(null)
    const next = {}
    if (!form.holidayName.trim() || form.holidayName.trim().length > 100) next.holidayName = 'Enter a holiday name of 1–100 characters.'
    if (!validCalendarDate(form.holidayDate)) next.holidayDate = 'Enter a valid date (years 1000–9999).'
    if (form.description.trim().length > 255) next.description = 'Description must not exceed 255 characters.'
    setErrors(next)
    if (Object.keys(next).length) return
    save.mutate({ id: editing, request: { holidayName: form.holidayName.trim(), holidayDate: form.holidayDate, description: form.description.trim() || null } })
  }
  function applyYear(event) {
    event.preventDefault()
    if (yearInput && (!/^\d{4}$/.test(yearInput) || Number(yearInput) < 1000)) { setYearError('Enter a year from 1000 to 9999, or leave blank.'); return }
    setYearError(''); setYear(yearInput ? Number(yearInput) : null)
  }
  function change(field, value) { setForm(previous => ({ ...previous, [field]: value })) }
  function directAction(action) {
    if (!validId(idInput)) { setMessage({ variant: 'error', text: 'Enter a valid positive holiday ID.' }); return }
    if (action === 'edit' && canUpdate) startEdit({ holidayId: Number(idInput), ...emptyForm() })
    if (action === 'delete' && canDelete) { setMessage(null); setPendingDelete({ holidayId: Number(idInput), holidayName: `#${idInput}` }) }
  }
  return <div>
    <PageHeader title="Holiday Management" subtitle="Company-wide holidays. No-check-in absence is skipped on registered holiday dates." actions={canCreate && <Button type="button" disabled={busy || form != null} onClick={startCreate}>Create holiday</Button>} />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {form && maySave && <form className="panel" style={{ marginBottom: '1rem' }} onSubmit={submit} noValidate><div className="panel-section">
      <h2 className="section-title">{editing == null ? 'Create holiday' : `Edit holiday #${editing}`}</h2>
      {editing != null && !canView && <Alert variant="info">View permission is not available. Enter all replacement values for this holiday.</Alert>}
      <div className="form-grid">
        <FormField label="Holiday name" htmlFor="holiday-name" required error={errors.holidayName}><input id="holiday-name" className="input" value={form.holidayName} maxLength={100} disabled={busy} onChange={event => change('holidayName', event.target.value)} /></FormField>
        <FormField label="Holiday date" htmlFor="holiday-date" required error={errors.holidayDate}><input id="holiday-date" className="input" type="date" value={form.holidayDate} disabled={busy} onChange={event => change('holidayDate', event.target.value)} /></FormField>
        <FormField label="Description" htmlFor="holiday-description" className="full" error={errors.description}><textarea id="holiday-description" className="textarea" value={form.description} maxLength={255} disabled={busy} onChange={event => change('description', event.target.value)} /></FormField>
      </div>
      <div className="inline-actions" style={{ marginTop: '1rem' }}><Button type="submit" loading={save.isPending} disabled={busy}>Save holiday</Button><Button type="button" variant="secondary" disabled={busy} onClick={clearForm}>Cancel</Button></div>
    </div></form>}
    {!canView && (canUpdate || canDelete) && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section stack"><FormField label="Holiday ID" htmlFor="holiday-id" hint="The holiday list requires HOLIDAY_VIEW permission."><input id="holiday-id" className="input" inputMode="numeric" value={idInput} onChange={event => setIdInput(event.target.value)} /></FormField><div className="inline-actions">{canUpdate && <Button type="button" variant="secondary" disabled={busy || form != null} onClick={() => directAction('edit')}>Edit by ID</Button>}{canDelete && <Button type="button" variant="danger" disabled={busy || form != null} onClick={() => directAction('delete')}>Delete by ID</Button>}</div></div></section>}
    <section className="panel">
      {!canView ? <div className="panel-section"><p className="hint">Holiday list access requires HOLIDAY_VIEW permission.</p></div> : <>
        <div className="panel-section"><form onSubmit={applyYear} noValidate>
          <FormField label="Year" htmlFor="holiday-year" error={yearError} hint="Leave blank to view all years."><input id="holiday-year" className="input" inputMode="numeric" value={yearInput} maxLength={4} onChange={event => setYearInput(event.target.value)} /></FormField>
          <div className="inline-actions" style={{ marginTop: '1rem' }}><Button type="submit">Apply year</Button><Button type="button" variant="secondary" onClick={() => { setYearInput(''); setYear(null); setYearError('') }}>All years</Button><Button type="button" variant="secondary" disabled={list.isFetching} onClick={() => list.refetch()}>Refresh</Button></div>
        </form><p className="hint">{year == null ? 'Showing all years.' : `Showing ${year}.`} Holiday changes do not rewrite existing attendance records.</p></div>
        {list.isLoading ? <LoadingBlock label="Loading holidays…" /> : list.isError ? <ErrorState title="Unable to load holidays" description={getErrorMessage(list.error)} onRetry={() => list.refetch()} /> : !list.data?.length ? <EmptyState title="No holidays found" description="No holidays are registered for the selected year." /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Holiday</th><th>Description</th>{(canUpdate || canDelete) && <th>Actions</th>}</tr></thead><tbody>{list.data.map(holiday => <tr key={holiday.holidayId}><td>{holiday.holidayDate}</td><td>{holiday.holidayName}</td><td>{holiday.description || '—'}</td>{(canUpdate || canDelete) && <td><div className="inline-actions">{canUpdate && <Button type="button" size="sm" variant="ghost" disabled={busy || form != null} onClick={() => startEdit(holiday)}>Edit</Button>}{canDelete && <Button type="button" size="sm" variant="danger" disabled={busy || form != null} onClick={() => { setMessage(null); setPendingDelete(holiday) }}>Delete</Button>}</div></td>}</tr>)}</tbody></table></div>}
      </>}
    </section>
    <ConfirmDialog open={pendingDelete != null && canDelete} title="Delete holiday" message={`Delete holiday ${pendingDelete?.holidayName ?? ''}? Existing attendance is not recalculated.`} confirmLabel="Delete" loading={remove.isPending} onCancel={() => setPendingDelete(null)} onConfirm={() => { if (canDelete && pendingDelete && !busy) remove.mutate(pendingDelete.holidayId) }} />
  </div>
}
