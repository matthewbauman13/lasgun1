import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  ProjectName,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TeamMember,
} from '../types';
import { Avatar } from './Avatar';

interface TaskDetailDrawerProps {
  task: TaskItem | null;
  team: TeamMember[];
  currentUser: TeamMember;
  onClose: () => void;
  onUpdateTask: (updated: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
}

const STATUSES: TaskStatus[] = ['Planned', 'In Progress', 'In Review', 'Completed'];
const PRIORITIES: TaskPriority[] = ['Urgent', 'High', 'Medium', 'Low'];
const PROJECTS: ProjectName[] = [
  'Core Platform',
  'Mobile Checkout',
  'Billing Ledger',
  'Design System',
];

export function TaskDetailDrawer({
  task,
  team,
  currentUser,
  onClose,
  onUpdateTask,
  onDeleteTask,
}: TaskDetailDrawerProps) {
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (task) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const getMember = (id: string) => team.find((m) => m.id === id);

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    const now = new Date();
    const formatted = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }) +
      ', ' +
      now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

    onUpdateTask({
      ...task,
      comments: [
        ...task.comments,
        {
          id: `c-${Date.now()}`,
          authorId: currentUser.id,
          text: trimmed,
          timestamp: formatted,
        },
      ],
    });
    setCommentText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Task ${task.id} details`}>
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-xl">
        {/* Drawer Header */}
        <div className="h-14 px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {task.id}
            </span>
            <span aria-hidden="true">·</span>
            <span>{task.project}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDeleteTask(task.id)}
              aria-label={`Delete task ${task.id}`}
              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail panel"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <input
              type="text"
              value={task.title}
              onChange={(e) => onUpdateTask({ ...task, title: e.target.value })}
              aria-label="Task title"
              className="w-full font-display text-lg font-semibold text-slate-900 dark:text-slate-100 bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-800 focus:border-blue-600 rounded-lg px-2 -mx-2 py-1 focus:outline-none"
            />
            <textarea
              rows={3}
              value={task.description}
              onChange={(e) => onUpdateTask({ ...task, description: e.target.value })}
              aria-label="Task description"
              placeholder="Add technical scope or acceptance notes..."
              className="mt-2 w-full text-sm text-slate-600 dark:text-slate-300 bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-800 focus:border-blue-600 rounded-lg px-2 -mx-2 py-1.5 focus:outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Properties Grid */}
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Status
              </label>
              <select
                value={task.status}
                onChange={(e) =>
                  onUpdateTask({ ...task, status: e.target.value as TaskStatus })
                }
                className="w-full h-9 px-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Priority
              </label>
              <select
                value={task.priority}
                onChange={(e) =>
                  onUpdateTask({ ...task, priority: e.target.value as TaskPriority })
                }
                className="w-full h-9 px-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Assignee
              </label>
              <select
                value={task.assigneeId}
                onChange={(e) => onUpdateTask({ ...task, assigneeId: e.target.value })}
                className="w-full h-9 px-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Workstream
              </label>
              <select
                value={task.project}
                onChange={(e) =>
                  onUpdateTask({ ...task, project: e.target.value as ProjectName })
                }
                className="w-full h-9 px-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                value={task.dueDate}
                onChange={(e) => onUpdateTask({ ...task, dueDate: e.target.value })}
                className="w-full h-9 px-2.5 font-mono text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Logged / Estimate (hrs)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={task.loggedHours}
                  onChange={(e) =>
                    onUpdateTask({
                      ...task,
                      loggedHours: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  aria-label="Logged hours"
                  className="w-full h-9 px-2.5 font-mono text-xs tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
                <span className="text-xs text-slate-400">/</span>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={task.estimateHours}
                  onChange={(e) =>
                    onUpdateTask({
                      ...task,
                      estimateHours: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  aria-label="Estimated hours"
                  className="w-full h-9 px-2.5 font-mono text-xs tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Activity & Notes */}
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Activity Notes
            </h3>

            {task.comments.length > 0 ? (
              <div className="space-y-4">
                {task.comments.map((comment) => {
                  const author = getMember(comment.authorId);
                  return (
                    <div key={comment.id} className="flex items-start gap-3">
                      {author && (
                        <Avatar src={author.avatarUrl} name={author.name} size="sm" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {author?.name ?? 'Team Member'}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {comment.timestamp}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                          {comment.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No notes logged on this deliverable yet.
              </p>
            )}

            <form onSubmit={handleAddComment} className="pt-2 space-y-2.5">
              <textarea
                rows={2}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a progress update or review note..."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  Post Note
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
