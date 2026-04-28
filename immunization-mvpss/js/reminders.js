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

  function checkAndSendReminders() {
    const children = OPVApp.getChildren();
    const today = OPVApp.todayDateOnly();
    const todayKey = OPVApp.formatISODate(today);
    const log = getReminderLog();

    children.forEach((child) => {
      OPVApp.getDoseMeta(child).forEach((dose) => {
        if (dose.completed) {
          return;
        }

        const daysRemaining = OPVApp.daysBetween(today, dose.dueDate);
        if (![4, 3, 1].includes(daysRemaining)) {
          return;
        }

        const reminderKey = `${child.id}_${dose.key}_${daysRemaining}`;
        if (!shouldSendReminder(log, todayKey, reminderKey)) {
          return;
        }

        sendReminderNotification(child.name, dose.label, daysRemaining);
        markReminderSent(log, todayKey, reminderKey);
      });
    });

    saveReminderLog(log);
  }

  function initReminders() {
    OPVApp.requestNotificationPermissionOnce();
    checkAndSendReminders();
    window.setInterval(checkAndSendReminders, 6 * 60 * 60 * 1000);
  }

  document.addEventListener("DOMContentLoaded", initReminders);
})();