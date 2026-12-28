/**
 * In-App Notification Service
 * Routes alerts through visible, in-app toast banners instead of native browser Notification popups.
 */

const dispatchToast = (message, kind = 'info', duration = 4000) => {
  if (typeof window === 'undefined' || !message) return
  window.dispatchEvent(new CustomEvent('sms:toast', { detail: { message: String(message), kind, duration } }))
}

export const isNotificationSupported = () => true

export const getNotificationPermission = () => 'granted'

export const requestNotificationPermission = async () => {
  dispatchToast('In-app notifications are enabled inside the application.', 'success')
  return 'granted'
}

export const sendInAppNotification = (title, options = {}) => {
  const text = options.body ? `${title} — ${options.body}` : title
  dispatchToast(text, options.kind || 'info', options.duration || 4500)
  return { title, ...options }
}

// Backward-compatible alias that displays in-app toast notifications instead of native browser popups.
export const sendBrowserNotification = sendInAppNotification

export default {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  sendInAppNotification,
  sendBrowserNotification,
}
