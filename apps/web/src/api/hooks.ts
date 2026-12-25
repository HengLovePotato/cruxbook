import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  Climb,
  ClimbDetail,
  ClimbStatus,
  Discipline,
  GradeScale,
  GradeTable,
  Location,
  LocationKind,
  NewClimbInput,
  Overview,
  Page,
  Pyramid,
  Session,
  SessionDetail,
  Tick,
  User,
} from './types';

// ---- auth -----------------------------------------------------------------------------------

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api<{ user: User | null }>('/auth/session')).user,
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      api<User>('/auth/login', { method: 'POST', body }),
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(['me'], user);
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      email: string;
      password: string;
      displayName: string;
      timezone?: string;
    }) => api<User>('/auth/register', { method: 'POST', body }),
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(['me'], user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      qc.clear();
      qc.setQueryData(['me'], null);
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Partial<Pick<User, 'displayName' | 'timezone' | 'boulderScale' | 'routeScale'>>,
    ) => api<User>('/auth/me', { method: 'PATCH', body }),
    onSuccess: (user) => {
      qc.setQueryData(['me'], user);
      // Grades are displayed in the preferred scales everywhere.
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    },
  });
}

// ---- reference data ---------------------------------------------------------------------------

export function useGradeTable() {
  return useQuery({
    queryKey: ['grades'],
    queryFn: () => api<GradeTable>('/grades'),
    staleTime: Infinity,
  });
}

// ---- locations --------------------------------------------------------------------------------

export function useLocations(includeArchived = false) {
  return useQuery({
    queryKey: ['locations', { includeArchived }],
    queryFn: () => api<Location[]>('/locations', { query: { includeArchived } }),
  });
}

export interface LocationInput {
  name: string;
  kind: LocationKind;
  area?: string | null;
  notes?: string | null;
  archived?: boolean;
}

export function useSaveLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<LocationInput> & { id?: string }) =>
      id
        ? api<Location>(`/locations/${id}`, { method: 'PATCH', body })
        : api<Location>('/locations', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['locations'] }),
  });
}

export function useDeleteLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/locations/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['locations'] }),
  });
}

// ---- climbs -----------------------------------------------------------------------------------

export interface ClimbFilters {
  discipline?: Discipline;
  status?: ClimbStatus;
  locationId?: string;
  q?: string;
  sort?: 'recent' | 'grade' | 'name';
  limit?: number;
  offset?: number;
}

export function useClimbs(filters: ClimbFilters, enabled = true) {
  return useQuery({
    queryKey: ['climbs', filters],
    queryFn: () => api<Page<Climb>>('/climbs', { query: { ...filters } }),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useClimb(id: string | undefined) {
  return useQuery({
    queryKey: ['climbs', 'detail', id],
    queryFn: () => api<ClimbDetail>(`/climbs/${id}`),
    enabled: Boolean(id),
  });
}

/** Anything that changes ticks or climbs invalidates every derived view. */
function useInvalidateLog() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      ['climbs', 'sessions', 'stats', 'locations'].map((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      ),
    );
}

export function useSaveClimb() {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<NewClimbInput> & { id?: string; locationId?: string }) =>
      id
        ? api<ClimbDetail>(`/climbs/${id}`, { method: 'PATCH', body })
        : api<ClimbDetail>('/climbs', { method: 'POST', body }),
    onSuccess: invalidate,
  });
}

export function useClimbTransition() {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'retire' | 'reopen' }) =>
      api<ClimbDetail>(`/climbs/${id}/${action}`, { method: 'POST' }),
    onSuccess: invalidate,
  });
}

export function useDeleteClimb() {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/climbs/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

// ---- sessions & ticks -------------------------------------------------------------------------

export function useSessions(query: {
  from?: string;
  to?: string;
  locationId?: string;
  limit?: number;
  offset?: number;
}) {
  return useQuery({
    queryKey: ['sessions', query],
    queryFn: () => api<Page<Session>>('/sessions', { query }),
    placeholderData: (prev) => prev,
  });
}

export function useSession(id: string | undefined) {
  return useQuery({
    queryKey: ['sessions', 'detail', id],
    queryFn: () => api<SessionDetail>(`/sessions/${id}`),
    enabled: Boolean(id),
  });
}

export interface SessionInput {
  locationId: string;
  date: string;
  durationMinutes?: number | null;
  energy?: number | null;
  notes?: string | null;
}

export function useSaveSession() {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<SessionInput> & { id?: string }) =>
      id
        ? api<SessionDetail>(`/sessions/${id}`, { method: 'PATCH', body })
        : api<SessionDetail>('/sessions', { method: 'POST', body }),
    onSuccess: invalidate,
  });
}

export function useDeleteSession() {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export interface TickInput {
  climbId?: string;
  newClimb?: NewClimbInput;
  tries: number;
  sent: boolean;
  hadBeta?: boolean;
  notes?: string | null;
}

export function useAddTick(sessionId: string) {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: (body: TickInput) =>
      api<Tick>(`/sessions/${sessionId}/ticks`, { method: 'POST', body }),
    onSuccess: invalidate,
  });
}

export function useUpdateTick() {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      tries?: number;
      sent?: boolean;
      hadBeta?: boolean;
      notes?: string | null;
    }) => api<Tick>(`/ticks/${id}`, { method: 'PATCH', body }),
    onSuccess: invalidate,
  });
}

export function useDeleteTick() {
  const invalidate = useInvalidateLog();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/ticks/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

// ---- stats ------------------------------------------------------------------------------------

export function useOverview() {
  return useQuery({
    queryKey: ['stats', 'overview'],
    queryFn: () => api<Overview>('/stats/overview'),
  });
}

export function usePyramid(query: {
  discipline: Discipline;
  days: number;
  scale?: GradeScale;
  target?: string;
}) {
  return useQuery({
    queryKey: ['stats', 'pyramid', query],
    queryFn: () => api<Pyramid>('/stats/pyramid', { query }),
    placeholderData: (prev) => prev,
  });
}
