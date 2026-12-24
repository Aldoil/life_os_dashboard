export const REMINDER_STATUSES = ["pending", "done", "dismissed"] as const;
export type ReminderStatus = (typeof REMINDER_STATUSES)[number];

/** An in-app reminder. `remindAt` is a UTC ISO instant. Shown while the app is open and on return - no push. */
export type Reminder = {
  id: string;
  title: string;
  remindAt: string;
  status: ReminderStatus;
};

export const SNOOZE_OPTIONS = ["10m", "1h", "tomorrow"] as const;
export type SnoozeOption = (typeof SNOOZE_OPTIONS)[number];
