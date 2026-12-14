import { useQuery } from '@tanstack/react-query'
import { getMyShift, getShiftById } from '../../api/shiftApi'
import { useAuth } from '../../auth/AuthContext'
import { Permissions } from '../../types/permission'
import { ErrorState, LoadingBlock } from '../ui/StateBlock'
import { getErrorMessage } from '../../utils/errors'
import { shiftTiming } from '../../utils/shift'

// Only self-service uses the personal endpoint. Other profiles require SHIFT_VIEW.
export function AssignedShift({ shiftId, self = false }) {
  const { user, can } = useAuth()
  const allowed = can(self ? Permissions.PROFILE_VIEW_SELF : Permissions.SHIFT_VIEW)
  const query = useQuery({
    queryKey: self ? ['my-shift', user?.userId, shiftId] : ['shifts', 'detail', shiftId],
    queryFn: self ? getMyShift : () => getShiftById(shiftId),
    enabled: allowed && (self || shiftId != null),
  })
  return <div className="panel" style={{ marginTop: '1rem' }}>
    <div className="panel-section">
      <h2 className="section-title">Assigned shift</h2>
      {!allowed ? <p className="hint">{shiftId == null ? 'No shift assigned.' : `Shift #${shiftId}. Shift details require view permission.`}</p>
        : !self && shiftId == null ? <p className="hint">No shift assigned.</p>
        : query.isLoading ? <LoadingBlock label="Loading shift…" />
        : query.isError ? <ErrorState title="Unable to load shift" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
        : query.data ? <dl className="meta-list">
          <dt>Shift name</dt><dd>{query.data.shiftName}</dd>
          <dt>Work timings</dt><dd>{shiftTiming(query.data)}</dd>
          <dt>Grace period</dt><dd>{query.data.graceMinutes} minutes</dd>
        </dl> : <p className="hint">No shift assigned.</p>}
    </div>
  </div>
}
