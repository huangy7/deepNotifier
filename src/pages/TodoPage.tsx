import { useState } from "react";
import { useTodos } from "@/hooks/useTodos";
import { useI18n } from "@/i18n";
import { TodoList } from "@/components/timer/TodoList";

export function TodoPage() {
  const t = useI18n();
  const { todos, loading, add, toggle, remove, filterByDate } = useTodos();
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "week">("all");

  return (
    <div className="flex h-full flex-col space-y-3 p-3">
      <header>
        <h1 className="text-lg font-semibold tracking-tight text-text">
          {t.pomodoro.title}
        </h1>
        <p className="mt-0.5 text-xs text-text-muted">{t.mobile.todoSubtitle}</p>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">
        {loading ? (
          <p className="py-8 text-center text-xs text-text-muted">Loading...</p>
        ) : (
          <TodoList
            todos={filterByDate(todos, dateFilter)}
            filter={dateFilter}
            onFilterChange={setDateFilter}
            onAdd={add}
            onToggle={toggle}
            onRemove={remove}
            showTimerActions={false}
          />
        )}
      </div>
    </div>
  );
}
