import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { ProjectName, TaskItem, TaskStatus, TeamMember } from '../types';
import { Avatar } from './Avatar';
import { PriorityLabel, StatusLabel } from './StatusLabel';

interface TasksViewProps {
  tasks: TaskItem[];
  team: TeamMember[];
  selectedProject: ProjectName | 'All';
  onSelectProject: (project: ProjectName | 'All') => void;
  selectedAssignee: string | 'All';
  onSelectAssignee: (assigneeId: string | 'All') => void;
  onSelectTask: (task: TaskItem) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onOpenNewTask: () => void;
}

const STATUS_TABS: (TaskStatus | 'All')[] = [
  'All',
  'In Progress',
  'In Review',
  'Planned',
  'Completed',
];

const PROJECTS: (ProjectName | 'All')[] = [
  'All',
  'Core Platform',
  'Mobile Checkout',
  'Billing Ledger',
  'Design System',
];

type SortField = 'dueDate' | 'priority' | 'id';

export function TasksView({
  tasks,
  team,
  selectedProject,
  onSelectProject,
  selectedAssignee,
  onSelectAssignee,
  onSelectTask,
  onToggleTaskComplete,
  onOpenNewTask,
}: TasksViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'All'>('All');
  const [sortBy, setSortBy] = useState<SortField>('dueDate');

  const getMember = (id: string) => team.find((m) => m.id === id);

  const filteredTasks = tasks
    .filter((task) => {
      if (selectedProject !== 'All' && task.project !== selectedProject) return false;
      if (selectedAssignee !== 'All' && task.assigneeId !== selectedAssignee) return false;
      if (statusFilter !== 'All' && task.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const assigneeName = getMember(task.assigneeId)?.name.toLowerCase() ?? '';
        const matches =
          task.id.toLowerCase().includes(q) ||
          task.title.toLowerCase().includes(q) ||
          task.project.toLowerCase().includes(q) ||
          assigneeName.includes(q);
        if (!matches) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'priority') {
        const rank = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
        return rank[a.priority] - rank[b.priority];
      }
      if (sortBy === 'id') {
        return a.id.localeCompare(b.id);
      }
      return a.dueDate.localeCompare(b.dueDate);
    });

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    onSelectProject('All');
    onSelectAssignee('All');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Deliverables Queue
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredTasks.length} of {tasks.length} tracked tasks
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Segmented Status Tabs */}
        <div
          role="tablist"
          aria-label="Filter tasks by status"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg self-start"
        >
          {STATUS_TABS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>

        {/* Search & Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-60">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, title, owner..."
              aria-label="Search tasks"
              className="w-full h-9 pl-9 pr-3 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
            />
          </div>

          <select
            aria-label="Filter by project"
            value={selectedProject}
            onChange={(e) => onSelectProject(e.target.value as ProjectName | 'All')}
            className="h-9 px-3 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
          >
            {PROJECTS.map((project) => (
              <option key={project} value={project}>
                {project === 'All' ? 'All Projects' : project}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            value={selectedAssignee}
            onChange={(e) => onSelectAssignee(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All Owners</option>
            {team.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortField)}
            className="h-9 px-3 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
          >
            <option value="dueDate">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="id">Sort: Task ID</option>
          </select>
        </div>
      </div>

      {/* High-Density Data Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredTasks.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pl-5 pr-3 w-10">Done</th>
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Workstream</th>
                  <th className="py-2.5 px-3">Assignee</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3 text-right">Hours</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredTasks.map((task) => {
                  const assignee = getMember(task.assigneeId);
                  const isDone = task.status === 'Completed';
                  return (
                    <tr
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors duration-150"
                    >
                      <td
                        className="py-2.5 pl-5 pr-3"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTaskComplete(task.id);
                        }}
                      >
                        <button
                          type="button"
                          aria-label={`Mark ${task.id} as ${isDone ? 'open' : 'completed'}`}
                          className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                            isDone
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3" strokeWidth={2.5} />}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {task.id}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100 max-w-sm truncate">
                        <span className={isDone ? 'line-through text-slate-400 dark:text-slate-500' : ''}>
                          {task.title}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {task.project}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {assignee && (
                          <div className="flex items-center gap-2">
                            <Avatar src={assignee.avatarUrl} name={assignee.name} size="sm" />
                            <span className="text-xs text-slate-700 dark:text-slate-300">
                              {assignee.name}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={task.status} />
                      </td>
                      <td className="py-2.5 px-3">
                        <PriorityLabel priority={task.priority} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {task.loggedHours}/{task.estimateHours}h
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {task.dueDate}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-16 px-6 text-center">
            <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              No matching deliverables
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Adjust your search terms or status filters, or create a new deliverable for this workstream.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={onOpenNewTask}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
              >
                New Task
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
