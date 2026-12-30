import { addDays } from "@/features/sport/calculations";
import type { TodoItem } from "./types";

/** Synthetic items for the labeled demo mode (never persisted). */
export function buildDemoTodos(today: string): TodoItem[] {
  const item = (n: number, extra: Partial<TodoItem>): TodoItem => ({
    id: `demo-${n}`,
    title: null,
    description: null,
    people: [],
    category: null,
    place: null,
    dueDate: null,
    dueTime: null,
    priority: "normal",
    goalId: null,
    recurrence: "none",
    durationMin: null,
    status: "todo",
    completedAt: null,
    createdAt: `2026-12-${String(10 + n).padStart(2, "0")}T10:00:00Z`,
    ...extra,
  });
  return [
    item(1, { title: "Demo: bilety na koncert", people: ["Anna"], category: "Rozrywka", place: "Poznań, Hala Arena", dueDate: addDays(today, 6), dueTime: "19:30", description: "Sprawdzić ceny i kupić dwa bilety." }),
    item(2, { title: "Demo: przegląd roweru", category: "Sport", dueDate: addDays(today, -2), priority: "high", status: "in_progress" }),
    item(3, { title: "Demo: kolacja ze znajomymi", people: ["Marek", "Kasia"], category: "Spotkania", place: "Restauracja przy rynku", dueDate: addDays(today, 2), dueTime: "18:00" }),
    item(4, { title: "Demo: weekend w górach", people: ["Anna"], category: "Podróże", place: "Zakopane" }),
    item(5, { place: "Demo: kawiarnia, którą polecił Marek", people: ["Marek"], category: "Miejsca" }),
    item(7, { title: "Demo: spotkanie z klientem", category: "Praca", dueDate: today, dueTime: "09:30", priority: "high" }),
    item(8, { title: "Demo: zakupy na weekend", category: "Dom", dueDate: today, priority: "low" }),
    item(6, { title: "Demo: zamówić prezent", people: ["Kasia"], category: "Spotkania", status: "done", completedAt: `${addDays(today, -1)}T18:00:00Z`, dueDate: addDays(today, -3) }),
  ];
}
