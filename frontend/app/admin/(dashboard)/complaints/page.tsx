import { ComplaintList } from './ComplaintList';

const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'];

export default async function ComplaintsPage({ searchParams }: { searchParams: Promise<{ status?: string; assigned?: string; overdue?: string }> }) {
  const { status, assigned, overdue } = await searchParams;
  return (
    <ComplaintList
      initialStatus={status && STATUSES.includes(status) ? status : ''}
      initialAssigned={assigned === 'me' || assigned === 'unassigned' ? assigned : ''}
      initialOverdue={overdue === 'true'}
    />
  );
}
