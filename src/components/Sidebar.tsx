import {
  CheckSquare,
  Folder,
  LayoutGrid,
  Moon,
  Receipt,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ProjectName, TaskItem, TeamMember, ViewKey } from '../types';
import { Avatar } from './Avatar';

interface SidebarProps {
  activeView: ViewKey;
  onSelectView: (view: ViewKey) => void;
  selectedProject: ProjectName | 'All';
  onSelectProject: (project: ProjectName | 'All') => void;
  tasks: TaskItem[];
  currentUser: TeamMember;
  isDark: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { key: ViewKey; label: string; icon: typeof LayoutGrid }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutGrid },
  { key: 'tasks', label: 'Tasks', icon: CheckSquare },
  { key: 'team', label: 'Team', icon: Users },
  { key: 'billing', label: 'Billing', icon: Receipt },
];

const PROJECTS: ProjectName[] = [
  'Core Platform',
  'Mobile Checkout',
  'Billing Ledger',
  'Design System',
];

export function Sidebar({
  activeView,
  onSelectView,
  selectedProject,
  onSelectProject,
  tasks,
  currentUser,
  isDark,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNavClick = (view: ViewKey) => {
    onSelectView(view);
    if (view !== 'tasks') {
      onSelectProject('All');
    }
    onCloseMobile();
  };

  const handleProjectClick = (project: ProjectName) => {
    onSelectProject(selectedProject === project && activeView === 'tasks' ? 'All' : project);
    onSelectView('tasks');
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
      {/* Workspace Brand */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded-md"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="text-blue-600 dark:text-blue-500 shrink-0"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="9" height="9" rx="2" fill="currentColor" />
            <rect x="13" y="2" width="9" height="9" rx="2" fill="currentColor" fillOpacity="0.35" />
            <rect x="2" y="13" width="9" height="9" rx="2" fill="currentColor" fillOpacity="0.35" />
            <rect x="13" y="13" width="9" height="9" rx="2" fill="currentColor" />
          </svg>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Relay
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <nav aria-label="Primary workspace navigation" className="space-y-1">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const isActive = activeView === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNavClick(key)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                {key === 'tasks' && (
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {tasks.filter((t) => t.status !== 'Completed').length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Workstream Quick Filters */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="px-3 mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Projects
          </p>
          <div className="space-y-1">
            {PROJECTS.map((project) => {
              const count = tasks.filter(
                (t) => t.project === project && t.status !== 'Completed'
              ).length;
              const isSelected = activeView === 'tasks' && selectedProject === project;
              return (
                <button
                  key={project}
                  type="button"
                  onClick={() => handleProjectClick(project)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    isSelected
                      ? 'bg-blue-50 text-blue-700 font-medium dark:bg-blue-950/50 dark:text-blue-300'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Folder className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span className="truncate">{project}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500 ml-2">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Theme Switch & User Profile */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <span className="flex items-center gap-2">
            {isDark ? (
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isDark ? 'Light Appearance' : 'Dark Appearance'}</span>
          </span>
        </button>

        <div className="flex items-center gap-3 px-2.5 py-2 rounded-lg">
          <Avatar src={currentUser.avatarUrl} name={currentUser.name} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
              {currentUser.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {currentUser.department}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
