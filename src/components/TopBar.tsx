import { Menu, Plus } from 'lucide-react';
import { ProjectName, ViewKey } from '../types';

interface TopBarProps {
  activeView: ViewKey;
  selectedProject: ProjectName | 'All';
  onOpenMobileMenu: () => void;
  onOpenNewTask: () => void;
}

const VIEW_LABELS: Record<ViewKey, string> = {
  overview: 'Overview',
  tasks: 'Tasks',
  team: 'Team',
  billing: 'Billing',
};

export function TopBar({
  activeView,
  selectedProject,
  onOpenMobileMenu,
  onOpenNewTask,
}: TopBarProps) {
  return (
    <header className="h-14 sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap hidden sm:inline">
            Product Operations
          </span>
          <span className="text-slate-400 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-display font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {VIEW_LABELS[activeView]}
          </span>
          {activeView === 'tasks' && selectedProject !== 'All' && (
            <>
              <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="text-slate-600 dark:text-slate-300 truncate">
                {selectedProject}
              </span>
            </>
          )}
        </nav>
      </div>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenNewTask}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>New Task</span>
        </button>
      </div>
    </header>
  );
}
