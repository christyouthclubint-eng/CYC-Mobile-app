
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import {
  GoogleSignin,
  statusCodes,
} from "@react-native-google-signin/google-signin";

import { Txt } from "./Txt";
import { useTheme } from "../theme/ThemeContext";

WebBrowser.maybeCompleteAuthSession();

const IDS = {
  webClientId:
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  iosClientId:
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
  androidClientId:
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || undefined,
};

export const googleConfigured = Boolean(
  Platform.select({
    web: IDS.webClientId,
    ios: IDS.iosClientId && IDS.webClientId,
    android: IDS.androidClientId && IDS.webClientId,
  })
);

type Props = {
  label?: string;
  onIdToken: (idToken: string) => Promise<void> | void;
  onError?: (message: string) => void;
  disabled?: boolean;
};

function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      accessibilityElementsHidden
    >
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

function GoogleButtonUI({
  label,
  busy,
  disabled,
  onPress,
  ready = true,
}: {
  label: string;
  busy: boolean;
  disabled?: boolean;
  ready?: boolean;
  onPress: () => void;
}) {
  const { p } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!ready || busy || disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 50,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: p.border,
        backgroundColor: pressed ? p.surfaceAlt : p.surface,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        opacity: !ready || disabled ? 0.5 : 1,
      })}
    >
      {busy ? <ActivityIndicator color={p.text} /> : <GoogleG />}
      <Txt size={14} weight="semibold">
        {label}
      </Txt>
    </Pressable>
  );
}

/**
 * Web authentication continues to use Expo Auth Session.
 */
function WebGoogleButton({
  label = "Continue with Google",
  onIdToken,
  onError,
  disabled,
}: Props) {
  const [busy, setBusy] = useState(false);

  const [request, , promptAsync] =
    Google.useIdTokenAuthRequest({
      clientId: IDS.webClientId,
      webClientId: IDS.webClientId,
      selectAccount: true,
    });

  const start = async () => {
    setBusy(true);

    try {
      const result = await promptAsync();

      if (result.type === "success" && result.params.id_token) {
        await onIdToken(result.params.id_token);
      } else if (result.type === "error") {
        onError?.("Google sign-in didn't work. Please try again.");
      }
    } catch {
      onError?.("Google sign-in didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <GoogleButtonUI
      label={label}
      busy={busy}
      disabled={disabled}
      ready={Boolean(request)}
      onPress={start}
    />
  );
}

/**
 * Native Android and iOS authentication.
 */
function NativeGoogleButton({
  label = "Continue with Google",
  onIdToken,
  onError,
  disabled,
}: Props) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      GoogleSignin.configure({
        webClientId: IDS.webClientId,
        iosClientId: IDS.iosClientId,
        offlineAccess: false,
      });
    } catch {
      onError?.("Google sign-in could not be initialized.");
    }
  }, [onError]);

  const start = async () => {
    setBusy(true);

    try {
      if (Platform.OS === "android") {
        await GoogleSignin.hasPlayServices({
          showPlayServicesUpdateDialog: true,
        });
      }

      const response = await GoogleSignin.signIn();

      if (response.type === "cancelled") {
        return;
      }

      const idToken = response.data.idToken;

      if (!idToken) {
        onError?.(
          "Google did not return an ID token. Please try again."
        );
        return;
      }

      await onIdToken(idToken);
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : undefined;

      if (code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      }

      if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        onError?.(
          "Google Play Services is unavailable. Please update it and try again."
        );
        return;
      }

      onError?.("Google sign-in didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <GoogleButtonUI
      label={label}
      busy={busy}
      disabled={disabled}
      onPress={start}
      />
  );
}

/**
 * Platform-aware Google sign-in button.
 */
export function GoogleButton(props: Props) {
  if (!googleConfigured) return null;

  if (Platform.OS === "web") {
    return <WebGoogleButton {...props} />;
  }

  return <NativeGoogleButton {...props} />;
}

/** "or" between Google and the email form. */
export function OrDivider() {
  const { p } = useTheme();

  if (!googleConfigured) return null;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginVertical: 16,
      }}
    >
      <View
        style={{
          flex: 1,
          height: 1,
          backgroundColor: p.border,
        }}
      />
      <Txt size={12} color={p.muted}>
        or
      </Txt>
      <View
        style={{
          flex: 1,
          height: 1,
          backgroundColor: p.border,
        }}
      />
    </View>
  );
}
