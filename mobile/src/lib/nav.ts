import { createNavigationContainerRef, StackActions } from "@react-navigation/native";

import type { RootStackParamList } from "../navigation/types";

/** Lets code outside screens (sign-in steps, notification taps) navigate. */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

type Args<K extends keyof RootStackParamList> = undefined extends RootStackParamList[K]
  ? [screen: K, params?: RootStackParamList[K]]
  : [screen: K, params: RootStackParamList[K]];

export function go<K extends keyof RootStackParamList>(...args: Args<K>) {
  if (!navigationRef.isReady()) return;
  (navigationRef.navigate as (...a: unknown[]) => void)(...args);
}

export function replaceWith<K extends keyof RootStackParamList>(...args: Args<K>) {
  if (!navigationRef.isReady()) return;
  navigationRef.dispatch(StackActions.replace(args[0], args[1] as object | undefined));
}
