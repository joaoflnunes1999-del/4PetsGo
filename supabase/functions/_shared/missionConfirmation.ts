// Sends the mission confirmation e-mail to both parties (founder's request, 09/12/2026), called by the Stripe webhook
// once the payment has confirmed the mission (`stripe_mark_paid` answers 'confirmed' only once per mission). Counted
// against the Resend budget of the Owner who paid. A failed e-mail never fails the payment: it is logged.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

import { missionEmail, type MissionDetails } from './missionEmail.ts';
import { sendMail } from './resend.ts';

export async function sendMissionConfirmation(admin: SupabaseClient, missionId: string): Promise<void> {
  const { data, error } = await admin.rpc('mission_confirmation_details', { p_mission_id: missionId });
  if (error) return console.error('mission confirmation details', missionId, error.message);
  const d = data as MissionDetails;
  const { error: budget } = await admin.rpc('consume_api_budget', { p_api: 'resend', p_member: d.owner_id, p_units: 2 });
  if (budget) return console.error('mission confirmation e-mail: budget', missionId, budget.message);
  for (const to of ['owner', 'sitter'] as const) {
    const mail = missionEmail(d, to);
    if (!mail) continue;
    try {
      await sendMail(mail.to, mail, `mission-confirmed-${missionId}-${to}`);
    } catch (e) {
      console.error('mission confirmation e-mail', missionId, to, String(e));
    }
  }
}
