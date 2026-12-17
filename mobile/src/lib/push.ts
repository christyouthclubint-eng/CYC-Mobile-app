
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { api } from "./api";

let registeredToken: string | null = null;

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

/**
 * Requests notification permission, obtains an Expo push token,
 * and registers the device with the CYC backend.
 */
export async function registerPush(): Promise<void> {
  console.info("[push] Registration started", {
    platform: Platform.OS,
    physicalDevice: Device.isDevice,
  });

  if (Platform.OS === "web" || !Device.isDevice) {
    console.info("[push] Skipped: web or simulator");
    return;
  }

  const projectId =
    (Constants.expoConfig?.extra as
      | { eas?: { projectId?: string } }
      | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;

  console.info("[push] EAS project ID available:", Boolean(projectId));

  if (!projectId) {
    console.warn("[push] Registration stopped: missing EAS project ID");
    return;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "CYC",
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();

  console.info("[push] Current permission status:", status);

  if (status !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }

  console.info("[push] Final permission status:", status);

  if (status !== "granted") {
    console.warn("[push] Registration stopped: permission not granted");
    return;
  }

  console.info("[push] Requesting Expo push token");

  const { data: token } = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  console.info("[push] Expo token received:", Boolean(token));

  await api("/notifications/devices", {
    method: "POST",
    body: {
      token,
      platform: Platform.OS === "ios" ? "ios" : "android",
      app_version: Constants.expoConfig?.version,
    },
  });

  console.info("[push] Device successfully registered with CYC backend");

  registeredToken = token;
}

/**
 * Removes this device's push token from the CYC backend.
 */
export async function unregisterPush(): Promise<void> {
  if (!registeredToken) {
    console.info("[push] No locally registered token to unregister");
    return;
  }

  await api("/notifications/devices", {
    method: "DELETE",
    query: { token: registeredToken },
  });

  registeredToken = null;

  console.info("[push] Device unregistered successfully");
}
