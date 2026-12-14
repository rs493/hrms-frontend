import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createLeaveType, updateLeaveType, listLeaveTypes, listActiveLeaveTypes } from '../api/leaveApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { getErrorMessage } from '../utils/errors'
import { leaveTypeError, validId } from '../utils/leave'

const emptyForm = () => ({ leaveName: '', daysPerYear: '0', paid: true, active: true })
export function LeaveTypesPage() {
  const { user, can } = useAuth()
  const canCreate = can(Permissions.LEAVE_TYPE_CREATE), canUpdate = can(Permissions.LEAVE_TYPE_UPDATE)
  const canAll = can(Permissions.LEAVE_TYPE_VIEW_ALL), canActive = can(Permissions.LEAVE_TYPE_VIEW)
  const queryClient = useQueryClient()
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState(null)
  const [editId, setEditId] = useState('')
  const [message, setMessage] = useState(null)
  const list = useQuery({ queryKey: ['leave-types', canAll ? 'all' : 'active', user.userId], queryFn: ({ signal }) => canAll ? listLeaveTypes(signal) : listActiveLeaveTypes(signal), enabled: canAll || canActive })
  const clear = () => { setForm(null); setEditing(null) }
  const mutation = useMutation({ mutationFn: ({ id, request }) => id == null ? createLeaveType(request) : updateLeaveType(id, request), retry: false,
    onSuccess: async result => { setMessage({ variant: 'success', text: `Leave type #${result.leaveTypeId} saved.` }); clear(); setEditId(''); await queryClient.invalidateQueries({ queryKey: ['leave-types'] }) },
    onError: async error => { setMessage({ variant: 'error', text: getErrorMessage(error) }); await queryClient.invalidateQueries({ queryKey: ['leave-types'] }) },
  })
  const busy = mutation.isPending
  const change = (key, value) => setForm(previous => ({ ...previous, [key]: value, ...(key === 'paid' && !value ? { daysPerYear: '0' } : {}) }))
  function edit(item) { setMessage(null); setEditing(item.leaveTypeId); setForm({ leaveName: item.leaveName, daysPerYear: String(item.daysPerYear), paid: item.paid, active: item.active }) }
  function editById(event) { event.preventDefault(); if (!validId(editId)) { setMessage({ variant: 'error', text: 'Enter a valid leave type ID.' }); return }; const found = list.data?.find(item => item.leaveTypeId === Number(editId)); if (found) edit(found); else { setEditing(Number(editId)); setForm(emptyForm()); setMessage({ variant: 'info', text: 'Enter all replacement fields. Existing values are not available.' }) } }
  function submit(event) {
    event.preventDefault(); if (busy || !form || (editing == null ? !canCreate : !canUpdate)) return
    const error = leaveTypeError(form); if (error) { setMessage({ variant: 'error', text: error }); return }
    const request = { leaveName: form.leaveName.trim(), daysPerYear: Number(form.daysPerYear), paid: form.paid }
    if (editing != null) request.active = form.active
    setMessage(null); mutation.mutate({ id: editing, request })
  }
  return <div><PageHeader title="Leave Types" subtitle="Manage paid and unpaid leave types. Inactive types cannot be used for new applications." actions={canCreate && <Button type="button" disabled={busy || form != null} onClick={() => { setEditing(null); setForm(emptyForm()); setMessage(null) }}>Create leave type</Button>} />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {canUpdate && !canAll && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section"><form onSubmit={editById} noValidate><FormField label="Leave type ID" htmlFor="edit-type-id" hint="Edit a known ID when the full list is not available."><input className="input" id="edit-type-id" inputMode="numeric" value={editId} disabled={busy || form != null} onChange={e => setEditId(e.target.value)} /></FormField><div className="inline-actions" style={{ marginTop: '0.75rem' }}><Button type="submit" variant="secondary" disabled={busy || form != null}>Edit by ID</Button></div></form></div></section>}
    {form && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section"><h2 className="section-title">{editing == null ? 'Create leave type' : `Edit leave type #${editing}`}</h2><form onSubmit={submit} noValidate><div className="form-grid">
      <FormField label="Leave name" htmlFor="type-name" required><input className="input" id="type-name" maxLength={100} value={form.leaveName} disabled={busy} onChange={e => change('leaveName', e.target.value)} /></FormField>
      <FormField label="Paid or unpaid" htmlFor="type-paid"><select className="input" id="type-paid" value={String(form.paid)} disabled={busy} onChange={e => change('paid', e.target.value === 'true')}><option value="true">Paid</option><option value="false">Unpaid</option></select></FormField>
      <FormField label="Standard annual days" htmlFor="type-days" required hint="Reference allowance only; actual balance is allocated separately."><input className="input" id="type-days" type="number" min="0" max="366" step="1" disabled={busy || !form.paid} value={form.daysPerYear} onChange={e => change('daysPerYear', e.target.value)} /></FormField>
      {editing != null && <FormField label="Status" htmlFor="type-active"><select className="input" id="type-active" value={String(form.active)} disabled={busy} onChange={e => change('active', e.target.value === 'true')}><option value="true">Active</option><option value="false">Inactive</option></select></FormField>}
    </div><div className="inline-actions" style={{ marginTop: '1rem' }}><Button type="submit" loading={busy}>Save</Button><Button type="button" variant="secondary" disabled={busy} onClick={clear}>Cancel</Button></div></form></div></section>}
    {(canAll || canActive) && <section className="panel"><div className="panel-section"><div className="inline-actions" style={{ justifyContent: 'space-between' }}><h2 className="section-title">{canAll ? 'All leave types' : 'Active leave types'}</h2><Button type="button" variant="secondary" disabled={busy || list.isFetching} onClick={() => list.refetch()}>Refresh</Button></div>
      {list.isLoading && <LoadingBlock label="Loading leave types…" />}{list.isError && <ErrorState title="Unable to load leave types" description={getErrorMessage(list.error)} onRetry={() => list.refetch()} />}{list.isSuccess && (!list.data.length ? <EmptyState title="No leave types found" /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Name</th><th>Type</th><th>Standard days</th><th>Status</th>{canUpdate && <th>Action</th>}</tr></thead><tbody>{list.data.map(item => <tr key={item.leaveTypeId}><td>#{item.leaveTypeId}</td><td>{item.leaveName}</td><td>{item.paid ? 'Paid' : 'Unpaid'}</td><td>{item.daysPerYear}</td><td>{item.active ? 'Active' : 'Inactive'}</td>{canUpdate && <td><Button type="button" variant="secondary" size="sm" disabled={busy || form != null} onClick={() => edit(item)}>Edit</Button></td>}</tr>)}</tbody></table></div>)}
    </div></section>}
  </div>
}
