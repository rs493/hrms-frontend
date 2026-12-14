import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createShift, deleteShift, listShifts, updateShift } from '../api/shiftApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { getErrorMessage } from '../utils/errors'
import { shiftTime, shiftTiming, toShiftRequest, validateShiftForm } from '../utils/shift'

const emptyForm = () => ({ shiftName: '', startTime: '', endTime: '', graceMinutes: '0' })

export function ShiftManagementPage() {
  const { can } = useAuth()
  const canView = can(Permissions.SHIFT_VIEW)
  const canCreate = can(Permissions.SHIFT_CREATE)
  const canUpdate = can(Permissions.SHIFT_UPDATE)
  const canDelete = can(Permissions.SHIFT_DELETE)
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: ['shifts'], queryFn: listShifts, enabled: canView })
  const [form, setForm] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const clearMessages = () => { setErrors({}); setError(null); setSuccess(null) }
  const closeForm = () => { setForm(null); setEditingId(null); setErrors({}) }
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['shifts'] }),
      queryClient.invalidateQueries({ queryKey: ['my-shift'] }),
    ])
  }
  const save = useMutation({
    mutationFn: ({ id, request }) => id == null ? createShift(request) : updateShift(id, request),
    onSuccess: async (_, { id }) => {
      closeForm(); setError(null); setSuccess(id == null ? 'Shift created.' : 'Shift updated.')
      await invalidate()
    },
    onError: err => { setSuccess(null); setError(getErrorMessage(err)) },
  })
  const remove = useMutation({
    mutationFn: deleteShift,
    onSuccess: async () => { setPendingDelete(null); setError(null); setSuccess('Shift deleted.'); await invalidate() },
    onError: err => { setPendingDelete(null); setSuccess(null); setError(getErrorMessage(err)) },
  })
  const busy = save.isPending || remove.isPending
  const maySave = editingId == null ? canCreate : canUpdate && canView
  const submit = event => {
    event.preventDefault()
    if (!form || !maySave || busy) return
    clearMessages()
    const nextErrors = validateShiftForm(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    save.mutate({ id: editingId, request: toShiftRequest(form) })
  }
  const startEdit = shift => {
    clearMessages(); setEditingId(shift.shiftId)
    setForm({ shiftName: shift.shiftName, startTime: shiftTime(shift.startTime), endTime: shiftTime(shift.endTime), graceMinutes: String(shift.graceMinutes) })
  }
  const change = (field, value) => setForm(previous => ({ ...previous, [field]: value }))
  return <div>
    <PageHeader title="Shift Management" subtitle="Manage work timings and grace periods." actions={canCreate && <Button type="button" disabled={busy || form != null} onClick={() => { clearMessages(); setEditingId(null); setForm(emptyForm()) }}>Create Shift</Button>} />
    {error && <Alert variant="error">{error}</Alert>}
    {success && <Alert variant="success">{success}</Alert>}
    {form && maySave && <form className="panel" style={{ marginBottom: '1rem' }} onSubmit={submit} noValidate>
      <div className="panel-section">
        <h2 className="section-title">{editingId == null ? 'Create shift' : 'Edit shift'}</h2>
        <div className="form-grid">
          <FormField label="Shift name" htmlFor="shiftName" required error={errors.shiftName}>
            <input id="shiftName" className="input" maxLength={100} value={form.shiftName} disabled={busy} onChange={e => change('shiftName', e.target.value)} />
          </FormField>
          <FormField label="Start time" htmlFor="startTime" required error={errors.startTime}>
            <input id="startTime" className="input" type="time" step="1" value={form.startTime} disabled={busy} onChange={e => change('startTime', e.target.value)} />
          </FormField>
          <FormField label="End time" htmlFor="endTime" required error={errors.endTime} hint="An end time earlier than the start time means the following day.">
            <input id="endTime" className="input" type="time" step="1" value={form.endTime} disabled={busy} onChange={e => change('endTime', e.target.value)} />
          </FormField>
          <FormField label="Grace minutes" htmlFor="graceMinutes" required error={errors.graceMinutes} hint="0–30, shorter than shift duration.">
            <input id="graceMinutes" className="input" type="number" min="0" max="30" step="1" value={form.graceMinutes} disabled={busy} onChange={e => change('graceMinutes', e.target.value)} />
          </FormField>
        </div>
        <div className="inline-actions" style={{ marginTop: '1rem' }}>
          <Button type="submit" loading={save.isPending} disabled={busy}>Save shift</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => { closeForm(); clearMessages() }}>Cancel</Button>
        </div>
      </div>
    </form>}
    <div className="panel">
      {!canView ? <div className="panel-section"><p className="hint">Shift list access requires SHIFT_VIEW permission.</p></div>
        : list.isLoading ? <LoadingBlock label="Loading shifts…" />
        : list.isError ? <ErrorState title="Unable to load shifts" description={getErrorMessage(list.error)} onRetry={() => list.refetch()} />
        : !list.data?.length ? <EmptyState title="No shifts yet" description={canCreate ? 'Create a shift to begin assigning work timings.' : 'No shift definitions are available.'} />
        : <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Shift name</th><th>Work timings</th><th>Grace period</th>{(canUpdate || canDelete) && <th>Actions</th>}</tr></thead>
          <tbody>{list.data.map(shift => <tr key={shift.shiftId}>
            <td>{shift.shiftName}</td><td>{shiftTiming(shift)}</td><td>{shift.graceMinutes} min</td>
            {(canUpdate || canDelete) && <td><div className="inline-actions">
              {canUpdate && <Button type="button" size="sm" variant="ghost" disabled={busy || form != null} onClick={() => startEdit(shift)}>Edit</Button>}
              {canDelete && <Button type="button" size="sm" variant="danger" disabled={busy || form != null} onClick={() => { clearMessages(); setPendingDelete(shift) }}>Delete</Button>}
            </div></td>}
          </tr>)}</tbody>
        </table></div>}
    </div>
    <ConfirmDialog open={pendingDelete != null && canDelete} title="Delete shift" message={`Delete "${pendingDelete?.shiftName ?? ''}" permanently? The server will reject deletion if employees reference this shift.`} confirmLabel="Delete" loading={remove.isPending} onCancel={() => setPendingDelete(null)} onConfirm={() => { if (canDelete && pendingDelete && !busy) remove.mutate(pendingDelete.shiftId) }} />
  </div>
}
