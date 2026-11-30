import type { SignInStep } from "./auth";
import { go, replaceWith } from "./nav";

/** Move on after a sign-in call. "done" needs nothing: the navigator
 * switches to the app as soon as the account loads. */
export function goToStep(step: SignInStep, replace = false) {
  const move = replace ? replaceWith : go;
  if (step.kind === "verify") move("VerifyEmail", { email: step.email });
  else if (step.kind === "mfa") move("TwoStep", { token: step.mfaToken });
  else if (step.kind === "mfaSetup") move("TwoStep", { token: step.mfaToken, setup: true });
}
