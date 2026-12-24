import { App } from '@capacitor/app';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Capacitor } from '@capacitor/core';
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithCredential,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { initializeApp } from 'firebase/app';
import { LocalNotifications } from '@capacitor/local-notifications';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const hasFirebaseConfig = Object.values(firebaseConfig).every(Boolean);
const auth = hasFirebaseConfig ? getAuth(initializeApp(firebaseConfig)) : null;
let googleSignInInitialization;

function requireAuth() {
  if (!auth) {
    const error = new Error('Firebase is not configured.');
    error.code = 'active-mind/not-configured';
    throw error;
  }
  return auth;
}

window.ActiveMindAuth = {
  configured: hasFirebaseConfig,
  async createAccount(email, password, displayName) {
    const credential = await createUserWithEmailAndPassword(requireAuth(), email, password);
    await updateProfile(credential.user, { displayName });
    return credential.user;
  },
  async signIn(email, password) {
    const credential = await signInWithEmailAndPassword(requireAuth(), email, password);
    return credential.user;
  },
  async sendPasswordResetEmail(email) {
    await sendPasswordResetEmail(requireAuth(), email);
  },
  async googleSignIn() {
    const provider = new GoogleAuthProvider();
    if (!Capacitor.isNativePlatform()) {
      const credential = await signInWithPopup(requireAuth(), provider);
      return credential.user;
    }

    const clientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;
    if (!clientId) {
      const error = new Error('Google sign-in is not configured for this Android build.');
      error.code = 'active-mind/google-not-configured';
      throw error;
    }
    if (!googleSignInInitialization) {
      googleSignInInitialization = GoogleSignIn.initialize({ clientId });
    }
    await googleSignInInitialization;

    const result = await GoogleSignIn.signIn();
    const firebaseCredential = GoogleAuthProvider.credential(result.idToken);
    const credential = await signInWithCredential(requireAuth(), firebaseCredential);
    return credential.user;
  },
  async signOut() {
    await signOut(requireAuth());
  },
};

if (auth) {
  onAuthStateChanged(auth, user => {
    if (window.activeMindAuthStateChanged) window.activeMindAuthStateChanged(user);
  });
} else if (window.activeMindAuthStateChanged) {
  window.activeMindAuthStateChanged(null);
}

window.AndroidTTS = {
  speak(text) {
    return TextToSpeech.speak({ text, lang: 'en-US', rate: 0.92 });
  },
};

const TIMER_CHANNEL = 'activemind-timer-alerts';
const REMINDER_CHANNEL = 'activemind-daily-reminder';
const REMINDER_ID = 51999;
let channelSetup;
let activeTimer = null;

async function ensureNotifications() {
  if (!Capacitor.isNativePlatform()) throw new Error('Notifications are available in the installed app.');
  if (!channelSetup) {
    channelSetup = Promise.all([
      LocalNotifications.createChannel({
        id: TIMER_CHANNEL,
        name: 'Timer alerts',
        description: 'Sound and vibration when an activity timer ends.',
        importance: 4,
        sound: 'activemind_alarm.wav',
        vibration: true,
      }),
      LocalNotifications.createChannel({
        id: REMINDER_CHANNEL,
        name: 'Daily reminder',
        description: 'Your daily ActiveMind exercise reminder.',
        importance: 3,
        sound: 'activemind_alarm.wav',
        vibration: true,
      }),
    ]);
  }
  await channelSetup;
  let permission = await LocalNotifications.checkPermissions();
  if (permission.display !== 'granted') permission = await LocalNotifications.requestPermissions();
  if (permission.display !== 'granted') throw new Error('Allow notifications in Android settings to receive alerts.');
}

async function cancelNotification(id) {
  await LocalNotifications.cancel({ notifications: [{ id }] });
}

async function scheduleActiveTimer() {
  if (!activeTimer || !document.hidden) return;
  await ensureNotifications();
  await cancelNotification(activeTimer.id);
  const result = await LocalNotifications.schedule({
    notifications: [{
      id: activeTimer.id,
      title: 'ActiveMind timer',
      body: 'Time is up. Well done!',
      channelId: TIMER_CHANNEL,
      schedule: { at: new Date(activeTimer.dueAt), allowWhileIdle: true },
      isExactNotification: activeTimer.exactAlarm,
      autoCancel: true,
    }],
  });
  if (result.warning && window.toast) {
    window.toast('Allow Alarms & reminders for the most reliable background timer alerts.');
  }
}

window.ActiveMindNative = {
  isNative: Capacitor.isNativePlatform(),
  async startTimer(id, remainingMs) {
    activeTimer = { id, dueAt: Date.now() + remainingMs, exactAlarm: true };
    await ensureNotifications();
    if (Capacitor.getPlatform() === 'android') {
      let setting = await LocalNotifications.checkExactNotificationSetting();
      if (setting.exact_alarm !== 'granted') setting = await LocalNotifications.changeExactNotificationSetting();
      activeTimer.exactAlarm = setting.exact_alarm === 'granted';
      if (!activeTimer.exactAlarm && window.toast) {
        window.toast('Background timer alerts may be delayed without Alarms & reminders permission.');
      }
    }
    await scheduleActiveTimer();
  },
  async stopTimer(id) {
    if (activeTimer && activeTimer.id === id) activeTimer = null;
    await cancelNotification(id);
  },
  async stopAllTimers() {
    activeTimer = null;
    await LocalNotifications.cancel({
      notifications: [{ id: 51001 }, { id: 51002 }, { id: 51003 }],
    });
  },
  async setDailyReminder(enabled) {
    if (!enabled) {
      await cancelNotification(REMINDER_ID);
      return;
    }
    await ensureNotifications();
    await LocalNotifications.schedule({
      notifications: [{
        id: REMINDER_ID,
        title: 'A little ActiveMind time?',
        body: 'Your gentle daily activities are ready when you are.',
        channelId: REMINDER_CHANNEL,
        schedule: { on: { hour: 9, minute: 0 } },
        isExactNotification: false,
        autoCancel: true,
      }],
    });
  },
};

document.addEventListener('visibilitychange', () => {
  if (!activeTimer) return;
  if (document.hidden) {
    scheduleActiveTimer().catch(error => {
      if (window.toast) window.toast(error.message || 'Background timer alert could not be scheduled.');
    });
  } else {
    cancelNotification(activeTimer.id).catch(error => {
      if (window.toast) window.toast(error.message || 'Could not cancel the background timer alert.');
    });
  }
});

if (Capacitor.isNativePlatform()) {
  App.addListener('backButton', () => {
    if (!window.amBack()) App.exitApp();
  });
}
