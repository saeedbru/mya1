import { apiFetch } from '@/utils/api';

export interface PushSubscriptionJSON {
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface VapidPublicKeyResponse {
  publicKey: string | null;
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window;
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

export async function subscribeToPushNotifications(): Promise<PushSubscriptionJSON> {
  if (!isPushSupported()) {
    throw new Error('push_not_supported');
  }

  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  const existingSubscription = await registration.pushManager.getSubscription();
  if (existingSubscription) {
    return existingSubscription.toJSON() as PushSubscriptionJSON;
  }

  const vapidResponse = await apiFetch('/push/vapid-public-key');
  if (!vapidResponse.ok) {
    const text = await vapidResponse.text();
    throw new Error(text || 'Failed to fetch VAPID public key');
  }
  const { publicKey } = (await vapidResponse.json()) as VapidPublicKeyResponse;

  if (!publicKey) {
    throw new Error('push_vapid_key_missing');
  }

  const applicationServerKey = base64UrlToUint8Array(publicKey);

  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'NotAllowedError') {
      throw new Error('push_permission_denied');
    }
    throw new Error('push_subscribe_failed');
  }

  const subscriptionJson = subscription.toJSON() as PushSubscriptionJSON;
  const subscribeResponse = await apiFetch('/push/subscriptions', {
    method: 'POST',
    body: JSON.stringify(subscriptionJson),
  });

  if (!subscribeResponse.ok) {
    await subscription.unsubscribe();
    const text = await subscribeResponse.text();
    throw new Error(text || 'push_subscribe_failed');
  }

  return subscriptionJson;
}

export async function unsubscribeFromPushNotifications(): Promise<void> {
  if (!isPushSupported()) return;

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();

  if (!subscription) return;

  const endpoint = subscription.endpoint;

  const deleteResponse = await apiFetch('/push/subscriptions', {
    method: 'DELETE',
    body: JSON.stringify({ endpoint }),
  });

  if (!deleteResponse.ok) {
    const text = await deleteResponse.text();
    throw new Error(text || 'push_unsubscribe_failed');
  }

  await subscription.unsubscribe();
}