/** An error whose message is written for the customer or admin to read. */
export class UserError extends Error {}

export type FormState = { ok?: boolean; error?: string; message?: string };

/** Runs an action and turns expected problems into a message for the form. */
export async function attempt(run: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await run()) ?? { ok: true };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}
