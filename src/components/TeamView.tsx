import { ArrowRight } from 'lucide-react';
import { TaskItem, TeamMember } from '../types';
import { Avatar } from './Avatar';

interface TeamViewProps {
  team: TeamMember[];
  tasks: TaskItem[];
  onInspectMemberTasks: (memberId: string) => void;
}

export function TeamView({ team, tasks, onInspectMemberTasks }: TeamViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Team Capacity
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Weekly deliverable load and remaining engineering bandwidth across contributors
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {team.map((member) => {
          const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
          const activeTasks = memberTasks.filter((t) => t.status !== 'Completed');
          const allocatedHours = activeTasks.reduce((acc, t) => acc + t.estimateHours, 0);
          const utilization = Math.min(
            Math.round((allocatedHours / member.weeklyCapacityHours) * 100),
            100
          );

          return (
            <article
              key={member.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start gap-4">
                  <Avatar src={member.avatarUrl} name={member.name} size="lg" />
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {member.name}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 truncate">
                      {member.role}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {member.department} · {member.location}
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Allocated Bandwidth
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {allocatedHours}h / {member.weeklyCapacityHours}h ({utilization}%)
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        utilization > 85
                          ? 'bg-amber-600 dark:bg-amber-500'
                          : 'bg-blue-600 dark:bg-blue-500'
                      }`}
                      style={{ width: `${utilization}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-1">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Open Tasks</p>
                      <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {activeTasks.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Closed</p>
                      <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {memberTasks.length - activeTasks.length}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {member.email}
                </span>
                <button
                  type="button"
                  onClick={() => onInspectMemberTasks(member.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap shrink-0 ml-2"
                >
                  <span>View tasks</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
