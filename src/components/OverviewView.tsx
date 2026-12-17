import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import {
  InvoiceItem,
  ProjectName,
  TaskItem,
  TeamMember,
  ThroughputDay,
} from '../types';
import { Avatar } from './Avatar';
import { PriorityLabel, StatusLabel } from './StatusLabel';

interface OverviewViewProps {
  tasks: TaskItem[];
  team: TeamMember[];
  invoices: InvoiceItem[];
  throughput: ThroughputDay[];
  onSelectTask: (task: TaskItem) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onNavigateTasks: (project?: ProjectName | 'All') => void;
}

const PROJECTS: ProjectName[] = [
  'Core Platform',
  'Mobile Checkout',
  'Billing Ledger',
  'Design System',
];

export function OverviewView({
  tasks,
  team,
  invoices,
  throughput,
  onSelectTask,
  onToggleTaskComplete,
  onNavigateTasks,
}: OverviewViewProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const openTasks = tasks.filter((t) => t.status !== 'Completed');
  const urgentCount = openTasks.filter((t) => t.priority === 'Urgent').length;
  const completedCount = tasks.length - openTasks.length;
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const totalLogged = tasks.reduce((acc, t) => acc + t.loggedHours, 0);
  const totalEstimated = tasks.reduce((acc, t) => acc + t.estimateHours, 0);
  const totalSpend = invoices.reduce((acc, inv) => acc + inv.amount, 0);

  const maxThroughput = Math.max(
    ...throughput.map((d) => Math.max(d.completed, d.added)),
    1
  );

  const priorityQueue = [...openTasks]
    .sort((a, b) => {
      const rank = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
      if (rank[a.priority] !== rank[b.priority]) {
        return rank[a.priority] - rank[b.priority];
      }
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, 5);

  const getMember = (id: string) => team.find((m) => m.id === id);

  return (
    <div className="space-y-8">
      {/* Page Title & Unboxed Context Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            December Release Cycle
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">Dec 14 – Dec 27, 2026</span>
            <span aria-hidden="true">·</span>
            <span>4 active workstreams</span>
            <span aria-hidden="true">·</span>
            <span>{team.length} contributors</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTasks('All')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>View all tasks</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* 4-Column Summary Strip (Single Elevation, Hairline Dividers) */}
      <section
        aria-label="Cycle summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Open Deliverables
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {openTasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {urgentCount} urgent priority
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cycle Completion
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {completionPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {completedCount} of {tasks.length} tasks closed
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Engineering Hours
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {totalLogged.toFixed(1)}h
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            of {totalEstimated}h estimated
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            December Spend
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            ${totalSpend.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            $25,000.00 monthly budget
          </p>
        </div>
      </section>

      {/* Main Split: Throughput Chart & Workstream Progress */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Weekly Throughput Chart */}
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Weekly Task Throughput
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Completed deliverables compared against newly scoped tasks
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 dark:bg-blue-500" aria-hidden="true" />
                <span>Completed</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
                <span>Added</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-48 pt-6 border-b border-slate-200 dark:border-slate-800 pb-3">
            {throughput.map((item) => {
              const completedHeight = Math.round((item.completed / maxThroughput) * 100);
              const addedHeight = Math.round((item.added / maxThroughput) * 100);
              const isHovered = hoveredDay === item.day;

              return (
                <div
                  key={item.day}
                  onMouseEnter={() => setHoveredDay(item.day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="relative flex flex-col items-center h-full justify-end group"
                >
                  {isHovered && (
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-10 px-2 py-1 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[11px] font-mono tabular-nums whitespace-nowrap shadow-sm">
                      {item.completed} done / {item.added} new
                    </div>
                  )}
                  <div className="w-full flex items-end justify-center gap-1.5 h-36">
                    <div
                      style={{ height: `${Math.max(completedHeight, 8)}%` }}
                      className="w-3.5 sm:w-4 rounded-t bg-blue-600 dark:bg-blue-500 transition-opacity duration-150 group-hover:opacity-90"
                    />
                    <div
                      style={{ height: `${Math.max(addedHeight, 8)}%` }}
                      className="w-3.5 sm:w-4 rounded-t bg-slate-200 dark:bg-slate-700 transition-opacity duration-150 group-hover:opacity-90"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-7 gap-3 pt-2.5">
            {throughput.map((item) => (
              <div
                key={item.day}
                className="text-center text-xs font-mono text-slate-500 dark:text-slate-400"
              >
                {item.day}
              </div>
            ))}
          </div>
        </section>

        {/* Project Progress Breakdown */}
        <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Workstream Progress
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select a workstream to filter its deliverables
            </p>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 flex-1 flex flex-col justify-between">
            {PROJECTS.map((project) => {
              const projectTasks = tasks.filter((t) => t.project === project);
              const projectDone = projectTasks.filter((t) => t.status === 'Completed').length;
              const pct =
                projectTasks.length > 0
                  ? Math.round((projectDone / projectTasks.length) * 100)
                  : 0;

              return (
                <button
                  key={project}
                  type="button"
                  onClick={() => onNavigateTasks(project)}
                  className="py-3.5 first:pt-0 last:pb-0 text-left group hover:bg-slate-50/60 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-lg transition-colors duration-150"
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {project}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {projectDone}/{projectTasks.length} · {pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Priority Action Queue */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Priority Queue
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Highest-urgency deliverables requiring action this week
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTasks('All')}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap"
          >
            Open full queue
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-6 pr-3 w-10">Done</th>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Deliverable</th>
                <th className="py-2.5 px-3">Assignee</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {priorityQueue.map((task) => {
                const assignee = getMember(task.assigneeId);
                const isDone = task.status === 'Completed';
                return (
                  <tr
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors duration-150"
                  >
                    <td
                      className="py-3 pl-6 pr-3"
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
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {task.id}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100 max-w-md truncate">
                      {task.title}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {assignee && (
                        <div className="flex items-center gap-2">
                          <Avatar src={assignee.avatarUrl} name={assignee.name} size="sm" />
                          <span className="text-xs text-slate-700 dark:text-slate-300">
                            {assignee.name}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <PriorityLabel priority={task.priority} />
                    </td>
                    <td className="py-3 px-3">
                      <StatusLabel status={task.status} />
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {task.dueDate}
                    </td>
                  </tr>
                );
              })}
              {priorityQueue.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    All cycle deliverables are completed.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
