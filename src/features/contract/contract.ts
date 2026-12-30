/**
 * Contrat de garde 4PetsGo (founder's decisions of 04/12/2026). In a paid mission, the Owner gets a printable PDF
 * pre-filled with everything 4PetsGo knows about both members and the mission: names and usernames, the Owner's
 * address, the Pet Sitter's town and home, the animals (breed, sex, weight, identification number), the dates, the
 * price, the care instructions and both parties' commitments. Never a phone number or an e-mail address. What the app
 * does not know stays as lines to fill in by hand; the Owner may also fill it in the app first (hand-over time, items,
 * instructions, insurance). It prints in two copies, one for each member, to sign on paper. Pure and tested.
 */
import type { ServiceType } from '@/domain/types';
import { palette } from '@/theme/tokens';

export type Equipment = { name: string; qty: number };
export type Insurance = { insurer: string; policy?: string };

/** What the Owner fills in the app before printing (kept on their device). */
export type ContractDraft = {
  handoverWindow?: string;
  equipment: Equipment[];
  instructions?: string;
  ownerInsurance?: Insurance;
  sitterInsurance?: Insurance;
  sitterAddress?: string;
};

export const HANDOVER_WINDOWS = ['08-10', '10-12', '12-14', '14-16', '16-18', '18-20', '20-22'] as const;
export const EQUIPMENT_SUGGESTIONS = ['Panier', 'Croquettes', 'Gamelles', 'Laisse', 'Harnais', 'Jouet', 'Médicaments', 'Carnet de santé'];
export const MAX_EQUIPMENT = 20;
/** Lines of the items table on paper, filled or not (the rest is written by hand). */
export const EQUIPMENT_LINES = 6;

/** "18-20" → "18 h – 20 h". */
export function handoverLabel(w?: string): string | undefined {
  const m = /^(\d{2})-(\d{2})$/.exec(w ?? '');
  return m ? `${Number(m[1])} h – ${Number(m[2])} h` : undefined;
}

/** Items: trimmed names (60 characters), 1 to 99 each, 20 at most, empty ones dropped. */
export function cleanEquipment(list: Equipment[]): Equipment[] {
  return list
    .map((e) => ({ name: e.name.replace(/\s+/g, ' ').trim().slice(0, 60), qty: Math.min(99, Math.max(1, Math.round(Number(e.qty) || 1))) }))
    .filter((e) => e.name)
    .slice(0, MAX_EQUIPMENT);
}

/** An insurance only when its insurer is named (the policy number is optional). */
export function cleanInsurance(insurer?: string, policy?: string): Insurance | undefined {
  const name = (insurer ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!name) return undefined;
  const number = (policy ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return number ? { insurer: name, policy: number } : { insurer: name };
}

/** No phone number or e-mail address in the contract (founder's rule): removed from any free text. */
export function withoutContacts(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '…')
    .replace(/(\+|00)?\d[\d\s().-]{7,}\d/g, '…')
    .trim();
}

/** Each party's commitments, written by 4PetsGo (the same for every mission of a service). */
export function pledges(service: ServiceType): { sitter: string[]; owner: string[] } {
  const atHome = service === 'boarding';
  return {
    sitter: [
      'Prendre soin de l’animal en suivant sa fiche de soins et les consignes du propriétaire.',
      'Prévenir le propriétaire dans le chat au moindre souci, et envoyer des nouvelles et des photos.',
      ...(atHome ? ['Accueillir l’animal dans un logement sûr, sans risque de fugue ni de blessure.'] : []),
      'Rendre l’animal et le matériel confié à la fin de la mission.',
    ],
    owner: [
      'Confier un animal sociable, en bonne santé, à jour de ses vaccins et de ses traitements antiparasitaires.',
      'Indiquer dans la fiche de soins sa santé, ses traitements et son caractère.',
      atHome ? 'Venir chercher l’animal à la date prévue, ou prévenir dans le chat.' : 'Laisser l’accès prévu au Pet Sitter, ou prévenir dans le chat.',
    ],
  };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Everything the contract shows, already worded (in French: `t` translates each sentence for the reader). */
export type ContractDoc = {
  missionId: string;
  createdOn: string;
  owner: { name: string; address?: string };
  sitter: { name: string; place?: string; level?: string; home?: string; address?: string };
  pets: { name: string; details: string; id?: string }[];
  start: string;
  end: string;
  service: string;
  handover?: string;
  pledges: { sitter: string[]; owner: string[] };
  instructions: string[];
  equipment: Equipment[];
  price: { label: string; amount: string }[];
  insurance: { owner?: Insurance; sitter?: Insurance };
};

/**
 * The contract as a printable page in two copies (« Exemplaire du propriétaire », « Exemplaire du Pet Sitter »), A4,
 * each on its own pages, with lines to fill by hand and a signature box for both members. 4PetsGo's own design.
 */
export function contractHtml(d: ContractDoc, t: (fr: string) => string): string {
  const x = (fr: string) => esc(t(fr));
  const blank = '<span class="blank"></span>';
  const val = (v?: string) => (v ? esc(v) : blank);
  const ins = (i?: Insurance) =>
    i ? esc([i.insurer, i.policy].filter(Boolean).join(' · ')) : `${x('Assureur')} : ${blank}<br>${x('N° de contrat')} : ${blank}`;
  const items = [...d.equipment, ...Array.from({ length: Math.max(0, EQUIPMENT_LINES - d.equipment.length) }, () => undefined)];
  // Founder's request (04/12/2026): lines to write by hand the full name, the phone number and the address of both
  // members. The app never prints a phone number: that line is always left blank.
  const handLines = (address?: string, town?: string) =>
    `<span class="hand">${x('Nom complet')} : ${blank}</span><span class="hand">${x('Téléphone')} : ${blank}</span>` +
    `<span class="hand">${x('Adresse')} : ${address ? esc(address) : blank}</span>` +
    (address ? '' : `<span class="hand">${town ? `${esc(town)} ` : ''}${blank}</span>`);
  const copy = (label: string) => `<section class="copy">
<header class="head"><div><div class="brand">4PetsGo</div><h1>${x('Contrat de garde')}</h1><div class="copyLabel">${x(label)}</div></div><div class="ref">${x('Mission')} ${esc(d.missionId)}<br>${esc(t(d.createdOn))}</div></header>
<h2>${x('Les deux membres')}</h2>
<div class="two"><div class="box"><small>${x('Propriétaire')}</small><b>${esc(d.owner.name)}</b>${handLines(d.owner.address)}</div>
<div class="box"><small>${x('Pet Sitter')}</small><b>${esc(d.sitter.name)}</b>${d.sitter.level ? `<span>${esc(t(d.sitter.level))}</span>` : ''}${handLines(d.sitter.address, d.sitter.place)}${d.sitter.home ? `<span>${esc(t(d.sitter.home))}</span>` : ''}</div></div>
<h2>${x('Les animaux confiés')}</h2>
${d.pets.map((p) => `<div class="box"><b>${esc(p.name)}</b><span>${esc(p.details)}</span><span>${x('N° d’identification (puce ou tatouage)')} : ${val(p.id)}</span></div>`).join('')}
<h2>${x('Dates et remise')}</h2>
<div class="four"><div class="box"><small>${x('Début')}</small><b>${esc(t(d.start))}</b></div><div class="box"><small>${x('Fin')}</small><b>${esc(t(d.end))}</b></div><div class="box"><small>${x('Service')}</small><b>${esc(t(d.service))}</b></div><div class="box"><small>${x('Heure de remise')}</small><b>${val(d.handover)}</b></div></div>
<div class="two"><div><h2>${x('Le Pet Sitter s’engage à')}</h2><ul>${d.pledges.sitter.map((s) => `<li>${x(s)}</li>`).join('')}</ul></div><div><h2>${x('Le propriétaire s’engage à')}</h2><ul>${d.pledges.owner.map((s) => `<li>${x(s)}</li>`).join('')}</ul></div></div>
<h2>${x('Consignes du propriétaire')}</h2>
<div class="box lines">${d.instructions.length ? d.instructions.map((s) => `<p>${esc(s)}</p>`).join('') : ''}<p>${blank}</p><p>${blank}</p></div>
<h2>${x('Matériel confié')}</h2>
<table><tr><th>${x('Objet')}</th><th>${x('Quantité')}</th><th>${x('Rendu')}</th></tr>${items.map((e) => `<tr><td>${e ? esc(e.name) : ''}</td><td>${e ? e.qty : ''}</td><td>☐</td></tr>`).join('')}</table>
<h2>${x('Prix et paiement')}</h2>
<div class="box price">${d.price.map((p) => `${x(p.label)} : <b>${esc(p.amount)}</b>`).join('<br>')}<small>${x('Payé par l’intermédiaire de 4PetsGo. Aucun paiement en dehors de l’app.')}</small></div>
<h2>${x('Assurance responsabilité civile (facultative)')}</h2>
<div class="two"><div class="box"><small>${x('Pet Sitter')}</small>${ins(d.insurance.sitter)}</div><div class="box"><small>${x('Propriétaire')}</small>${ins(d.insurance.owner)}</div></div>
<h2>${x('Signatures')}</h2>
<p class="note">${x('Fait en deux exemplaires, un pour chaque membre.')} ${x('À')} ${blank} ${x('le')} ${blank}</p>
<div class="two"><div class="sign"><small>${x('Le propriétaire')} · ${esc(d.owner.name)}</small><span>${x('Lu et approuvé, signature')}</span></div><div class="sign"><small>${x('Le Pet Sitter')} · ${esc(d.sitter.name)}</small><span>${x('Lu et approuvé, signature')}</span></div></div>
<p class="foot">${x('Contrat établi par 4PetsGo à partir de la mission. Les conditions d’utilisation de 4PetsGo s’appliquent (annulation, remboursement, avis). En cas de souci pendant la garde, écrivez dans le chat de la mission.')}</p>
</section>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${x('Contrat de garde')} ${esc(d.missionId)}</title><style>
@page{size:A4;margin:14mm}
body{font:12px/1.45 -apple-system,'Inter',Helvetica,Arial,sans-serif;color:${palette.ink[900]};margin:0;background:#fff}
.copy{page-break-after:always;break-after:page}.copy:last-child{page-break-after:auto;break-after:auto}
.head{background:${palette.green[700]};color:${palette.ink[25]};border-radius:12px;padding:14px 18px;display:flex;justify-content:space-between;align-items:flex-end;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.head h1{margin:2px 0;font-size:22px}.brand{font-weight:800;font-size:12px}.copyLabel{display:inline-block;background:#EFA43A;color:#3a2507;border-radius:999px;padding:2px 10px;font-weight:700;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ref{text-align:right;font-size:11px;opacity:.9}
h2{font-size:12.5px;color:${palette.green[700]};margin:12px 0 5px;break-after:avoid}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.four{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.box{border:1px solid ${palette.green[100]};border-radius:10px;padding:7px 10px;display:flex;flex-direction:column;gap:2px;margin-bottom:6px;break-inside:avoid}
small{color:${palette.ink[500]}}ul{margin:0;padding-left:16px}li{margin-bottom:2px}
.blank{display:inline-block;min-width:150px;border-bottom:1px solid ${palette.ink[400]};height:12px;vertical-align:bottom}
.lines p{margin:2px 0}.lines .blank{width:100%}
.hand{display:flex;gap:4px;align-items:flex-end;margin-top:5px;white-space:nowrap}.hand .blank{flex:1;min-width:0}
table{width:100%;border-collapse:collapse;font-size:12px}td,th{text-align:left;padding:5px 6px;border-bottom:1px solid ${palette.green[100]};height:16px}th{color:${palette.ink[500]};font-weight:600}
.price{background:${palette.cream};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sign{border:1.5px dashed ${palette.green[700]};border-radius:10px;padding:8px 10px;height:84px;display:flex;flex-direction:column;justify-content:space-between}
.sign span{color:${palette.ink[500]};font-size:11px}.note{margin:0 0 8px}
.foot{font-size:10px;color:${palette.ink[500]};border-top:1px solid ${palette.green[100]};padding-top:6px;margin-top:10px}
</style></head><body>${copy('Exemplaire du propriétaire')}${copy('Exemplaire du Pet Sitter')}</body></html>`;
}
