import type { ComplaintStatus, PriorityLevel } from '../types';

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function priorityTextClass(priority: PriorityLevel): string {
  switch (priority) {
    case 'Critical':
      return 'text-[#9F2430]';
    case 'High':
      return 'text-[#A63F20]';
    case 'Medium':
      return 'text-[#8C5B0F]';
    case 'Low':
      return 'text-[#555B54]';
    default:
      return 'text-[#555B54]';
  }
}

export function priorityBadgeClass(priority: PriorityLevel): string {
  switch (priority) {
    case 'Critical':
      return 'bg-[#F8E5E7] text-[#9F2430] border-[#DFB2B7]';
    case 'High':
      return 'bg-[#F7E9E2] text-[#A63F20] border-[#E3BEAE]';
    case 'Medium':
      return 'bg-[#F6EFE0] text-[#8C5B0F] border-[#DECFA8]';
    case 'Low':
      return 'bg-[#ECE7DC] text-[#50564F] border-[#CFC7B7]';
    default:
      return 'bg-[#ECE7DC] text-[#50564F] border-[#CFC7B7]';
  }
}

export function statusTextClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-[#1F6342]';
    case 'In Progress':
      return 'text-[#184D47]';
    case 'Analyzed & Routed':
      return 'text-[#255A6B]';
    case 'Submitted':
      return 'text-[#555B54]';
    case 'Rejected':
      return 'text-[#9F2430]';
    default:
      return 'text-[#555B54]';
  }
}

export function statusBadgeClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'bg-[#E2EFE7] text-[#1D5B3D] border-[#B4D3C0]';
    case 'In Progress':
      return 'bg-[#E4EEE9] text-[#184D47] border-[#B3CFC6]';
    case 'Analyzed & Routed':
      return 'bg-[#E3EEF1] text-[#225463] border-[#B7CFD6]';
    case 'Submitted':
      return 'bg-[#EFEAE0] text-[#4E544D] border-[#D4CBB9]';
    case 'Rejected':
      return 'bg-[#F8E5E7] text-[#9F2430] border-[#DFB2B7]';
    default:
      return 'bg-[#EFEAE0] text-[#4E544D] border-[#D4CBB9]';
  }
}

export const ALL_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Analyzed & Routed',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const ALL_PRIORITIES: PriorityLevel[] = ['Critical', 'High', 'Medium', 'Low'];
