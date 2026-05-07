(function () {
  const REMINDER_LOG_KEY = "opv_reminder_log";

  function getReminderLog() {
    try {
      const raw = localStorage.getItem(REMINDER_LOG_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function saveReminderLog(log) {
    localStorage.setItem(REMINDER_LOG_KEY, JSON.stringify(log));
  }

  function shouldSendReminder(log, dateKey, reminderKey) {
    if (!log[dateKey]) {
      return true;
    }
    return !log[dateKey].includes(reminderKey);
  }

  function markReminderSent(log, dateKey, reminderKey) {
    if (!log[dateKey]) {
      log[dateKey] = [];
    }
    log[dateKey].push(reminderKey);
  }

  function sendReminderNotification(childName, doseLabel, daysRemaining) {
    if (!("Notification" in window) || Notification.permission !== "granted") {
      return;
    }

    const dayText = daysRemaining === 1 ? "1 day" : `${daysRemaining} days`;
    const title = "OPV Reminder";
    const body = `${childName}: ${doseLabel} is due in ${dayText}.`;
    new Notification(title, { body });
  }

  async function checkAndSendReminders() {
    if (!Auth.isAuthenticated()) return;

    const children = await OPVApp.fetchChildren();
    if (!children || !children.length) return;

    const today = OPVApp.todayDateOnly();
    const todayKey = OPVApp.formatISODate(today);
    const log = getReminderLog();

    for (const child of children) {
      try {
        const scheduleData = await OPVApp.fetchChildSchedule(child.id);
        if (!scheduleData || !scheduleData.schedule) continue;

        scheduleData.schedule.forEach((dose) => {
          if (dose.status === 'completed') return;

          const dueDate = new Date(dose.due_date);
          const daysRemaining = OPVApp.daysBetween(today, dueDate);

          if ([4, 3, 1].includes(daysRemaining)) {
            const reminderKey = `${child.id}_${dose.vaccine_id}_${daysRemaining}`;
            if (shouldSendReminder(log, todayKey, reminderKey)) {
              sendReminderNotification(child.full_name, `${dose.name} ${dose.dose_number}`, daysRemaining);
              markReminderSent(log, todayKey, reminderKey);
            }
          }
        });
      } catch (error) {
        console.error(`Error checking reminders for child ${child.id}:`, error);
      }
    }

    saveReminderLog(log);
  }

  async function initReminders() {
    await OPVApp.requestNotificationPermissionOnce();
    await checkAndSendReminders();
    window.setInterval(checkAndSendReminders, 6 * 60 * 60 * 1000);
  }

  document.addEventListener("DOMContentLoaded", initReminders);
})();