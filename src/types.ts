export type ViewKey = 'overview' | 'tasks' | 'team' | 'billing';

export type TaskStatus = 'In Progress' | 'In Review' | 'Planned' | 'Completed';

export type TaskPriority = 'Urgent' | 'High' | 'Medium' | 'Low';

export type ProjectName =
  | 'Core Platform'
  | 'Mobile Checkout'
  | 'Billing Ledger'
  | 'Design System';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  avatarUrl: string;
  weeklyCapacityHours: number;
  location: string;
}

export interface TaskComment {
  id: string;
  authorId: string;
  text: string;
  timestamp: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  project: ProjectName;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string;
  dueDate: string;
  estimateHours: number;
  loggedHours: number;
  comments: TaskComment[];
}

export interface InvoiceItem {
  id: string;
  vendor: string;
  category: string;
  date: string;
  amount: number;
  status: 'Paid' | 'Pending' | 'Scheduled';
  project: ProjectName;
}

export interface ThroughputDay {
  day: string;
  completed: number;
  added: number;
}
