/**
 * Phase 1 end-to-end flow on Expo Web (fallback when no Mac/iOS simulator is available).
 * Usage: EXPO_OFFLINE=1 npx expo start --web --port 8081  then
 *        node e2e/phase1-web.mjs <fixturesDir> <screenshotsDir>
 * The reference test on iOS is done with Argent (see CLAUDE.md).
 */
import { createRequire } from 'node:module';

// Uses the globally installed Playwright (require resolves via NODE_PATH, ESM imports do not).
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';

const [fixtures, shots] = process.argv.slice(2);
const BASE = process.env.BASE_URL ?? 'http://localhost:8081';
const errors = [];
let dropoff = '';
let pickup = '';
let pickupQr = '';
const browser = await chromium.launch();
// A French device: the app follows the device language (French, Portuguese, English, Spanish, German, Dutch).
const page = await browser.newPage({ locale: 'fr-FR', viewport: { width: 390, height: Number(process.env.SHOT_H || 844) }, deviceScaleFactor: Number(process.env.SHOT_DPR || 1) });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
// Address directories go through 4petsgo.com (/api/geo, the Worker of scripts/deploy-cloudflare-kv.mjs); here the
// test does the Worker's job, so the local app is tested before a publication.
await page.route('https://4petsgo.com/api/geo?**', async (route) => {
  const upstream = new URL(route.request().url()).searchParams.get('u');
  const res = await route.fetch({ url: upstream }).catch(() => undefined);
  if (!res) return route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"unavailable"}' });
  await route.fulfill({ status: res.ok() ? 200 : 502, contentType: 'application/json', body: await res.body(), headers: { 'access-control-allow-origin': '*' } });
});
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));

const id = (t) => page.getByTestId(t);
// A continue button with an answer missing (01/01/2027): it looks inactive and answers by showing the field.
const blocked = async (t) => (await id(t).getAttribute('data-missing')) === 'true';
// « Supprimer » must be held 1.4 s (HoldToConfirm): press, wait, release.
const hold = async (loc) => {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1700);
  await page.mouse.up();
  await page.waitForTimeout(600);
};
let n = 0;
const shot = async (name) => page.screenshot({ path: path.join(shots, `${String(++n).padStart(2, '0')}-${name}.png`) });
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (e) {
    console.log(`✗ ${name}: ${e.message.split('\n')[0]}`);
    await shot(`FAIL-${name.replace(/\W+/g, '-')}`);
    throw e;
  }
};

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (k) => {
  const d = new Date();
  d.setDate(d.getDate() + k);
  return iso(d);
};
/** Opens a date field's calendar and picks a stay (first then last day), turning months as needed. */
async function pickRange(fieldId, start, end) {
  await id(fieldId).click();
  for (const day of [start, end]) {
    for (let i = 0; i < 14 && !(await id(`calendar-day-${day}`).count()); i++) await id('calendar-next').click();
    await id(`calendar-day-${day}`).click();
  }
  await id('calendar-apply').click();
  await id('calendar-apply').waitFor({ state: 'detached' });
}

try {
  await step('visitor search from the site form: cards near the place, no account, no level', async () => {
    await page.goto(`${BASE}/pet-sitters?lang=fr&service=boarding&cp=75011`);
    await page.getByText(/^près de 75011 Paris/).waitFor({ timeout: 30000 });
    const cards = page.locator('[data-testid^=public-card-]');
    if (!(await cards.count())) throw new Error('no visitor card near Paris');
    if (await page.getByText(/Paw Points|Beginner|Expert|Master/).count()) throw new Error('a level is shown to visitors');
    await shot('visitor-search');
    // The site's island: language globe (7 languages) and « Me connecter ».
    await id('island-lang').click();
    await id('island-lang-pt').waitFor();
    await id('island-lang').click();
    await id('island-lang-menu').waitFor({ state: 'detached' });
    await id('island-signin').waitFor();
    // Scrolling down folds the island (logo, globe, buttons), scrolling back up opens it, like on the site.
    await page.mouse.move(195, 500);
    for (let i = 0; i < 8; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(60);
    }
    await id('site-island-compact').waitFor();
    await shot('visitor-island-compact');
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, -40);
      await page.waitForTimeout(60);
    }
    await id('site-island').waitFor();
    await page.mouse.wheel(0, -2000);
    await cards.first().click();
    await id('public-sheet-signup').waitFor();
    await page.mouse.click(195, 120); // outside the sheet
    await id('public-sheet-signup').waitFor({ state: 'detached' });
    // « Me connecter » in the sheet: the sheet goes away with the page change, then back to the visitor page.
    await cards.first().click();
    await id('public-sheet-signin').click();
    await page.waitForURL(/\/welcome/);
    await id('public-sheet-signin').waitFor({ state: 'detached' });
    await page.goBack();
    await page.getByText(/^près de 75011 Paris/).waitFor();
    // From the site's address (30/12/2026): a rounded position and the place's name, never the street.
    await page.goto(`${BASE}/pet-sitters?lang=fr&service=boarding&near=48.86,2.31&place=75007%20Paris`);
    await page.getByText(/^près de 75007 Paris/).waitFor({ timeout: 30000 });
    await id('address-chosen').waitFor();
    // The page's own address field (the sign-up's): a postal code alone searches again.
    await id('address-change').click();
    await id('address-postal').fill('74580');
    await id('address-save').click();
    await page.getByText(/^près de 74580/).waitFor({ timeout: 30000 });
    // A wrong postal code from a link is told.
    await page.goto(`${BASE}/pet-sitters?lang=fr&cp=1`);
    await id('public-postal-error').waitFor();
  });
  await page.goto(BASE);
  await step('intro felt story before sign-in', async () => {
    // Five felt pages since 22/12/2026: one owner, one Pet Sitter and their dog, in story order.
    const keys = ['home', 'leaving', 'search', 'walk', 'choose'];
    await id('intro-page-home').waitFor();
    for (const [i, key] of keys.entries()) {
      await page.waitForTimeout(1200); // push-in and the example window
      await id('intro-chapter').and(page.locator(`[aria-label*="${i + 1} sur 5"]`)).waitFor();
      await shot(`intro-${key}`);
      if (i < keys.length - 1) await id('intro-next').click();
    }
    if (await id('intro-skip').count()) throw new Error('"Passer" is gone on the last page');
    if (await id('intro-next').count()) throw new Error('the last page ends on the role cards');
    await id('intro-role-sitter').waitFor();
    await id('intro-sign-in').waitFor();
    await id('intro-role-owner').click();
    await id('onboarding-stage-label').last().getByText('Étape 2 sur 8 · Vous').waitFor();
    await page.goto(BASE); // the intro is seen: the app now opens on the entry screen
  });
  await step('welcome screen', async () => {
    await page.getByText('Your Pet, their care, one place!').waitFor();
    await shot('welcome');
    await page.waitForTimeout(1600); // entrance animation: logo, tagline, arc, buttons
    await shot('welcome-animated');
    // Language right on the entry screen: switch to Portuguese and back.
    await id('welcome-language').getByText('FR').waitFor();
    await id('welcome-language').click();
    await id('welcome-language-pt').click();
    await page.getByText('Continuar com e-mail').waitFor();
    await shot('welcome-pt');
    await id('welcome-language').click();
    await id('welcome-language-fr').click();
    await page.getByText('Continuer avec un e-mail').waitFor();
    // The « i » opens the showcase pages again; « Passer » comes back here.
    await id('welcome-discover').click();
    await id('intro-page-home').waitFor();
    await id('intro-skip').click();
    await id('welcome-discover').waitFor();
    await page.waitForTimeout(1200);
    // Sign-in right on the entry screen: Google, or e-mail + password (founder's decision, 01/12/2026).
    await id('welcome-google').waitFor();
    await id('welcome-email').click();
    await id('signin-email').fill('julie@exemple.fr');
    if (!(await id('signin-submit').isDisabled())) throw new Error('sign-in needs a password');
    await id('signin-password').fill('chien2026');
    await id('signin-submit').click();
    await id('signin-error').waitFor(); // no Supabase project in the local demo: clear message, no dead end
    await shot('sign-in');
    await id('signin-forgot').click();
    await id('forgot-email').waitFor();
    await shot('forgot-password');
    await id('welcome-back').click();
    await id('signin-email').waitFor();
    await id('welcome-back').click();
    await id('welcome-start').waitFor();
    await id('welcome-start').click();
  });
  await step('owner onboarding', async () => {
    await id('role-owner').click();
    // Three slides with a progress bar (17/12/2026): first name, account, address; the pet's four follow (7 in all).
    await id('onboarding-stage-label').last().getByText('Étape 2 sur 8 · Vous').waitFor();
    // Slide 1: civility, first name, last name and username (17/12/2026).
    if (!(await blocked('owner-next'))) throw new Error('owner next enabled with an empty first slide');
    await id('owner-civility-mrs').click();
    await id('owner-firstname').fill('Julie');
    await id('owner-lastname').fill('Durand');
    await page.waitForTimeout(300);
    await id('owner-next').click();
    // The account: e-mail + password (confirmed by e-mail when a Supabase project is configured).
    await id('onboarding-stage-label').last().getByText('Étape 3 sur 8 · Votre compte').waitFor();
    await id('owner-email').fill('julie@exemple.fr');
    await id('owner-password').fill('chien');
    await page.getByText('Au moins 8 caractères, dont une lettre et un chiffre').first().waitFor();
    await id('owner-password').fill('chien2026');
    await id('owner-next').click();
    await id('onboarding-stage-label').last().getByText('Étape 4 sur 8 · Votre adresse').waitFor();
    // Sign-up asks for the address (or the location permission) instead of a list of cities.
    await id('address-gps').waitFor();
    // Geolocation in Saint-Julien-en-Genevois (France, on the Geneva border): France and euros, with the real address (bug of 02/12/2026).
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 46.1443, longitude: 6.0817 });
    await id('address-gps').click();
    await id('address-chosen').getByText('France · paiements en €').waitFor({ timeout: 15000 });
    await id('address-chosen').getByText(/Saint-Julien/).waitFor();
    await shot('gps-border-france');
    await id('address-change').click();
    // Address suggestions while typing (official directories of France and Switzerland, founder's request of
    // 02/12/2026): the chosen one gives the exact position, the country and the currency.
    await id('address-street').fill('');
    await id('address-street').pressSequentially('5 Avenue Anatole France Paris', { delay: 30 });
    await id('address-suggestion-0').getByText('75007 Paris', { exact: false }).waitFor({ timeout: 15000 });
    await shot('address-suggestions');
    await id('address-suggestion-0').click();
    await id('address-chosen').getByText('5 Avenue Anatole France, 75007 Paris').waitFor();
    await id('address-chosen').getByText('France · paiements en €').waitFor();
    await id('address-change').click();
    await id('address-street').fill('12 rue des Lilas');
    await id('address-postal').fill('99999');
    await id('address-save').click();
    await page.getByText('Code postal introuvable.').waitFor(); // unknown postal code
    await shot('postal-code');
    await id('address-postal').fill('75011');
    await id('address-save').click();
    await id('address-chosen').getByText('France · paiements en €').waitFor();
    await id('address-chosen').getByText(/75011/).waitFor();
    await shot('owner-onboarding');
    await id('owner-continue').click();
  });
  await step('create pet: species → name and breed → profile (age, weight), one slide each', async () => {
    await id('species-dog').click();
    // One question per slide, continuing the sign-up progress bar (step 6 of 8, after the species). The stack keeps
    // the role screen behind, so the label of this screen is the last one.
    await id('onboarding-stage-label').last().getByText('Étape 6 sur 8 · Son nom').waitFor();
    if (!(await blocked('pet-next'))) throw new Error('a name and a breed are needed to go on');
    await id('pet-name').fill('Pistache');
    if (await page.getByText('Date de naissance').count()) throw new Error('only the age is asked, no birth date');
    await id('pet-breed').click();
    await id('breed-search').fill('golden');
    await id('breed-dog-golden-retriever').click();
    await page.getByText('Cette image sera sa photo de profil par défaut').waitFor();
    await id('pet-next').click();
    await id('pet-age').fill('4');
    await shot('breed-selected');
    if (!(await blocked('pet-create'))) throw new Error('a dog cannot be created without its weight');
    await id('pet-weight').fill('28');
    if (await page.getByText(/tarif|Catégorie/).count()) throw new Error('the weight field must not mention pricing');
    await id('pet-create').click();
  });
  await step('care sheet: three questions, explicit dose, prescription, attestation read to the end, signed', async () => {
    await page.getByText('Les soins de Pistache').first().waitFor();
    if (!(await blocked('care-review'))) throw new Error('the three questions must be answered');
    await id('care-meds-yes').click();
    await id('care-med-0-name').fill('Insuline Caninsulin');
    await id('care-med-0-qty').fill('8 mg');
    await page.getByText('Un nombre plus grand que 0').waitFor();
    await id('care-med-0-qty').fill('8');
    await id('care-med-0-unit-ui').click();
    await id('care-med-0-route-injection').click();
    await id('care-med-0-when').fill('Matin et soir, après le repas');
    await id('care-allergies-no').click();
    await id('care-special-no').click();
    // B7: usual vet, emergency contact and urgent care allowed when the Owner cannot be reached.
    await id('care-vet-name').fill('Clinique des Tilleuls');
    // Care sheet phones carry the country's dialling code (founder's request of 01/01/2027): a Swiss vet, then back to France.
    await id('care-vet-phone-dial').click();
    await id('dial-CH').click();
    await id('dial-CH').waitFor({ state: 'detached' });
    await id('care-vet-phone-dial').getByText('+41').waitFor();
    await id('care-vet-phone').fill('04 50 00 00 00');
    await shot('care-vet-phone-dial');
    await id('care-vet-phone-dial').click();
    await id('dial-FR').click();
    await id('dial-FR').waitFor({ state: 'detached' });
    await id('care-vet-phone-dial').getByText('+33').waitFor();
    // The vet's address suggests full addresses too (founder's request of 01/01/2027); choosing one writes the whole line.
    await id('care-vet-address').pressSequentially('5 Avenue Anatole France Paris', { delay: 30 });
    await id('care-vet-address-suggestion-0').getByText('75007 Paris', { exact: false }).waitFor({ timeout: 15000 });
    await shot('care-vet-address-suggestions');
    await id('care-vet-address-suggestion-0').click();
    if (!/75007 Paris/.test(await id('care-vet-address').inputValue())) throw new Error('vet address not filled from the suggestion');
    await id('care-vet-address-suggestion-0').waitFor({ state: 'detached' });
    await id('care-emergency-name').fill('Marie');
    await id('care-review').waitFor();
    if (!(await blocked('care-review'))) throw new Error('an emergency contact needs a phone');
    if (!/\+33/.test(await id('care-emergency-phone-dial').innerText())) {
      await id('care-emergency-phone-dial').click();
      await id('dial-FR').click();
    }
    await id('care-emergency-phone').fill('06 11 22 33 44');
    await id('care-emergency-limit').fill('300');
    await page.getByText('Les frais vétérinaires restent à votre charge. 4PetsGo ne fournit pas d’assurance.').waitFor();
    // The vet's prescription, as a photo.
    const [rx] = await Promise.all([page.waitForEvent('filechooser'), id('care-file-photo').click()]);
    await rx.setFiles(path.join(fixtures, 'pet1.jpg'));
    await page.getByText(/Photo · \d+ Ko|Photo · [\d,]+ Mo/).waitFor();
    await shot('care-step');
    await id('care-review').click();
    await id('care-attestation').waitFor();
    if (!(await id('care-sign-read').isDisabled())) throw new Error('« Je signe » waits for the end of the attestation');
    await page.getByText('Faites défiler jusqu’en bas pour signer').waitFor();
    await page.waitForTimeout(700);
    await shot('care-attestation');
    await id('care-attestation').evaluate((el) => {
      const box = [el, ...el.querySelectorAll('*')].find((x) => x.scrollHeight > x.clientHeight + 2) ?? el;
      box.scrollTop = box.scrollHeight;
      box.dispatchEvent(new Event('scroll', { bubbles: true }));
    });
    await page.waitForFunction(() => !document.querySelector('[data-testid="care-sign-read"]')?.hasAttribute('aria-disabled') || document.querySelector('[data-testid="care-sign-read"]')?.getAttribute('aria-disabled') === 'false');
    await id('care-sign-read').click();
    await page.getByText('Il est important que cette fiche soit bien remplie pour le bien-être de votre animal.').waitFor();
    await page.getByText('8 UI').first().waitFor();
    await shot('care-confirm');
    await id('care-sign-confirm').click();
    // End of the sign-up: the Owner Club offer (founder's request of 31/12/2026), then the home screen.
    await page.waitForURL(/\/onboarding\/offer/);
    await id('offer-title').getByText('Pistache est inscrit', { exact: false }).waitFor();
    await page.getByText('soit 4,16 € / mois').waitFor();
    await page.getByText('49,90 € pour un an · résiliable à tout moment').waitFor();
    await shot('offer-owner');
    await id('offer-plan-monthly').click();
    await page.getByText('9,90 € par mois · résiliable à tout moment').waitFor();
    await id('offer-skip').click();
    await id('home-notifications').waitFor();
    await shot('home-after-signup');
    await page.getByRole('tab', { name: /Profil/ }).click();
    await id('profile-pet-Pistache').click();
    await id('profile-checklist').getByText('Complétez le profil de Pistache').waitFor();
    await shot('pet-profile-checklist');
    const phoneSize = page.viewportSize();
    await page.setViewportSize({ width: 1440, height: 900 });
    await id('profile-checklist').waitFor();
    await shot('pet-profile-checklist-desktop');
    await page.setViewportSize(phoneSize);
  });
  await step('gallery: import 4 photos from library', async () => {
    // Profile photos only (6 at most): Owners no longer publish stories (founder's decision of 08/12/2026).
    await id('add-photos').click();
    await id('sheet-library').waitFor();
    if (await id('add-story').count()) throw new Error('Owners do not publish stories');
    await shot('add-photo-choice');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), id('sheet-library').click()]);
    await chooser.setFiles([1, 2, 3, 4].map((i) => path.join(fixtures, `pet${i}.jpg`)));
    await id('gallery-photo-3').waitFor({ timeout: 15000 });
    await page.getByText('4', { exact: true }).first().waitFor();
    await shot('gallery-grid');
  });
  await step('viewer: swipe, caption, set main photo', async () => {
    await id('gallery-photo-1').click();
    await page.getByText('2 / 4').waitFor();
    await id('viewer-menu').click();
    await id('viewer-caption').click();
    await id('caption-input').fill('Première balade au parc');
    await id('caption-save').click();
    await id('caption-input').waitFor({ state: 'detached' });
    await page.getByText('Première balade au parc').first().waitFor();
    await id('viewer-menu').click();
    await id('viewer-set-main').click();
    await page.getByText('Photo principale').waitFor();
    await shot('viewer');
    await id('viewer-close').click();
  });
  await step('viewer: delete a photo', async () => {
    await id('gallery-photo-0').click();
    await id('viewer-menu').click();
    await id('viewer-delete').click();
    await hold(id('confirm-hold').last());
    await page.getByText('1 / 3').waitFor();
    await id('viewer-close').click();
    await id('gallery-photo-2').waitFor();
  });
  await step('profile photos: 6 at most, no stories for Owners', async () => {
    await id('profile-photo-count').getByText('3 / 6').waitFor();
    await id('add-photos').click();
    const [more] = await Promise.all([page.waitForEvent('filechooser'), id('sheet-library').click()]);
    await more.setFiles([1, 2, 3, 4].map((i) => path.join(fixtures, `pet${i}.jpg`)));
    await id('profile-photo-count').getByText('6 / 6').waitFor();
    await id('profile-full').waitFor();
    await shot('profile-full');
    if (await id('add-photos').count()) throw new Error('no « + » once the profile is full');
    // Back to 3 profile photos for the next steps.
    for (let k = 0; k < 3; k++) {
      await id('gallery-photo-0').click();
      await id('viewer-menu').click();
      await id('viewer-delete').click();
      await hold(id('confirm-hold').last());
      await page.waitForTimeout(400);
      await id('viewer-close').click();
    }
    await id('profile-photo-count').getByText('3 / 6').waitFor();
  });
  await step('edit profile: bio; gallery is public inside the app (no privacy setting)', async () => {
    await page.getByRole('button', { name: 'Modifier le profil' }).click();
    await id('edit-bio').fill('Golden au grand cœur, fan de balles de tennis.');
    if (await page.getByRole('tab', { name: 'Confidentialité' }).count()) throw new Error('privacy tab must be gone');
    await id('pet-save').click();
    await id('edit-bio').waitFor({ state: 'detached' }); // edit screen fully closed
    await page.getByText('Golden au grand cœur').first().waitFor();
    await page.getByText(/Photos visibles par les membres de 4PetsGo/).waitFor();
    // Profile photo and description are only editable from the pencil, not on the profile.
    for (const t of ['profile-photo', 'add-bio', 'pet-bio']) if (await id(t).count()) throw new Error(`${t} must not be on the profile`);
    // No more "Galerie" tab: the photos are always on the profile.
    if (await page.getByRole('tab', { name: 'Galerie' }).count()) throw new Error('gallery tab must be gone');
    // Personal handle, shown only in the share sheet.
    if (await page.getByText(/@Pistache\./).count()) throw new Error('handle must only appear when sharing');
    await id('share-profile').click();
    await id('pet-handle').getByText(/^@Pistache\.Julie\d{2}$/).waitFor();
    await page.waitForTimeout(400);
    await shot('share-profile');
    await id('share-close').click();
    await id('pet-handle').waitFor({ state: 'detached' });
    // No section tabs on the profile: a single "À propos" entry opens everything about the animal.
    for (const t of ['Personnalité', 'Routine']) if (await page.getByRole('tab', { name: t }).count()) throw new Error(`${t} tab must be gone`);
    await id('pet-about').click();
    for (const s of ['about', 'personality', 'routine', 'care']) await id(`about-${s}`).waitFor();
    await page.getByText('Informations sensibles', { exact: false }).first().waitFor();
    await shot('pet-about');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('pet-about').waitFor();
    // "Présentation" (species, breed, birth, sex, weight) is only in the edit screen, not on the profile.
    if (await page.getByRole('tab', { name: 'Présentation' }).count()) throw new Error('Présentation must not be on the profile');
    if (await page.getByText('Espèce', { exact: true }).count()) throw new Error('species/breed/weight card must not be on the profile');
    // "Soins" is no longer a section of the profile (edited from the pencil).
    if (await page.getByRole('tab', { name: 'Soins' }).count()) throw new Error('care tab must not be on the profile');
    await page.getByRole('button', { name: 'Modifier le profil' }).click();
    await id('edit-profile-photo').waitFor();
    await page.getByRole('tab', { name: 'Soins' }).click();
    await shot('pet-edit-care');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('share-profile').waitFor();
    // Select photos, then delete them in one go.
    if (await id('gallery-select').count()) throw new Error('no "Sélectionner" link any more');
    await id('gallery-photo-0').click({ delay: 900 }); // long press starts the selection with this photo
    await page.getByText('Supprimer (1)').waitFor();
    await id('select-cancel').click(); // cancel leaves the gallery untouched
    await id('delete-selected').waitFor({ state: 'detached' });
    await id('gallery-photo-0').click({ delay: 900 });
    await id('gallery-photo-1').click();
    await id('gallery-photo-1').click(); // unselect
    await page.getByText('Supprimer (1)').waitFor();
    await shot('gallery-select');
    await id('delete-selected').click();
    await hold(id('confirm-hold').last());
    await id('gallery-photo-2').waitFor({ state: 'detached' });
    await id('gallery-photo-1').waitFor();
    if (await id('delete-selected').count()) throw new Error('selection mode must end after deleting');
  });
  await step('search: ranked eligible sitters for a 28 kg dog in Paris', async () => {
    await page.goto(`${BASE}/search`);
    // The address given at sign-up is already the search position: no blurred map.
    await id('search-location').getByText('12 rue des Lilas, 75011').waitFor();
    if (await id('map-gate').count()) throw new Error('the sign-up address must unlock the map');
    // Filters: badge with the number of active filters, then reset.
    await id('search-filters').click();
    // Hick: the less used filters wait behind « Plus de filtres ».
    if (await id('filter-favorites').count()) throw new Error('secondary filters must start folded');
    await id('filters-more').click();
    await id('filter-favorites').click();
    await id('filter-km-5').click();
    await shot('map-filters');
    await id('filters-apply').click();
    await id('search-filters').getByText('2').waitFor();
    await id('search-filters').click();
    await id('filters-reset').click();
    await id('filters-apply').click();
    await id('filters-apply').waitFor({ state: 'detached' }); // sheet fully closed before dragging
    await page.waitForTimeout(300);
    // Drag the map: "Rechercher dans cette zone" appears and runs the search there.
    const box = await id('sitter-map').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(box.x + box.width / 2 - i * 15, box.y + box.height * 0.6 - i * 20);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
    await id('search-this-area').waitFor();
    await shot('search-this-area');
    await id('search-this-area').click();
    await id('search-this-area').waitFor({ state: 'detached' });
    await shot('map-area');
    // "Où chercher ?" suggests the full address while typing, like the sign-up (founder's report, 09/12/2026).
    await id('search-location').click();
    await id('address-street').fill('5 avenue Anatole France');
    await id('address-suggestion-0').waitFor();
    await shot('location-suggestions');
    await id('address-suggestion-0').click();
    await id('address-street').waitFor({ state: 'detached' });
    // Back to the owner's address (a new position resets the searched area).
    await id('search-location').click();
    await id('address-postal').fill('75011');
    await id('address-save').click();
    await id('address-postal').waitFor({ state: 'detached' });
    await id('pin-sitter-ines').click();
    await id('map-card').getByText('Inès').waitFor();
    await id('map-card-price').getByText(/€ \/ nuit/).waitFor(); // average of her latest stays for the same animal type
    await id('map-card-price').getByText('Prix moyen', { exact: true }).waitFor();
    await id('map-card-level').getByText('Expert').waitFor(); // level and Paw Points on every sitter in search
    await id('map-card-level').getByText('1 720').waitFor();
    await shot('map-card');
    // "Envoyer une demande" straight from the map card: the request opens with this sitter alone.
    await id('map-card-request').click();
    await page.waitForURL(/request\/new/);
    await page.getByText('Envoyer à 1 Pet Sitter').waitFor();
    await page.goBack();
    await id('map-card').waitFor();
    await id('search-view-list').click();
    await page.getByText(/Pet Sitters? disponibles? près de Paris/).waitFor();
    // 7-day stay picked in the calendar (icon + mini calendar, like Booking / Airbnb).
    await pickRange('search-date-field', inDays(1), inDays(7));
    await id('search-date-field-value').getByText(/→/).waitFor();
    await id('sitter-card-sitter-ines').waitFor();
    // Camille & Léa do not accept large dogs → filtered out.
    if (await id('sitter-card-sitter-camille').count()) throw new Error('Camille should be filtered out');
    await shot('search-results');
    // Nobody free on the chosen dates (founder's report, 09/12/2026, Viry): the search says who is here and offers the
    // first free dates. Marc alone (favourites), over his holidays (24–26 Dec). Skipped once these demo holidays are past.
    if ('2026-12-24' > inDays(0)) {
      const favs = await page.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
        const before = raw.state.favoriteSitterIds;
        raw.state.favoriteSitterIds = ['sitter-marc'];
        localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
        return before;
      });
      await page.goto(`${BASE}/search`);
      await id('search-filters').click();
      await id('filters-more').click();
      await id('filter-favorites').click();
      await pickRange('search-date-field', '2026-12-24', '2026-12-26');
      await page.keyboard.press('Escape');
      await id('map-empty').getByText(/1 Pet Sitter près de Paris.*, mais pas libre à ces dates/).waitFor();
      await shot('search-busy-dates');
      await id('search-free-dates').click();
      await id('pin-sitter-marc').waitFor();
      if (await id('map-empty').count()) throw new Error('the free dates should show Marc');
      await id('search-filters').click();
      await id('search-date-field-value').getByText(/27 déc/).waitFor();
      await id('filter-favorites').click();
      await page.keyboard.press('Escape');
      await page.evaluate((before) => {
        const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
        raw.state.favoriteSitterIds = before;
        localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
      }, favs);
    }
    await page.goto(`${BASE}/search`);
    await id('search-view-list').click();
    await pickRange('search-date-field', inDays(1), inDays(7)); // the 7-day stay the next steps use
    await id('sitter-card-sitter-ines').waitFor();
  });
  await step('sitter profile: 4 compact key tiles first, services after, no prices', async () => {
    await id('sitter-card-sitter-ines').click();
    await id('sitter-facts').waitFor();
    if ((await id('sitter-facts').locator('[data-testid^="tile-"]').count()) !== 4) throw new Error('expected 4 key tiles');
    const tilesBox = await id('sitter-facts').boundingBox();
    if (tilesBox.height > 844 * 0.2) throw new Error(`key tiles too tall: ${tilesBox.height}px`);
    await id('tile-housing').getByText('120 m²').waitFor();
    const factsBox = await id('sitter-facts').boundingBox();
    const servicesBox = await id('service-boarding').boundingBox();
    if (!(factsBox.y < servicesBox.y)) throw new Error('facts must appear before services');
    await page.getByText(/41 ans · Paris/).waitFor();
    if (await page.getByText(/€ \/ jour/).count()) throw new Error('prices must not be shown on the profile');
    // Reviews window right on the profile, the heart instead of "Ajouter à ma sélection".
    if (await id('sitter-toggle').count()) throw new Error('"Ajouter à ma sélection" must be gone');
    await id('sitter-reviews').locator('[data-testid^="review-"]').first().waitFor();
    // The status, everywhere the Owner decides (legal review of 31/12/2026).
    await page.locator('[data-testid^="status-chip-"]').filter({ hasText: 'Particulier' }).first().waitFor();
    await shot('sitter-profile');
    await id('sitter-reviews-all').click();
    await page.getByText('Les 10 avis les plus récents').waitFor();
    await shot('sitter-reviews');
    await id('sitter-reviews-close').click();
    await page.getByText('Les 10 avis les plus récents').waitFor({ state: 'hidden' });
    await id('sitter-favorite').click();
    await id('sitter-favorite').and(page.getByRole('button', { name: /Retirer Inès des favoris/ })).waitFor();
    await id('sitter-favorite').click(); // back to not favourite (the home step checks favourites itself)
    await page.getByRole('button', { name: 'Retour' }).click();
  });
  await step('multi-sitter request', async () => {
    await id('select-sitter-ines').click();
    await id('select-sitter-marc').click();
    await id('send-request').click();
    await page.getByText('Pet Sitters contactés').waitFor();
    // The dates stay editable in the request: a range over Christmas drops Marc (unavailable 24–26 Dec).
    const originalDates = await id('request-date-field-value').innerText();
    if ('2026-12-22' > inDays(1)) {
      await pickRange('request-date-field', '2026-12-22', '2026-12-28');
      await id('request-busy-sitter-marc').waitFor();
      await id('request-send').getByText('Envoyer à 1 Pet Sitter').waitFor();
      await shot('request-dates-edited');
      await pickRange('request-date-field', inDays(1), inDays(7));
      await id('request-busy-sitter-marc').waitFor({ state: 'detached' });
      if ((await id('request-date-field-value').innerText()) !== originalDates) throw new Error('dates should be restored');
    }
    await id('request-proposal').fill('10');
    await id('request-floor').getByText(/^Prix minimum : /).waitFor();
    await page.getByText(/Prix minimum : /).nth(1).waitFor(); // field error shows only the amount
    await id('request-proposal').fill('');
    await shot('request-review');
    await id('request-send').click();
    await id('mission-id').waitFor();
  });
  const missionId = await id('mission-id').innerText();
  await step(`negotiation on ${missionId}: counter-offers and floor`, async () => {
    if (!/^4PG-[A-Z2-9]{6}$/.test(missionId)) throw new Error(`bad mission id ${missionId}`);
    await id('demo-counter-sitter-ines').click();
    await id('counter-input').fill('20');
    await page.getByText(/^Prix minimum : /).first().waitFor();
    await id('counter-input').fill('140');
    await id('counter-submit').click();
    await id('me-counter-sitter-ines').click();
    await id('counter-input').fill('125');
    await id('counter-submit').click();
    await id('demo-counter-sitter-ines').click();
    await id('counter-input').fill('132');
    await id('counter-submit').click();
    await shot('negotiation');
  });
  await step('accepting confirms the mission (payment pending); other sitter can no longer accept', async () => {
    await id('me-accept-sitter-ines').click();
    await id('locked-card').waitFor();
    // Accepted = "Mission confirmée" until the Owner pays; paid = "Mission verrouillée".
    await page.getByText('Mission confirmée', { exact: true }).first().waitFor();
    await id('stage-note-confirmed').waitFor();
    if (await id('demo-accept-sitter-marc').count()) throw new Error('Marc can still accept');
    await page.getByText('Clôturée', { exact: true }).waitFor();
    // Owner Club card (PRD §3.8): small, never blocking, with the real price of this mission at a 2 % fee.
    await id('club-offer').getByText(/Avec l’Owner Club, cette mission vous coûterait .* jusqu’à 24 h avant, vous pourriez l’annuler et être remboursé à 100 %/).waitFor();
    await id('pay-status-notice').getByText(/agit comme particulier/).waitFor();
    await shot('mission-locked');
    // Before the hand-over, the mission can be cancelled: the sheet says what it means (not confirmed here).
    await id('mission-cancel').click();
    await page.getByText('Aucun paiement n’a été effectué. Le Pet Sitter sera prévenu.').waitFor();
    await shot('mission-cancel-sheet');
    await page.getByRole('button', { name: 'Annuler', exact: true }).last().click();
    await page.getByText('Aucun paiement n’a été effectué. Le Pet Sitter sera prévenu.').waitFor({ state: 'detached' });
  });
  await step('owner: confirm mission → chat opens, no First Night Update before the hand-over', async () => {
    // The cancellation conditions are shown before every payment and must be read (06/12/2026).
    await page.getByText('Plus de 7 jours avant').first().waitFor();
    await id('cancel-terms-accept').click();
    await id('confirm-mission').click();
    await id('chat-input').waitFor();
    await page.getByText('Mission verrouillée · le chat est ouvert').waitFor();
    if (await id('fnu-pending').count()) throw new Error('First Night Update must not exist before the hand-over');
    await id('chat-input').fill('Bonjour Inès ! Pistache adore sa balle bleue.');
    await id('chat-send').click();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), id('chat-attach').click()]);
    await chooser.setFiles(path.join(fixtures, 'ordonnance.pdf'));
    await page.getByText('ordonnance.pdf').waitFor();
    // Confirmed mission → « Ajouter à mon calendrier » (09/12/2026): the Owner of a boarding is reminded what to
    // bring; Apple Calendar / FamilyWall get an all-day .ics with a reminder the day before.
    await id('chat-calendar').click();
    await id('calendar-checklist').getByText(/sa nourriture, ses gamelles/).waitFor();
    await id('calendar-google').waitFor();
    await page.waitForTimeout(500);
    await shot('owner-add-to-calendar');
    const [download] = await Promise.all([page.waitForEvent('download'), id('calendar-apple').click()]);
    if (!/^4petsgo-.+\.ics$/.test(download.suggestedFilename())) throw new Error(`ics name ${download.suggestedFilename()}`);
    const ics = (await import('node:fs')).readFileSync(await download.path(), 'utf8').replace(/\r\n /g, '');
    for (const part of ['BEGIN:VEVENT', 'DTSTART;VALUE=DATE:', 'TRIGGER:-PT15H', 'sa nourriture\\, ses gamelles', 'Pistache'])
      if (!ics.includes(part)) throw new Error(`ics without ${part}`);
    await id('calendar-apple').waitFor({ state: 'detached' });
    await id('chat-codes').click();
    dropoff = (await id('dropoff-code').innerText()).replace(/\s/g, '');
    await page.waitForTimeout(600);
    await shot('owner-dropoff-code');
    await page.getByRole('button', { name: 'Fermer', exact: true }).click();
    await id('dropoff-code').waitFor({ state: 'detached' });
  });
  await step('contrat de garde: pre-filled PDF for the Owner, filled in the app, two copies, no contact details', async () => {
    await id('contract-card').waitFor();
    await shot('contract-card');
    await id('contract-fill').click();
    await id('contract-print').waitFor();
    await id('contract-pet').first().getByText('Pistache').waitFor();
    await id('contract-window-18-20').click();
    await id('contract-add-Panier').click();
    await id('contract-add-Croquettes').click();
    await id('contract-item-input').fill('Balle bleue');
    await id('contract-item-add').click();
    await id('contract-item-2').getByText('Balle bleue').waitFor();
    await id('contract-instructions').fill('Ne pas le mouiller par forte chaleur. Urgence : 06 12 34 56 78');
    await id('contract-owner-insurer').fill('MAIF');
    await page.waitForTimeout(600);
    await shot('contract-fill');
    await id('contract-print').click();
    // The printable page (web: an invisible frame and the print dialog): two copies, filled, no phone number.
    await page.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => f.contentDocument?.body?.innerHTML.includes('Exemplaire du Pet Sitter')));
    const printed = await page.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => f.contentDocument?.documentElement.outerHTML ?? '').find((h) => h.includes('Exemplaire du Pet Sitter')));
    for (const want of ['Exemplaire du propriétaire', 'Pistache', '18 h – 20 h', 'Balle bleue', 'MAIF', 'Ne pas le mouiller par forte chaleur'])
      if (!printed.includes(want)) throw new Error(`the contract lacks: ${want}`);
    if ((printed.match(/class="copy"/g) ?? []).length !== 2) throw new Error('two copies expected');
    if (/06 12 34 56 78|@[a-z]+\.[a-z]{2}/i.test(printed)) throw new Error('no phone number or e-mail in the contract');
    const pdfCtx = await browser.newContext();
    const pdfPage = await pdfCtx.newPage();
    await pdfPage.setContent(printed);
    await pdfPage.pdf({ path: path.join(shots, 'contrat-de-garde.pdf'), format: 'A4', printBackground: true });
    await pdfCtx.close();
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('chat-input').waitFor();
  });
  await step('sitter view: reply, then enter the drop-off code at hand-over', async () => {
    await id('view-sitter').click();
    // The input keeps one draft per side (UX review, rule 12): let the view switch before typing.
    await page.waitForTimeout(400);
    await id('chat-input').fill('Avec plaisir Julie ! J’ai bien reçu l’ordonnance, je m’occupe de tout.');
    await id('chat-send').click();
    await page.getByText(/je m’occupe de tout/).waitFor();
    await shot('sitter-chat-before-handover');
    // Care sheet (09/12/2026): something to see, so the Pet Sitter is alerted until they say they read it.
    await id('care-alert').waitFor();
    await shot('sitter-care-alert');
    await id('care-alert-open').click();
    await page.getByText('Insuline Caninsulin').first().waitFor();
    await page.getByText('8 UI · injection').first().waitFor();
    await page.getByText(/^Signée par le propriétaire/).first().waitFor();
    await page.waitForTimeout(700);
    await shot('sitter-care-sheet');
    await id('care-read').click();
    await id('care-read-done').waitFor();
    await id('care-close').click();
    await id('care-close').waitFor({ state: 'detached' });
    await id('care-alert').waitFor({ state: 'detached' });
    await page.getByText(/a lu la fiche de soins$/).first().waitFor();
    // The Pet Sitter's event: no packing list (that is for the Owner).
    await id('chat-calendar').click();
    await id('calendar-outlook').waitFor();
    if (await id('calendar-checklist').count()) throw new Error('the packing list is for the Owner');
    await page.getByLabel('Fermer').last().click({ position: { x: 10, y: 10 } });
    await id('calendar-outlook').waitFor({ state: 'detached' });
    // B7: « Urgence » gives the emergency contact, the usual vet and the signed limit; each tap goes in the chat.
    await id('chat-emergency').click();
    await id('emergency-call-contact').getByText('Appeler le contact d’urgence · Marie').waitFor();
    await id('emergency-call-vet').getByText('Vétérinaire habituel · Clinique des Tilleuls').waitFor();
    await id('emergency-limit').getByText(/Soins urgents autorisés jusqu’à 300,00\s€\. Chaque appel est noté dans le chat\./).waitFor();
    await page.getByText(/^Fuite : prévenez tout de suite le propriétaire/).waitFor();
    await page.waitForTimeout(600);
    await shot('sitter-emergency');
    await page.evaluate(() => {
      window.__opened = [];
      window.open = (u) => (window.__opened.push(String(u)), null);
    });
    await id('emergency-find-vet').click();
    await page.waitForFunction(() => window.__opened.some((u) => u.includes('google.com/maps/search')));
    await page.getByLabel('Fermer').last().click({ position: { x: 10, y: 10 } });
    await id('emergency-sheet').waitFor({ state: 'detached' });
    await page.getByText('Urgence · recherche d’un vétérinaire de garde').waitFor();
    await id('chat-codes').click();
    await id('dropoff-input').waitFor();
    await page.waitForTimeout(600);
    await shot('sitter-dropoff-entry');
    await id('dropoff-input').fill(dropoff === '123456' ? '654321' : '123456');
    await id('dropoff-submit').click();
    await page.getByText('Code incorrect.').waitFor();
    await id('dropoff-input').fill(dropoff);
    await id('dropoff-submit').click();
    await page.getByText('Pistache a été remis au Pet Sitter · mission commencée').waitFor();
    await id('fnu-pending').waitFor();
    await id('fnu-answer').waitFor();
    await page.waitForTimeout(400);
    await shot('sitter-fnu-pending');
  });
  await step('sitter view: First Night Update with reward hint → green check + 10 Paw Points', async () => {
    if (await id('fnu-reward').count()) throw new Error('no reward before the answer');
    await id('fnu-answer').click();
    await id('fnu-night-calm').click();
    await id('fnu-morning-playful').click();
    await id('fnu-comment').fill('Il a dormi au pied du lit !');
    await id('fnu-reward-hint').getByText(/gagner 10 Paw Points au lieu de 7/).waitFor();
    await id('fnu-comment').fill('Pistache a dormi toute la nuit au pied du lit, puis il a réclamé sa balle bleue dès sept heures du matin.');
    await id('fnu-reward-hint').getByText(/vous gagnerez 10 Paw Points/).waitFor();
    await page.waitForTimeout(300);
    await shot('sitter-fnu-form');
    await id('fnu-submit').click();
    await id('fnu-answered').waitFor();
    await id('fnu-reward').getByText('+10').waitFor();
    await page.waitForTimeout(400);
    await shot('sitter-fnu-answered');
    // B9: the Owner likes the report (+2 Paw Points), the Pet Sitter sees it.
    await id('view-owner').click();
    await id('fnu-like').click();
    await id('fnu-like-liked').getByText('Vous avez aimé ce bilan').waitFor();
    await shot('owner-fnu-liked');
    await id('view-sitter').click();
    await id('fnu-like-liked').getByText(/Le propriétaire a aimé ce bilan · \+2 Paw Points/).waitFor();
  });
  await step('48 h photo reminders: upcoming → due → photo sent → next slot', async () => {
    await id('photo-banner-calm').waitFor();
    await page.getByText(/Prochaine photo à envoyer : jour 2/).waitFor();
    await shot('photo-reminder-upcoming');
    await id('demo-advance').click();
    await id('demo-advance').click(); // +48 h
    await id('photo-banner-due').waitFor();
    await page.getByText(/Photo du jour 2 à envoyer avant/).waitFor();
    await shot('photo-reminder-due');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), id('photo-banner-send').click()]);
    await chooser.setFiles(path.join(fixtures, 'pet2.jpg'));
    await page.getByText(/Prochaine photo à envoyer : jour 4/).waitFor();
    await page.waitForTimeout(400);
    await shot('photo-reminder-sent');
    await id('view-owner').click();
    await page.getByText(/Prochaine photo de Inès : jour 4/).waitFor();
    await shot('photo-reminder-owner');
    await id('view-sitter').click();
  });
  await step('sitter view: generate the pick-up code (early end needs a reason)', async () => {
    await id('chat-codes').click();
    await id('pickup-reason-early_owner').click();
    await id('pickup-generate').click();
    pickup = (await id('pickup-code').innerText()).replace(/\s/g, '');
    await page.waitForTimeout(600);
    await shot('sitter-pickup-code');
    pickupQr = (await id('pickup-code-qr').screenshot()).toString('base64');
    await page.getByRole('button', { name: 'Fermer', exact: true }).click();
    await id('pickup-code').waitFor({ state: 'detached' });
  });
  await step('owner view: scan the pick-up QR code with the camera → mission completed', async () => {
    await id('view-owner').click();
    await page.getByText(/Code de fin de mission généré · Le propriétaire reprend son animal plus tôt/).waitFor();
    await id('chat-codes').click();
    // The camera films the Pet Sitter's screen: a canvas stream showing the QR code captured above, read by the
    // app's real reader (ZXing served from /vendor/zxing in this browser).
    await page.context().grantPermissions(['camera'], { origin: BASE });
    await page.evaluate(async (png) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 });
      const ctx = canvas.getContext('2d');
      const draw = () => {
        ctx.fillStyle = '#556';
        ctx.fillRect(0, 0, 640, 480);
        ctx.drawImage(img, 320 - 140, 240 - 140, 280, 280);
        requestAnimationFrame(draw);
      };
      draw();
      navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(15);
    }, pickupQr);
    await id('pickup-scan').click();
    await id('qr-scanner').waitFor();
    await page.waitForTimeout(800);
    await shot('owner-qr-scanner');
    await page.getByText('Animal récupéré · mission terminée').waitFor();
    await page.waitForTimeout(400);
    await shot('owner-chat-completed');
  });
  await step('reviews: 4 criteria, hidden until both have reviewed', async () => {
    await id('review-todo').waitFor();
    await id('review-open').click();
    await page.waitForTimeout(500);
    for (const [k, v] of [['care', 5], ['communication', 5], ['punctuality', 4], ['overall', 5]]) await id(`review-${k}-${v}`).click();
    await id('review-comment').fill('Inès a été parfaite, Pistache est rentré ravi !');
    await shot('review-form-owner');
    await id('review-submit').click();
    await id('review-waiting').waitFor();
    await page.getByText(/Il sera visible quand Inès aura donné le sien/).waitFor();
    await id('review-submit').waitFor({ state: 'detached' });
    await page.waitForTimeout(400);
    await shot('review-waiting-owner');
    await id('view-sitter').click();
    await id('review-open').click();
    await page.waitForTimeout(500);
    for (const [k, v] of [['punctuality', 5], ['communication', 5], ['agreements', 5], ['handover', 5]]) await id(`review-${k}-${v}`).click();
    await id('review-comment').fill('Julie avait tout préparé, un plaisir !');
    await shot('review-form-sitter');
    await id('review-submit').click();
    await id('review-published').waitFor();
    await page.getByText('« Inès a été parfaite, Pistache est rentré ravi ! »').waitFor();
    await page.waitForTimeout(300);
    await shot('review-published-sitter');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('open-chat').waitFor();
  });
  await step('missions tab lists the locked mission', async () => {
    await page.getByRole('button', { name: 'Voir mes missions' }).click();
    await page.getByText(missionId).waitFor();
    await page.getByText(/Avec Inès/).waitFor();
    await shot('missions-tab');
    await page.getByRole('tab', { name: /Accueil/ }).click();
    // Home: no pets section any more (they live in Profil); messages, favourites, notifications at the top.
    await id('home-messages').waitFor();
    if (await page.getByText('Mes animaux').count()) throw new Error('pets must not be listed on the home screen');
    // Home: greeting, then search Pet Sitters by username.
    await page.getByText('Bonjour Julie', { exact: true }).waitFor();
    await page.getByText('Qui gardons-nous cette semaine ?').waitFor();
    const nearby = page.locator('[data-testid^="home-sitter-"]');
    await nearby.first().waitFor(); // nearest sitters in the owner's country
    if ((await nearby.count()) !== 3) throw new Error('expected 3 nearby sitters');
    const heart = nearby.first().locator('[data-testid^="favorite-"]');
    await heart.click();
    await nearby.first().getByRole('button', { name: /Retirer .* des favoris/ }).waitFor();
    await shot('home');
    // No heart in the Accueil's top bar any more (founder's request, 08/12/2026): « Mes favoris » is in Réglages.
    if (await id('home-favorites').count()) throw new Error('no favourites heart on the Owner home');
    await page.goto(`${BASE}/favorites`);
    await id('favorites-list').locator('[data-testid^="favorites-sitter-"]').first().waitFor();
    await shot('favorites');
    await page.goto(`${BASE}/pets`);
    await id('home-search').waitFor();
    await id('home-search').fill('@INÈS');
    await id('home-result-sitter-ines').getByText('@Ines41').waitFor();
    // Founder's report of 30/12/2026: the typed text was hidden under the field's glass layer.
    const typedVisible = await id('home-search').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.left + 8, r.top + r.height / 2) === el;
    });
    if (!typedVisible) throw new Error('home search: the typed text is covered');
    await shot('home-search');
    await id('home-result-sitter-ines').click();
    await id('sitter-handle').getByText('@Ines41').waitFor();
    // Messages only inside a confirmed mission: Inès (confirmed mission) has the bubble, it opens that chat.
    await id('sitter-message').click();
    await id('chat-scroll').waitFor();
    await shot('message-opens-mission-chat');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('home-messages').click();
    await page.locator('[data-testid^="messages-mission-"]').first().waitFor();
    await shot('messages');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    // Camille: no confirmed mission with her, so no way to write to her.
    await id('home-search').fill('@camille34');
    await id('home-result-sitter-camille').click();
    await id('sitter-favorite').waitFor();
    if (await id('sitter-message').count()) throw new Error('no message button without a confirmed mission');
    await page.goto(`${BASE}/pets`);
    await id('home-search').waitFor();
    await id('home-search').fill('zzz');
    await page.getByText('Aucun Pet Sitter avec ce nom d’utilisateur.').waitFor();
    await id('home-search').fill('');
  });
  await step('persistence after reload', async () => {
    await page.reload();
    await id('home-messages').waitFor();
    await page.getByRole('tab', { name: /Missions/ }).click();
    await page.getByText(missionId).waitFor();
  });
  await step('dog walk without codes: the Pet Sitter starts and ends, the Owner confirms « Tout s’est bien passé »', async () => {
    // A walk confirmed for today (same pets and Pet Sitter as the boarding mission above), written into the store.
    await page.evaluate((src) => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const st = raw.state;
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const req = st.requests.find((r) => r.id === src);
      st.requests.push({ ...req, id: '4PG-WALK01', service: 'dogWalking', startDate: today, days: 1 });
      st.chats['4PG-WALK01'] = {
        requestId: '4PG-WALK01', status: 'confirmed', dropoffCode: '', dropoffAttempts: 0, confirmedAt: new Date().toISOString(),
        messages: [], firstNight: { status: 'pending', rewardPoints: 7 }, walkUpdates: [], walksTotal: 1,
      };
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    }, missionId);
    await page.goto(`${BASE}/mission/4PG-WALK01`);
    await id('mission-step-owner-wait-start').waitFor();
    if (await id('chat-codes').count()) throw new Error('no codes for a walk');
    await shot('walk-owner-before-start');
    await id('view-sitter').click();
    await id('mission-start').click();
    await page.getByText('Le Pet Sitter a commencé la mission').waitFor();
    // Walk Update (05/12/2026): during the walk, a quick report instead of the First Night Update.
    if (await id('fnu-pending').count()) throw new Error('no First Night Update for a walk');
    await id('walk-update-prompt').waitFor();
    await id('walk-clock').waitFor();
    await shot('walk-update-prompt');
    await id('walk-update-open').click();
    await id('walk-pee').click();
    await id('walk-mood-playful').click();
    await id('walk-dogs-none').click();
    await id('walk-comment').fill('Très belle promenade au parc');
    await shot('walk-update-form');
    await id('walk-submit').click();
    await id('walk-update-1').waitFor();
    await id('walk-update-reward-1').getByText('+7').waitFor();
    if (await id('walk-like-1').count()) throw new Error('only the Owner likes a report');
    if (await id('walk-update-prompt').count()) throw new Error('only one walk: no more prompt');
    // The Owner hears of it right away.
    await id('walk-notification').waitFor();
    await shot('walk-update-sent');
    await id('mission-step-sitter-end').waitFor();
    await id('mission-end').click(); // the walk's only day: no reason asked
    await id('mission-step-sitter-wait-owner').getByText(/se termine automatiquement le/).waitFor();
    await shot('walk-sitter-waiting-owner');
    await id('view-owner').click();
    await id('mission-step-owner-confirm').waitFor();
    await id('walk-like-1').click();
    await id('walk-like-1-liked').waitFor();
    await shot('walk-owner-confirm');
    await id('mission-confirm-end').click();
    await page.getByText('Mission terminée', { exact: true }).waitFor();
    await id('review-open').waitFor();
    await shot('walk-completed');
    await page.goto(`${BASE}/pets`);
    await id('home-messages').waitFor();
  });
  await step('request from a sitter profile opened from home: pet chosen, dates editable', async () => {
    await page.getByRole('tab', { name: /Accueil/ }).click();
    // Right after the reload the field can still be settling: type again until the result shows.
    for (let i = 0; i < 3 && !(await id('home-result-sitter-ines').isVisible()); i++) {
      await id('home-search').fill('ines');
      await id('home-result-sitter-ines').waitFor({ timeout: 4000 }).catch(() => {});
    }
    await id('home-result-sitter-ines').click();
    await id('sitter-request').click();
    await page.getByText('Pet Sitters contactés').waitFor();
    await page.getByText('Pistache', { exact: true }).filter({ visible: true }).first().waitFor(); // no search visited since reload: the first pet is chosen
    // Inès already has a locked mission from the start of this run: those days are struck through in the
    // calendar (in step with her agenda), so the Owner picks free dates.
    await id('request-date-field').click();
    for (let i = 0; i < 14 && !(await id(`calendar-day-${inDays(2)}`).count()); i++) await id('calendar-next').click();
    if (!(await id(`calendar-day-${inDays(2)}`).isDisabled())) throw new Error('a mission day must be blocked in the calendar');
    await shot('request-calendar-blocked');
    for (const day of [inDays(20), inDays(22)]) {
      for (let i = 0; i < 14 && !(await id(`calendar-day-${day}`).count()); i++) await id('calendar-next').click();
      await id(`calendar-day-${day}`).click();
    }
    await id('calendar-apply').click();
    await id('calendar-apply').waitFor({ state: 'detached' });
    await id('request-send').getByText('Envoyer à 1 Pet Sitter').waitFor();
    await shot('request-from-profile');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('home-search').fill('');
  });
  await step('Owner Club: home ad, join (demo), crown, 2 % fee, « Mes économies » and « Mes alertes » with the crown seal', async () => {
    await page.getByRole('tab', { name: /Profil/ }).click();
    // Pet sub-profiles are listed in the owner's profile (handle stays private until shared).
    await id('profile-pet-Pistache').waitFor();
    await id('profile-add-pet').waitFor();
    if (await id('profile-pets').getByText(/@Pistache/).count()) throw new Error('handle must not be listed');
    await shot('profile-pets');
    await id('profile-pet-Pistache').click();
    await id('share-profile').waitFor(); // the pet's own profile is open
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('profile-pets').waitFor();
    if (await id('owner-club-crown').count()) throw new Error('crown must be hidden without Owner Club');
    await id('profile-club').waitFor(); // the gold Owner Club card
    // Locked screens for a non-member, with what the Club would have saved.
    await id('profile-savings').click();
    await id('savings-locked').waitFor();
    await id('savings-locked-note').getByText(/vous auriez économisé/).waitFor();
    await shot('club-savings-locked');
    // Every Club tool opens greyed for a non-member (founder's request, 06/12/2026): the real screen, blurred, behind the card.
    await id('savings-locked-preview').waitFor();
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('profile-planner').click();
    await id('planner-locked').waitFor();
    await id('planner-locked-preview').waitFor();
    await page.waitForTimeout(500);
    await shot('club-planner-locked');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    // The Home banner is an advertising carousel: the Owner Club first, then advice.
    await page.getByRole('tab', { name: /Accueil/ }).click();
    await id('home-ad-club').waitFor();
    await page.waitForTimeout(800);
    await shot('home-ad-club');
    await id('home-ad-dot-meet').click();
    await page.waitForTimeout(700);
    await shot('home-ad-tip');
    await id('home-ad-dot-club').click();
    await page.waitForTimeout(700);
    await id('home-ad-club').click();
    await id('club-offer-page').waitFor();
    // Pricing table (founder's requests of 17/12/2026): yearly crossed against twelve real months, −57 %, launch price.
    await id('plan-yearly').getByText(/49,90/).first().waitFor();
    await id('plan-yearly').getByText(/118,80/).waitFor();
    await id('plan-yearly').getByText('−57 % par rapport au mensuel').waitFor();
    await id('plan-yearly').getByText(/Prix de lancement · bientôt 79,90/).waitFor();
    if (await id('plan-monthly').getByText(/Prix de lancement/).count()) throw new Error('no launch price on the monthly plan');
    await id('club-join-monthly').getByText(/9,90.*\/ mois/).waitFor();
    // 2 % instead of 10 % (founder's decision of 29/12/2026): five times less.
    await id('plan-free').getByText('Frais de service 10 %').waitFor();
    await id('plan-yearly').getByText('Frais de service 2 % (5 fois moins)').waitFor();
    await shot('owner-club-offer');
    // Right of withdrawal (legal review of 31/12/2026): nothing starts before the immediate-start request is ticked.
    await id('club-join').click();
    await id('club-withdrawal-missing').waitFor();
    await id('club-withdrawal').click();
    await id('club-join').click();
    await id('club-active').waitFor();
    await id('club-perk-fees').getByText('Actif').waitFor();
    // « Résilier votre contrat »: a sheet that says until when, and keeps the subscription on « Garder mon abonnement ».
    await id('club-cancel').click();
    await page.getByText('Résilier l’Owner Club ?').filter({ visible: true }).first().waitFor();
    await page.getByText(/reste actif jusqu’au/).filter({ visible: true }).first().waitFor();
    await shot('club-cancel-sheet');
    await page.getByRole('button', { name: 'Garder mon abonnement' }).filter({ visible: true }).first().click();
    await id('club-active').waitFor();
    await shot('owner-club-member');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await page.getByRole('tab', { name: /Profil/ }).click();
    await id('owner-club-crown').first().waitFor();
    // The Profile tab shows the Owner's own photo, with the crown (UX review, rule 2).
    await id('tab-profile-photo').getByTestId('owner-club-crown').first().waitFor();
    await id('profile-club-icon').waitFor();
    await page.getByText('Membre Owner Club').waitFor();
    if (await id('profile-club').count()) throw new Error('no Club card once a member');
    await shot('owner-club-crown');
    // « Mes économies »: the locked mission is paid as a member → 4 % saved.
    await id('profile-savings').click();
    await id('savings-total').waitFor();
    await shot('club-savings');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('profile-alerts').click();
    await page.getByText('Aucune alerte pour l’instant').filter({ visible: true }).first().waitFor();
    await shot('club-alerts');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    // Unread Club alerts: a red bubble with their number in front of « Mes alertes » (founder's request, 09/12/2026).
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const w = raw.state.clubWatch ?? { busy: {}, known: [], alerts: [] };
      const at = new Date().toISOString();
      w.alerts = [
        { id: 'e2e-a1', kind: 'freed', sitterId: 'sitter-ines', sitterName: 'Ines41', day: '2027-01-10', at },
        { id: 'e2e-a2', kind: 'newSitter', sitterId: 'sitter-zoe-pro', sitterName: 'Zoe29', at },
      ];
      w.seenAt = new Date(Date.now() - 60_000).toISOString();
      raw.state.clubWatch = w;
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    });
    await page.goto(`${BASE}/profile`);
    await id('profile-alerts-count').getByText('2').waitFor();
    await shot('club-alerts-badge');
    await id('profile-alerts').click();
    await page.getByText('@Ines41 est de nouveau disponible').filter({ visible: true }).first().waitFor();
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('profile-alerts').waitFor();
    if (await id('profile-alerts-count').count()) throw new Error('bubble gone once the alerts are read');
    // « Planifier mes vacances »: free Pet Sitters per day, best periods, the « match » and a request ready to send.
    await id('profile-planner').click();
    await id('planner').waitFor();
    await id('planner-compared').getByText(/Pet Sitter/).waitFor();
    await id('planner-length-7').click();
    const best = id('planner-best').locator('[data-testid^="planner-best-2"]').first();
    await best.waitFor();
    await best.click();
    await id('planner-match-count').getByText(/Match avec \d+ Pet Sitter/).waitFor();
    await page.waitForTimeout(400);
    await shot('club-planner-match');
    await id('planner-match').locator('[data-testid^="planner-ask-"]').first().click();
    await page.waitForURL(/request\/new/);
    await page.goBack();
    await id('planner').waitFor();
    await page.getByRole('button', { name: 'Retour' }).first().click();
    // The locked request: fee at 2 %, no Club card any more.
    await page.getByRole('tab', { name: /Missions/ }).click();
    await page.getByText(missionId).click();
    await page.getByText('Frais de service 4PetsGo · Owner Club (2 %)').waitFor();
    if (await id('club-offer').count()) throw new Error('no Club card for a member');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    // Computer: the same floating island as the phone (no side menu since 07/12/2026); the Club tools open from
    // the Profile.
    const phoneSize = page.viewportSize();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('tab', { name: /Profil/ }).click();
    if (await page.getByRole('tab', { name: /Agenda|Statistiques|Portefeuille|Mes alertes|Mes économies/ }).filter({ visible: true }).count()) throw new Error('Owner island: only Accueil, Recherche, Missions, Profil');
    await id('profile-savings').click();
    await id('savings-total').waitFor();
    await shot('club-savings-desktop');
    await page.goBack();
    await id('profile-planner').click();
    await id('planner').waitFor();
    await shot('club-planner-desktop');
    await page.goBack();
    await page.setViewportSize(phoneSize);
    // Back to a free account for the next steps (demo).
    await page.getByRole('tab', { name: /Profil/ }).click();
    await id('profile-club-icon').click();
    await id('club-manage').click();
    await id('club-offer-page').waitFor();
    await page.getByRole('button', { name: 'Retour' }).first().click();
  });
  await step('owner profile: edit (photo + first name) and settings', async () => {
    await page.getByRole('tab', { name: /Profil/ }).click();
    for (const t of ['Ville', 'Changer de ville']) if (await page.getByText(t, { exact: true }).count()) throw new Error(`"${t}" must be gone`);
    await id('profile-city').getByText('Paris').waitFor();
    // The profile shows the username made at sign-up ("Julie" + 2 digits), the same as in the settings.
    const username = (await id('profile-name').innerText()).trim();
    if (!/^Julie\d{2}$/.test(username)) throw new Error(`profile should show the username, got "${username}"`);
    await id('profile-edit').click();
    await id('owner-edit-photo').click();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), id('owner-edit-library').click()]);
    await chooser.setFiles(path.join(fixtures, 'pet1.jpg'));
    await page.getByText('Changer la photo de profil').waitFor();
    await id('owner-edit-firstname').fill('Juliette');
    await shot('owner-edit');
    await id('owner-edit-save').click();
    await id('profile-edit').waitFor();
    if ((await id('profile-name').innerText()).trim() !== username) throw new Error('the username never changes');
    await id('profile-settings').click();
    await id('settings-language').getByText('Français').waitFor();
    await id('settings-handle').getByText(`@${username}`).waitFor();
    await page.getByText('Nom d’utilisateur', { exact: true }).waitFor();
    await id('settings-country-FR').waitFor();
    await shot('settings');
    await id('settings-country-CH').click();
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await id('profile-city').getByText('Genève').waitFor(); // country switch moves the owner to Switzerland
    await id('profile-settings').click();
  });
  await step('support desk: report from the settings, numbered ticket, thread and reply, 2 a day', async () => {
    // Only what is shown counts (screens left in the stack stay in the page), and the sheet's controls in its dialog.
    const vis = (t) => page.locator(`[data-testid="${t}"]:visible`);
    const dlg = (t) => page.getByRole('dialog').getByTestId(t);
    // Settings are open. « Aide » : « Mes signalements » and « Signaler un problème » (founder's request of 31/12/2026).
    await page.getByText('Aide', { exact: true }).waitFor();
    await vis('settings-report').click();
    await page.getByRole('dialog').getByText('Votre message arrive directement à l’équipe 4PetsGo.').waitFor();
    if (!(await dlg('support-send').isDisabled())) throw new Error('send needs a kind and a text');
    await dlg('support-kind-payment').click();
    await dlg('support-body').fill('J’ai été débitée deux fois pour la même garde.');
    await shot('support-report');
    await dlg('support-send').click();
    await dlg('support-sent').getByText(/n° 1001/).waitFor();
    await shot('support-sent');
    await dlg('support-sent-list').click();
    await page.waitForURL(/\/support$/);
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await vis('support-ticket-1001').getByText('Envoyé', { exact: true }).waitFor();
    await vis('support-ticket-1001').click();
    await page.waitForURL(/\/support\/.+/);
    await vis('support-thread').getByText('J’ai été débitée deux fois pour la même garde.').waitFor();
    await vis('support-reply').fill('Le second débit date du 28/12.');
    await vis('support-reply-send').click();
    await vis('support-thread').getByText('Le second débit date du 28/12.').waitFor();
    await shot('support-thread');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await page.waitForURL(/\/support$/);
    // Second ticket, then the third of the day is refused with the approved sheet.
    await vis('support-new').click();
    await dlg('support-kind-bug').click();
    await dlg('support-body').fill('La carte ne se charge pas.');
    await dlg('support-send').click();
    await dlg('support-sent').getByText(/n° 1002/).waitFor();
    await dlg('support-sent-list').click();
    await vis('support-ticket-1002').waitFor();
    await vis('support-new').click();
    await dlg('support-kind-other').click();
    await dlg('support-body').fill('Une troisième question.');
    await dlg('support-send').click();
    await dlg('support-limit').getByText(/Vous pourrez en envoyer un autre demain/).waitFor();
    await shot('support-limit');
    await dlg('support-limit-list').click();
    if (await vis('support-ticket-1003').count()) throw new Error('no third ticket the same day');
    await page.getByRole('dialog').waitFor({ state: 'hidden' }); // the sheet has slid away
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await vis('settings-support-list').waitFor();
  });
  await step('Portuguese interface from the settings', async () => {
    const seen = [];
    const grab = async (name) => {
      await page.waitForTimeout(400);
      seen.push(`### ${name}\n${await page.evaluate(() => document.body.innerText)}`);
      await shot(`pt-${name}`);
    };
    await id('settings-language-pt').click();
    await page.getByText('Definições', { exact: true }).waitFor();
    await page.getByText('Idioma', { exact: true }).waitFor();
    await grab('settings');
    await page.getByRole('button', { name: 'Voltar' }).first().click();
    await page.getByRole('tab', { name: /Início/ }).click();
    await page.getByText('Quem cuidamos esta semana?').waitFor();
    await grab('home');
    await page.getByRole('tab', { name: /Pesquisa/ }).click();
    await id('search-view-list').click();
    await grab('search-list');
    await id('search-view-map').click();
    await id('map-gate').waitFor(); // the country switch to Switzerland cleared the position
    await grab('map-gate');
    await page.getByRole('tab', { name: /Início/ }).click();
    for (let i = 0; i < 3 && !(await id('home-result-sitter-ines').isVisible()); i++) {
      await id('home-search').fill('ines');
      await id('home-result-sitter-ines').waitFor({ timeout: 4000 }).catch(() => {});
    }
    await id('home-result-sitter-ines').click();
    await id('sitter-reviews').waitFor();
    await grab('sitter-profile');
    await page.getByRole('button', { name: 'Voltar' }).first().click();
    await id('home-search').fill('');
    await page.getByRole('tab', { name: /Missões/ }).click();
    await grab('missions');
    await page.locator('[data-testid^="mission-4PG-"]').filter({ visible: true }).first().click();
    await page.getByText('Referência da missão').waitFor();
    await grab('request');
    await page.getByRole('button', { name: 'Voltar' }).first().click();
    await page.getByRole('tab', { name: /Perfil/ }).click();
    await grab('profile');
    await id('profile-pet-Pistache').click();
    await grab('pet-profile');
    await page.getByRole('button', { name: 'Voltar' }).first().click();
    fs.writeFileSync(path.join(shots, 'pt-texts.txt'), seen.join('\n\n'));
    await id('profile-settings').click();
    await id('settings-language-fr').click();
    await page.getByText('Réglages', { exact: true }).waitFor();
  });
  await step('« Ma vitrine » extras: the Owner asks for a bath and medication with a price for each; the Pet Sitter answers with two prices', async () => {
    // A registered Pro Pet Sitter offering extras (as the server would send it), next to the Owner.
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const o = raw.state.owner;
      raw.state.remoteSitters = [
        {
          id: 'sitter-zoe-pro', firstName: 'Zoé', handle: 'Zoe33', age: 33, avatarSeed: 7, cityId: o.cityId,
          location: o.location ? { lat: o.location.lat + 0.01, lng: o.location.lng } : { lat: 48.87, lng: 2.35 },
          radiusKm: 10, bio: 'Garde au calme.', experienceYears: 4, acceptedSpecies: ['dog', 'cat'],
          acceptedSizes: ['cat', 'dogSmall', 'dogMedium', 'dogLarge', 'dogXL'],
          services: [{ type: 'boarding', dailyRates: { cat: 2500, dogSmall: 3000, dogMedium: 3500, dogLarge: 4000, dogXL: 4500 } }],
          certifications: [], pawPoints: 120, completedMissions: 3, reviewCount: 0, unavailableDates: [],
          proUntil: new Date(Date.now() + 30 * 86400_000).toISOString(), extras: ['bath', 'medication'],
        },
      ];
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    });
    await page.goto(`${BASE}/sitter/sitter-zoe-pro`);
    await id('sitter-extras').getByText('Bain').waitFor();
    await id('sitter-extras').getByText('Administration de médicaments').waitFor();
    await shot('sitter-extras-public');
    await id('sitter-request').click();
    await id('request-extras').waitFor();
    await id('request-extra-bath').click();
    await page.getByRole('button', { name: /Augmenter Nombre/ }).click(); // 2 baths
    await id('request-extra-price-bath').fill('0,50');
    await page.getByText(/Au moins/).first().waitFor(); // at least 1 € per unit
    await id('request-extra-price-bath').fill('3');
    await id('request-extra-medication').click();
    await id('request-extra-price-medication').fill('5');
    await shot('request-extras');
    await id('request-send').click();
    await id('mission-id').waitFor();
    const extras = id('thread-extras-sitter-zoe-pro');
    await extras.getByText(/Bain × 2 · .*3[.,]00/).waitFor();
    await extras.getByText(/Administration de médicaments · .*5[.,]00/).waitFor();
    // The Pet Sitter (demo answer) keeps the stay at 154 and asks 3,50 per bath.
    await id('demo-counter-sitter-zoe-pro').click();
    await id('counter-extra-bath').waitFor();
    await id('counter-input').fill('154');
    await id('counter-extra-bath').fill('3.5');
    await shot('counter-extras');
    await id('counter-submit').click();
    await extras.getByText(/Bain × 2 · .*3[.,]50/).waitFor();
    const offer = await page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.requests.find((x) => x.threads.some((t) => t.sitterId === 'sitter-zoe-pro'));
      return r.threads.find((t) => t.sitterId === 'sitter-zoe-pro').offers.at(-1);
    });
    if (offer.priceCents !== 15400 + 700 + 500 || offer.extraPrices.bath !== 350) throw new Error('offer with extras: ' + JSON.stringify(offer));
    await id('thread-price-sitter-zoe-pro').getByText(/166[.,]00/).waitFor();
    await shot('negotiation-extras');
    await page.goto(`${BASE}/settings`); // where the next step starts
  });
  await step('nuit d’essai: the Owner asks for a trial night, the Pet Sitter offers it, report, « Confirmer que la nuit s’est bien passée »', async () => {
    await page.goto(`${BASE}/sitter/sitter-zoe-pro`);
    await id('sitter-request').click();
    // A stay in 3 days: the only possible trial night is tomorrow (2 to 14 days before, never today).
    await pickRange('request-date-field', inDays(3), inDays(5));
    await id('trial-toggle').click();
    await id(`trial-day-${inDays(1)}`).click();
    await id('trial-price').fill('11');
    await page.getByText('nuit d’essai comprise').first().waitFor();
    await shot('request-trial');
    await id('request-send').click();
    await id('mission-id').waitFor();
    await id('request-trial').waitFor();
    await id('thread-trial-sitter-zoe-pro').getByText(/11[.,]00/).waitFor();
    // The Pet Sitter (demo answer) offers the trial night: 0 €, and the deal is made.
    await shot('negotiation-trial');
    await id('demo-free-trial-sitter-zoe-pro').click();
    await id('locked-card').waitFor();
    await id('price-trial').getByText('Gratuite').waitFor();
    await id('cancel-terms-trial').waitFor();
    await shot('locked-trial');
    await id('cancel-terms-accept').click();
    await id('confirm-mission').click();
    await id('trial-card-before').waitFor();
    // Tomorrow: the Pet Sitter sends the report (no photo), the Owner continues.
    await id('demo-advance').click();
    await id('view-sitter').click();
    await id('trial-report-open').click();
    await id('trial-slept-well').click();
    await id('trial-ate-all').click();
    await id('trial-mood-playful').click();
    await id('trial-comment').fill('Il a dormi au pied du lit et joué avec la balle.');
    await shot('trial-report-form');
    await id('trial-report-send').click();
    await id('trial-card-decide').waitFor();
    await id('view-owner').click();
    await id('trial-report').getByText('Toute la nuit').waitFor();
    await shot('trial-decide');
    // The stay becomes final only once the Owner ticks that the night went well (09/12/2026).
    if (!(await id('trial-continue').isDisabled())) throw new Error('« Confirmer la garde » enabled before the box is ticked');
    await id('trial-night-ok').click();
    await shot('trial-night-ok');
    await id('trial-continue').click();
    await id('trial-card-continued').waitFor();
    await page.getByText(/Garde définitive/).waitFor();
    await page.getByText('Nuit d’essai confirmée · garde définitive').waitFor();
    await shot('trial-continued');
    await page.goto(`${BASE}/settings`);
  });
  await step('reset local data', async () => {
    await id('reset').click();
    await hold(id('confirm-hold').last());
    // react-navigation on web keeps inactive screens hidden in the DOM: check the visible one only.
    await id('welcome-start').filter({ visible: true }).waitFor();
    if ((await page.getByRole('tablist').filter({ visible: true }).count()) !== 0) throw new Error('tabs must be gone after reset');
    await page.goto(BASE); // fresh page, as after relaunching the app
    await id('intro-skip').click(); // the showcase pages come back after a reset
    await id('welcome-start').waitFor();
  });
  await step('sitter onboarding: floor validation + dynamic home section', async () => {
    await id('welcome-start').click();
    await id('role-sitter').click();
    // Seven slides with a progress bar, like the Owner (17/12/2026). 1 · Vous: username suggested from the
    // first name, editable when free (any case).
    await id('onboarding-stage-label').last().getByText('Étape 2 sur 9 · Vous').waitFor();
    if (!(await blocked('sitter-next'))) throw new Error('the first slide needs a name');
    await id('sitter-civility-mr').click();
    await id('sitter-firstname').fill('Alex');
    await id('sitter-lastname').fill('Martin');
    const suggested = await id('sitter-handle').inputValue();
    if (!/^Alex\d{2}$/.test(suggested)) throw new Error(`username should be suggested from the first name, got "${suggested}"`);
    await id('sitter-handle').fill('ines41');
    await page.getByText('Ce nom d’utilisateur est déjà pris.').waitFor();
    await id('sitter-handle').fill('Alex2026');
    await page.getByText(/Ce nom d’utilisateur est disponible/).waitFor();
    await id('sitter-next').click();
    // 2 · Votre compte: e-mail and password (no confirmation field, the eye shows it).
    await id('onboarding-stage-label').last().getByText('Étape 3 sur 9 · Votre compte').waitFor();
    await id('sitter-email').fill('alex@exemple.ch');
    await id('sitter-password').fill('chien2026');
    await id('sitter-next').click();
    // 3 · Vos coordonnées.
    await id('sitter-birth').fill('15031997');
    if ((await id('sitter-birth').inputValue()) !== '15/03/1997') throw new Error('the birth date gets its slashes by itself');
    await id('sitter-dial').click();
    await id('dial-CH').click();
    await id('sitter-dial').getByText('+41').waitFor();
    await id('sitter-phone').fill('079 123 45 67');
    await shot('sitter-personal');
    await id('sitter-next').click();
    // 4 · Votre statut (29/12/2026): particulier (notice and box) or professionnel with a checked SIRET / IDE / VAT number.
    await id('onboarding-stage-label').last().getByText('Étape 5 sur 9 · Votre statut').waitFor();
    if (!(await blocked('sitter-next'))) throw new Error('the status must be chosen');
    await id('sitter-status-individual').click();
    await id('sitter-status-notice').getByText(/DAC7/).waitFor();
    if (!(await blocked('sitter-next'))) throw new Error('the particulier box must be ticked');
    await id('sitter-status-professional').click();
    // Another EU country: the VAT number (VIES); without one, no professional status (founder's decision, 29/12/2026).
    await id('sitter-business-country').click();
    await id('business-country-PT').click();
    await id('sitter-business-number').fill('PT 51612345');
    await page.getByText('Numéro de TVA invalide').waitFor();
    await id('sitter-business-number').fill('pt516123456');
    if ((await id('sitter-business-number').inputValue()) !== 'PT 516123456') throw new Error('the VAT number keeps its prefix once');
    await id('business-later').waitFor();
    await id('sitter-business-novat').click();
    await id('sitter-business-unavailable').getByText('Sans numéro de TVA, inscrivez-vous comme particulier.').waitFor();
    if (await id('sitter-status-attest').count()) throw new Error('no professional status without a VAT number');
    await id('sitter-business-as-individual').click();
    await id('sitter-status-notice').waitFor();
    await id('sitter-status-professional').click();
    await id('sitter-business-country').click();
    await id('business-country-CH').click();
    await id('sitter-business-number').fill('CHE-116.281.711');
    await page.getByText('Numéro IDE invalide').waitFor();
    await id('sitter-business-number').fill('116281710');
    if ((await id('sitter-business-number').inputValue()) !== 'CHE-116.281.710') throw new Error('the IDE is formatted');
    await id('business-later').waitFor(); // demo: no register, checked after the sign-up
    await id('sitter-status-attest').click();
    await page.waitForTimeout(500); // the country sheet has finished closing
    await shot('sitter-status');
    await id('sitter-next').click();
    // 5 · Votre adresse.
    await id('address-postal').fill('1204');
    await id('address-save').click();
    await id('address-chosen').getByText('Suisse ou Liechtenstein · paiements en CHF').waitFor();
    await id('sitter-next').click();
    // 5 · Vos services.
    await id('onboarding-stage-label').last().getByText('Étape 7 sur 9 · Vos services').waitFor();
    await id('svc-boarding').click();
    await id('sitter-next').click();
    // 6 · Vos animaux: the daily rates, never below the 4PetsGo floor.
    const catRate = page.getByPlaceholder(/CHF.20\.20/);
    await catRate.fill('15'); // below the CH cat minimum (CHF 20.20)
    if (!(await blocked('sitter-next'))) throw new Error('going on should be blocked below the floor');
    await id('sitter-missing').waitFor();
    await catRate.fill('28');
    await id('sitter-next').click();
    // 7 · Votre profil: presentation and the home (boarding).
    await page.getByText('My Home & Environment').waitFor();
    // Nothing is chosen for the Pet Sitter (founder's request of 01/01/2027): housing, surface and garden start empty.
    if ((await id('home-surface').inputValue()) !== '') throw new Error('the surface must start empty');
    if ((await id('home-surface').getAttribute('placeholder')) !== 'Ex. 50') throw new Error('the surface shows Ex. 50');
    if (await page.locator('[data-testid="home-apartment"][aria-selected="true"], [data-testid="home-house"][aria-selected="true"], [data-testid^="garden-"][aria-selected="true"]').count()) throw new Error('no housing or garden chosen by default');
    await id('sitter-charter-open').waitFor();
    await shot('sitter-home-empty');
    // Pressed with an answer missing (founder's request of 01/01/2027): the button answers, the first missing field
    // turns red with its message and shakes (the phone vibrates: not testable here).
    if (!(await blocked('sitter-submit'))) throw new Error('publishing still looks blocked');
    await id('sitter-submit').click();
    await id('reveal-housing').getByTestId('missing-group').waitFor();
    await id('reveal-housing').getByTestId('missing-flag').getByText('Choisissez appartement ou maison.').waitFor();
    await page.waitForTimeout(500);
    await shot('sitter-missing-housing');
    await id('home-house').click();
    await id('reveal-housing').getByTestId('missing-group').waitFor({ state: 'detached' });
    await id('sitter-submit').click();
    await id('reveal-surface').getByTestId('missing-flag').getByText('Indiquez la surface de votre logement.').waitFor();
    if (await id('reveal-surface').getByTestId('missing-group').count()) throw new Error('a single field turns red itself, without the outline');
    await page.waitForTimeout(500);
    await shot('sitter-missing-surface');
    await id('home-surface').fill('80');
    await id('reveal-surface').getByTestId('missing-flag').waitFor({ state: 'detached' });
    if (!(await id('sitter-missing').getByText('Choisissez votre jardin.').count())) throw new Error('the garden is still missing');
    await id('garden-fenced').click();
    // Charte du Pet Sitter (29/12/2026): publishing waits for the box, the whole charter opens in a sheet.
    if (!(await blocked('sitter-submit'))) throw new Error('publishing needs the charter');
    await id('sitter-missing').waitFor();
    await id('sitter-charter-open').click();
    await id('charter-read').click();
    await id('sitter-charter-accept').click();
    if (await blocked('sitter-submit')) throw new Error('submit should be enabled');
    await shot('sitter-onboarding');
    await id('sitter-submit').click();
    // The 4PetsGo Plus offer (founder's request of 31/12/2026), closed with the cross, then their Accueil.
    await page.waitForURL(/\/onboarding\/offer/);
    await id('offer-title').getByText('Votre profil est prêt', { exact: false }).waitFor();
    await shot('offer-sitter');
    await id('offer-close').click();
    await page.waitForURL(/\/feed/);
    await page.getByRole('tab', { name: /Profil/ }).click();
    await id('profile-name').getByText('Alex2026').waitFor(); // the username chosen at sign-up
    if (await id('requests-wallet').count()) throw new Error('the wallet is in Demandes, not the Profile');
    await id('profile-level').getByText('Beginner').waitFor(); // the level paw on the identity card (08/12/2026)
    if (await page.getByText(/commission/i).count()) throw new Error('commission must not be shown on the profile tab');
    await shot('sitter-profile-tab');
    // The level lives in the profile editor (pencil), founder's request of 08/12/2026.
    await id('profile-edit').click();
    await id('sitter-level').getByText('Niveau 1 · Beginner').waitFor();
    await id('levels-info').click();
    await id('level-info-master').waitFor();
    // B9: where the Paw Points come from, and the quality rules.
    await id('paw-breakdown').waitFor();
    await id('paw-quality').getByText('Qualité · avis et bilans').waitFor();
    await id('paw-breakdown').getByText(/Avis 5★ \+10 · 4★ \+5 · 1–2★ −10/).waitFor();
    await page.getByText(/Commission la plus basse : 1\s%/).waitFor();
    await page.waitForTimeout(700); // let the sheet finish sliding in
    await shot('levels-info');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await page.goBack();
    await id('profile-name').waitFor();
  });
  await step('sitter edits their profile: first name and presentation, the username stays', async () => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await id('profile-edit').click();
    await page.getByText('Votre nom d’utilisateur, Alex2026, est unique et ne change pas.').waitFor();
    await id('owner-edit-firstname').fill('Alexandre');
    await id('sitter-edit-bio').fill('Je garde des chiens depuis dix ans, avec un grand jardin près du lac.');
    // Moving within the country: a French address is refused (rates and payouts are in CHF), a Swiss one is kept.
    await id('address-postal').fill('75011');
    await id('address-save').click();
    await id('sitter-edit-country').waitFor();
    if (!(await id('owner-edit-save').isDisabled())) throw new Error('an address in another country must not be saved');
    // Europe (04/12/2026): a postal code is read in the country chosen above it; a German one is refused too.
    await id('address-change').click();
    await id('address-country-field').click();
    await id('address-country-field-DE').click();
    await id('address-postal').fill('10115');
    await id('address-save').click();
    await id('address-country').getByText('Allemagne · paiements en €').waitFor();
    await id('sitter-edit-country').waitFor();
    await shot('sitter-edit-germany');
    await id('address-change').click();
    await id('address-country-field').click();
    await id('address-country-field-CH').click();
    await id('address-postal').fill('1003');
    await id('address-save').click();
    await id('sitter-edit-city').getByText('Lausanne').waitFor();
    // The town of the postal code, not the nearest listed city (founder's report: « 74160 » must not read Annecy).
    await id('address-change').click();
    await id('address-postal').fill('1110');
    await id('address-save').click();
    await id('sitter-edit-city').getByText('Ma zone : Morges').waitFor();
    // A postal code alone is no address (09/12/2026): the Owner needs the street once a mission is confirmed.
    await id('edit-address-incomplete').waitFor();
    if (!(await id('owner-edit-save').isDisabled())) throw new Error('an incomplete address must not be saved');
    await id('edit-address-notice').getByText('Quand une mission est confirmée, le propriétaire reçoit votre adresse.').waitFor();
    await id('address-change').click();
    await id('address-street').fill('Grand-Rue 12');
    await id('address-postal').fill('1110');
    await id('address-save').click();
    await id('sitter-edit-city').getByText('Ma zone : Morges').waitFor();
    if (await id('edit-address-incomplete').count()) throw new Error('a street and a postal code make an address');
    await shot('sitter-profile-edit');
    await id('owner-edit-save').click();
    await id('profile-name').getByText('Alex2026').waitFor();
    await id('profile-edit').waitFor();
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.mySitter);
    if (s.firstName !== 'Alexandre' || !s.bio.startsWith('Je garde')) throw new Error('sitter edit not saved: ' + s.firstName);
    if (s.town !== 'Morges' || Math.round(s.location.lat * 100) !== s.location.lat * 100) throw new Error('new area not saved, or not rounded: ' + JSON.stringify(s.location));
    const addr = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.myAddress);
    if (addr?.street !== 'Grand-Rue 12' || addr.postalCode !== '1110' || addr.town !== 'Morges') throw new Error('private address not saved: ' + JSON.stringify(addr));
    // Services (founder's request, 10/12/2026): start walks (a price is needed), then stop them again.
    const services = () => page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.mySitter.services.map((x) => `${x.type}:${x.walkPrice ?? ''}`).join(','));
    await id('profile-edit').click();
    await id('edit-svc-dogWalking').click();
    await id('edit-services-hint').getByText('Indiquez le prix d’une promenade.').waitFor();
    if (!(await id('owner-edit-save').isDisabled())) throw new Error('walks need a price');
    await id('edit-walk-price').fill('18');
    await shot('sitter-edit-services');
    await id('owner-edit-save').click();
    await id('profile-edit').waitFor();
    if ((await services()) !== 'boarding:,dogWalking:1800') throw new Error('walks not added: ' + (await services()));
    await id('profile-edit').click();
    await id('edit-svc-boarding').click();
    await id('edit-svc-dogWalking').click();
    await id('edit-services-hint').getByText('Choisissez au moins un service.').waitFor();
    if (!(await id('owner-edit-save').isDisabled())) throw new Error('at least one service');
    await id('edit-svc-boarding').click();
    await id('owner-edit-save').click();
    await id('profile-edit').waitFor();
    if ((await services()) !== 'boarding:') throw new Error('walks not stopped: ' + (await services()));
  });
  await step('free sitter statistics: 7-day totals, the rest locked behind Pro', async () => {
    // The advertising carousel is on the Accueil feed since 07/12/2026 (founder's request).
    await page.getByRole('tab', { name: /Accueil/ }).click();
    await id('home-ad-pro').waitFor();
    await page.waitForTimeout(600);
    await shot('sitter-banner-pro');
    // The wallet is in Demandes under « Mes clients » (founder's request, 10/12/2026).
    await page.getByRole('tab', { name: /Demandes/ }).click();
    await id('pro-tool-clients').waitFor();
    await id('requests-wallet').waitFor();
    // « Ma vitrine » is in the Profile (08/12/2026); free: the showcase is locked.
    await page.getByRole('tab', { name: /Profil/ }).click();
    await id('showcase-locked').waitFor();
    if (await id('sitter-level').count()) throw new Error('the level is in the profile editor');
    await id('profile-edit').click();
    await id('sitter-level').waitFor();
    await page.goBack();
    await page.getByRole('tab', { name: /Statistiques/ }).click();
    await id('stats-impressions').waitFor();
    await id('stats-impressions').getByText('50').waitFor(); // demo numbers without a Supabase project, 7 days
    await id('stats-locked').getByText('Statistiques complètes avec 4PetsGo Plus').waitFor();
    if (await id('stats-tips').count()) throw new Error('tips are part of Pro');
    await shot('sitter-stats-free');
    await id('stats-period-30').click(); // locked: opens the Pro page
    await id('pro-plans').waitFor();
  });
  await step('4PetsGo Pro: plans, subscribe (demo), badge and commission', async () => {
    await id('pro-plans').getByText('Résiliable à tout moment.').waitFor();
    await id('plan-yearly').getByText('Commission 0 % à tous les niveaux').waitFor();
    await id('plan-yearly').getByText(/118[.,]80/).waitFor();
    await id('plan-yearly').getByText('−57 % par rapport au mensuel').waitFor();
    await id('pro-subscribe-yearly').getByText(/49[.,]90.*\/ an/).waitFor();
    await shot('pro-paywall');
    await id('pro-subscribe').getByText(/9[.,]90.*\/ mois/).waitFor();
    // Phone: the plans stand in a deck, the yearly in front; the monthly comes to the front before its button.
    if (await id('plan-tab-monthly').count()) {
      await id('plan-tab-monthly').click();
      await page.waitForTimeout(800);
    }
    await id('pro-subscribe').click();
    await id('pro-withdrawal-missing').waitFor();
    await id('pro-withdrawal').click();
    await id('pro-subscribe').click();
    await id('pro-active').getByText('Vous êtes 4PetsGo Plus').waitFor();
    // What was bought, in plain sight: every advantage « Actif » with a shortcut, and what Pro does not change.
    for (const perk of ['commission', 'stats', 'agenda', 'demand', 'featured', 'badge']) await id(`pro-perk-${perk}`).getByText('Actif').waitFor();
    await id('pro-not-included').getByText(/Paw Points/).waitFor();
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.mySitter);
    if (!s.proUntil || Date.parse(s.proUntil) < Date.now() + 20 * 86400_000) throw new Error('Pro not active: ' + s.proUntil);
    await id('pro-cancel').getByText('Résilier votre contrat').waitFor();
    await shot('pro-active');
    await page.goBack();
    await id('stats-period-30').click();
    await id('stats-impressions').getByText('214').waitFor();
    await id('stats-funnel').getByText('Visites de votre profil').waitFor();
    await id('stats-tips').getByText('Votre prix est 21 % au-dessus de votre zone').waitFor();
    await id('stats-answer-time').getByText('2 h').waitFor();
    await id('stats-area').getByText('14').waitFor();
    await id('stats-pro-section').getByText('Statistiques avancées').waitFor();
    await shot('sitter-stats');
    await id('stats-earnings').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await shot('sitter-stats-earnings');
    await id('stats-period-7').click();
    await id('stats-impressions').getByText('50').waitFor();
    await page.getByRole('tab', { name: /Profil/ }).click(); // statistics are a tab now
    // Pro subscribed: no Pro card, a gold seal next to the settings (founder's request, 03/12/2026).
    await id('profile-pro-icon').waitFor();
    await shot('profile-pro-icon');
    // The banner (on the Accueil feed since 07/12/2026) thanks a Pro instead of selling Pro (founder's request, 04/12/2026).
    await page.getByRole('tab', { name: /Accueil/ }).click();
    await id('home-ad-pro-member').waitFor({ state: 'attached' });
    if (await id('home-ad-pro').count()) throw new Error('no Pro ad once Pro is subscribed');
    await page.getByRole('tab', { name: /Profil/ }).click();
    await page.getByText('Voir mon profil public').click();
    await id(`pro-badge-${s.id}`).waitFor();
    await page.goBack();
    // Agenda Pro: settings and the demand of the area (demo numbers without a Supabase project).
    await page.getByRole('tab', { name: /Agenda/ }).click();
    // Pro subscribed: no « Agenda Pro » button any more, a « Réglages » tab with the Pro seal (founder's request, 03/12/2026).
    if (await id('agenda-pro-button').count()) throw new Error('the Agenda Pro button must go once Pro is subscribed');
    await page.locator('[data-testid^="agenda-day-heat-"]').first().waitFor(); // the demand map
    await id('agenda-tab-settings').click();
    await id('agenda-pro').getByText('La demande de votre zone').waitFor();
    await id('agenda-off-7').click();
    await id('agenda-notice-2').click();
    await id('agenda-pro-save').click();
    await id('agenda-pro-saved').waitFor();
    const rules = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.mySitter.agendaRules);
    if (rules.weeklyOffDays.join() !== '7' || rules.minNoticeDays !== 2) throw new Error('agenda rules not saved: ' + JSON.stringify(rules));
    await page.waitForTimeout(700);
    await shot('agenda-pro');
    await id('agenda-tab-calendar').click();
    await page.waitForTimeout(500);
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, 560);
    await page.waitForTimeout(500);
    await shot('agenda-pro-demand');
    await page.getByRole('tab', { name: /Profil/ }).click();
    await id('profile-pro-icon').waitFor();
    // Stop Pro (demo): the next steps check the level's commission.
    await id('profile-pro-icon').click();
    await id('pro-manage').click();
    await id('pro-plans').waitFor();
    await page.goBack();
    if (await page.getByText('Mon agenda').count()) throw new Error('« Mon agenda » left the Profile (Agenda is a tab)');
    await page.getByRole('tab', { name: /Accueil/ }).click();
    await id('home-ad-pro').waitFor({ state: 'attached' });
    await page.getByRole('tab', { name: /Profil/ }).click();
    // Computer: the same floating island as the phone (founder's request, 07/12/2026: no more side menu), a
    // centred pill with the 5 tabs; the wallet and the Pro tools open from the Profile.
    const phoneSize = page.viewportSize();
    await page.setViewportSize({ width: 1280, height: 800 });
    if (await page.getByRole('tab', { name: /Recherche|Portefeuille|Mes clients|Mes revenus|Ma vitrine/ }).filter({ visible: true }).count()) throw new Error('Pet Sitter island: only its 5 tabs');
    await id('showcase-section').waitFor();
    await page.getByRole('tab', { name: /Statistiques/ }).click();
    await id('stats-impressions').getByText('50').waitFor();
    await shot('desktop-island-statistics');
    await page.getByRole('tab', { name: /Accueil/ }).click();
    await id('sitter-banner').waitFor();
    await page.getByRole('tab', { name: /Statistiques/ }).click();
    await page.setViewportSize(phoneSize);
    await id('stats-impressions').waitFor();
  });
  await step('sitter agenda: holidays hide the sitter on those days', async () => {
    await page.getByRole('tab', { name: /Agenda/ }).click(); // its own tab, apart from the requests
    // Free sitter: what the agenda Pro adds, behind the gold button.
    await id('agenda-pro-button').click();
    await id('agenda-pro-locked').getByText('Jours de repos chaque semaine').waitFor();
    await shot('agenda-pro-locked');
    await page.mouse.click(195, 60); // the backdrop closes the sheet
    await page.waitForTimeout(500);
    await id('agenda-holidays-count').getByText('0').waitFor();
    // A plain tap never marks a holiday (founder's request, 03/12/2026): holidays have their own tab.
    await id(`agenda-day-${inDays(10)}`).click();
    await page.waitForTimeout(300);
    await id('agenda-holidays-count').getByText('0').waitFor();
    await id('agenda-tab-holidays').click();
    await id('agenda-holidays').getByText('Aucune vacance prévue.').waitFor();
    await id('agenda-period').getByText('Bloquer mes vacances').click();
    await id(`agenda-day-${inDays(10)}`).click();
    await id('agenda-period-save').click(); // a single day; back on the « Vacances » tab
    await id('agenda-holidays-days').getByText('1').waitFor();
    await id('agenda-period').click();
    await id(`agenda-day-${inDays(12)}`).click();
    await id(`agenda-day-${inDays(14)}`).click();
    await id('agenda-period-save').click();
    await id('agenda-holidays-days').getByText('4').waitFor();
    await shot('agenda-holidays');
    await id(`agenda-free-${inDays(10)}`).click(); // free one period from the list
    await id('agenda-holidays-days').getByText('3').waitFor();
    await id('agenda-tab-calendar').click();
    await id('agenda-holidays-count').getByText('3').waitFor();
    await shot('sitter-agenda');
    await id(`agenda-day-${inDays(12)}`).click(); // a holiday tapped on the calendar: a sheet to free it
    await id('agenda-free-day').click();
    await id('agenda-holidays-count').getByText('2').waitFor();
  });
  await step('sitter view of a request: amounts with the commission already taken off', async () => {
    // A request from an Owner, as the server sends it (CHF 120 offered; level 1 = 5 % commission → CHF 114).
    await page.evaluate(({ start }) => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const me = raw.state.mySitter.id;
      const now = new Date();
      const later = new Date(now.getTime() + 24 * 3600 * 1000).toISOString();
      raw.state.requests = [
        {
          id: '4PG-NET001', ownerId: 'owner-x', petIds: ['pet-x'], service: 'boarding', startDate: start, days: 3, country: 'CH', currency: 'CHF',
          createdAt: now.toISOString(), status: 'open', remote: true, floorCents: 6060, ownerName: 'Julie41',
          petSummaries: [{ id: 'pet-x', name: 'Teddy', species: 'dog', breedId: 'dog-labrador', weightKg: 28 }],
          threads: [{ sitterId: me, status: 'negotiating', offers: [{ id: 'o1', by: 'owner', priceCents: 12000, createdAt: now.toISOString(), expiresAt: later, status: 'pending' }] }],
        },
      ];
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    }, { start: inDays(20) });
    await page.goto(`${BASE}/request/4PG-NET001`);
    const me = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.mySitter.id);
    await id('request-pet-name-pet-x').getByText('Teddy (Labrador retriever, 28 kg)').waitFor(); // breed and weight after the name
    await id(`thread-price-${me}`).getByText('CHF 114.00').waitFor();
    await id(`thread-net-${me}`).waitFor();
    if (await page.getByText('CHF 120.00').count()) throw new Error('the sitter must not see the price paid by the Owner');
    await id(`me-accept-${me}`).getByText('Accepter CHF 114.00').waitFor();
    await shot('sitter-request-net');
    // A counter-offer is typed as the amount received: CHF 133 for the sitter = CHF 140 paid by the Owner.
    await id(`me-counter-${me}`).click();
    await page.getByText(/Montant que vous recevrez · minimum CHF\s57\.57/).waitFor();
    await page.waitForTimeout(700); // let the sheet finish sliding in
    await id('counter-input').fill('133');
    await id('counter-submit').click();
    await id(`thread-price-${me}`).getByText('CHF 133.00').waitFor();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.requests[0].threads[0].offers.at(-1).priceCents);
    if (stored !== 14000) throw new Error(`the Owner's price should be 14000, got ${stored}`);
  });
  await step('agenda: a mission day shows its mission (hover on the web, tap), holidays with an island', async () => {
    const start = inDays(25);
    await page.evaluate(({ start }) => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const me = raw.state.mySitter.id;
      const now = new Date().toISOString();
      raw.state.requests.push({
        id: '4PG-AGENDA', ownerId: 'owner-x', petIds: ['pet-x'], service: 'boarding', startDate: start, days: 2, country: 'CH', currency: 'CHF',
        createdAt: now, status: 'locked', lockedSitterId: me, lockedOfferId: 'a1', lockedAt: now, remote: true, floorCents: 4040, ownerName: 'Julie41',
        petSummaries: [{ id: 'pet-x', name: 'Teddy', species: 'dog', breedId: 'dog-labrador', weightKg: 28 }],
        threads: [{ sitterId: me, status: 'agreed', offers: [{ id: 'a1', by: 'owner', priceCents: 12000, createdAt: now, expiresAt: now, status: 'accepted' }] }],
      });
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    }, { start });
    await page.goto(`${BASE}/agenda`);
    await id(`agenda-day-${start}`).waitFor();
    await id(`agenda-day-${start}`).scrollIntoViewIfNeeded();
    await id(`agenda-day-${start}`).hover();
    const card = id('mission-day-4PG-AGENDA');
    await card.getByText('Vous recevrez CHF 114.00').waitFor();
    await card.getByText('@Julie41').waitFor();
    await shot('agenda-mission-hover');
    await page.mouse.move(0, 0);
    await id(`agenda-day-${start}`).click();
    await id('mission-day-open-4PG-AGENDA').waitFor();
    await card.filter({ visible: true }).getByText('Teddy').first().waitFor();
    await shot('agenda-mission-sheet');
    await id('mission-day-open-4PG-AGENDA').click();
    await id('mission-id').getByText('4PG-AGENDA').waitFor();
  });
  await step('wallet: an accepted mission is held (greyed, with why), commission already taken off', async () => {
    // The wallet is in Demandes (founder's request, 10/12/2026).
    await page.goto(`${BASE}/missions`);
    await id('requests-wallet').waitFor();
    await id('wallet-held-CHF').getByText('CHF 114.00').waitFor(); // 4PG-AGENDA: CHF 120 agreed, 5 % commission
    await id('wallet-available-CHF').getByText('CHF 0.00').waitFor();
    await id('wallet-state-4PG-AGENDA-held').waitFor();
    await shot('wallet');
    await id('wallet-held-info').click();
    await page.getByText(/reste retenue par 4PetsGo jusqu’à la fin de la mission/).waitFor();
    await shot('wallet-why');
    await id('wallet-held-ok').click();
    // Informations fiscales (DAC7, 29/12/2026): living in Switzerland, nothing to give; living in France, the tax number.
    await id('tax-state').getByText('Rien à fournir').waitFor();
    const city = await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const was = raw.state.mySitter.cityId;
      raw.state.mySitter.cityId = 'paris';
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
      return was;
    });
    await page.reload();
    await id('tax-state').getByText('À compléter').waitFor();
    await id('tax-open').click();
    await page.getByText('Numéro fiscal (France)').waitFor();
    await id('tax-number').fill('1234567890123');
    if (!(await id('tax-save').isDisabled())) throw new Error('the attestation comes first');
    await id('tax-attest').click();
    await shot('tax-sheet');
    await id('tax-save').click();
    await id('tax-state').getByText('Enregistré').waitFor();
    await page.getByText('Numéro fiscal se terminant par ••• 123').waitFor();
    await shot('tax-saved');
    await page.evaluate((was) => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      raw.state.mySitter.cityId = was;
      delete raw.state.mySitter.taxInfo;
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    }, city);
    await page.reload();
    await id('requests-wallet').waitFor();
  });
  await step('Pet Sitter home: Accueil tab first, member search moved there, empty feed in the demo', async () => {
    await page.getByRole('tab', { name: /Accueil/ }).click();
    await id('owner-search').waitFor();
    await page.getByText('Votre fil est vide').waitFor();
    await shot('sitter-feed-empty');
    // Messages and the likes in the bell, as on the Owner's home (founder's request, 08/12/2026).
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      raw.state.likeActivity = [{ photoId: 'p1', petId: '', petName: '', memberId: 'm1', handle: 'Julie41', firstName: 'Julie', createdAt: new Date().toISOString(), story: true }];
      delete raw.state.likesSeenAt;
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    });
    await page.goto(`${BASE}/feed`);
    await id('sitter-home-messages').waitFor();
    await id('sitter-notifications').first().click();
    await page.getByText('@Julie41 a aimé votre story').waitFor();
    await page.waitForTimeout(600);
    await shot('sitter-bell-likes');
    await id('sitter-notifications-close').click();
    await page.waitForTimeout(400);
    await id('sitter-home-messages').click();
    await id('messages-list').or(id('messages-requests')).waitFor();
    await shot('sitter-messages');
    await page.goto(`${BASE}/missions`);
    await id('requests-wallet').waitFor();
  });
  await step('« Mes clients » and « Mes revenus » (4PetsGo Pro): locked when free, notes, invitation, CSV, Pro seal in the menu', async () => {
    // Phone: « Mes clients » then the wallet with « Mes revenus » in Demandes (10/12/2026), « Ma vitrine » in Profil;
    // a free Pet Sitter sees what Pro gives.
    await page.waitForTimeout(800); // the wallet sheet finishes fading out
    await id('pro-tool-revenues').waitFor();
    await shot('phone-wallet-pro-tool');
    await page.getByRole('tab', { name: /Demandes/ }).click();
    await shot('phone-requests-pro-tool');
    await id('pro-tool-clients').click();
    await id('clients-locked').getByText('Vos notes privées sur chaque client').waitFor();
    await shot('clients-locked');
    await page.goBack();
    await page.goto(`${BASE}/my-clients`);
    await id('clients-locked').waitFor();
    // Pro (demo) and a finished mission with the same Owner (server wallet entry: CHF 95 available).
    await page.evaluate(({ start }) => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const me = raw.state.mySitter.id;
      const now = new Date().toISOString();
      raw.state.mySitter.proUntil = new Date(Date.now() + 30 * 86400_000).toISOString();
      raw.state.requests.push({
        id: '4PG-DONE01', ownerId: 'owner-x', petIds: ['pet-y'], service: 'boarding', startDate: start, days: 1, country: 'CH', currency: 'CHF',
        createdAt: now, status: 'locked', lockedSitterId: me, lockedOfferId: 'd1', lockedAt: now, remote: true, floorCents: 2020, ownerName: 'Julie41',
        petSummaries: [{ id: 'pet-y', name: 'Lune', species: 'cat', breedId: 'european' }],
        threads: [{ sitterId: me, status: 'agreed', offers: [{ id: 'd1', by: 'owner', priceCents: 10000, createdAt: now, expiresAt: now, status: 'accepted' }] }],
      });
      raw.state.wallet = { '4PG-DONE01': { missionStatus: 'completed', entry: { amountCents: 9500, currency: 'CHF', status: 'available' } } };
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    }, { start: inDays(-3) });
    await page.goto(`${BASE}/my-clients`);
    const client = id('client-Julie41');
    await client.getByText('2 missions').waitFor();
    await client.getByText(/Teddy/).waitFor();
    await shot('clients');
    await client.click();
    await id('client-note').fill('Lune a peur de l’aspirateur. Clé chez la voisine.');
    await id('client-note-save').click();
    await id('client-message').getByText('Note enregistrée.').waitFor();
    await id('client-invite').click();
    await id('client-message').getByText(/Invitation envoyée/).waitFor();
    await id('client-invited').waitFor();
    await shot('client-sheet');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state);
    if (!saved.clientNotes?.['owner-x']?.includes('aspirateur') || !saved.clientInvitedAt?.['owner-x']) throw new Error('client note or invitation not saved');
    await page.goto(`${BASE}/my-revenues`);
    await id('revenues-upcoming-CHF').waitFor(); // Pro: 0 % commission on the mission to come
    await page.getByText('Mois par mois').waitFor();
    await shot('revenues');
    const download = page.waitForEvent('download');
    await id('revenues-export').click();
    const csv = await (await download).createReadStream().then(async (st) => { let t = ''; for await (const c of st) t += c; return t; });
    if (!csv.includes('Date de début;Identifiant;Type;Service') || !/4PG-(DONE01|AGENDA)/.test(csv)) throw new Error('CSV export: ' + csv.slice(0, 200));
    await id('revenues-exported').waitFor();
    // Computer: the same tools, opened from the top of Demandes, Portefeuille and Profil.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE}/missions`);
    await id('pro-tool-clients').click();
    await id('clients-list').waitFor();
    await shot('desktop-clients');
    await page.goto(`${BASE}/missions`);
    await id('pro-tool-revenues').click();
    await id('revenues').waitFor();
    await shot('desktop-revenues');
    // « Ma vitrine » (Pro): extras and a gallery shown on the public profile.
    // The extras are in the profile editor, after the presentation (founder's request, 08/12/2026).
    await page.goto(`${BASE}/profile`);
    if (await id('showcase-extras').count()) throw new Error('the extras are in the profile editor');
    await id('profile-edit').click();
    await id('sitter-edit-bio').waitFor();
    await id('showcase-extra-bath').click();
    await id('showcase-extra-injections').click();
    await id('showcase-extras-save').click();
    await id('showcase-extras-saved').waitFor();
    await shot('desktop-editor-extras');
    await page.goto(`${BASE}/profile`);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), id('showcase-add').click()]);
    await chooser.setFiles([path.join(fixtures, 'pet1.jpg'), path.join(fixtures, 'pet2.jpg')]);
    await id('showcase-count').getByText('2 / 12').waitFor();
    // A story (Pro only, 08/12/2026): published from the « + » of the Accueil story row, as on Instagram (founder's
    // request, 08/12/2026); no stories card in the Profile any more.
    if (await id('showcase-add-story').count()) throw new Error('stories are published from the Accueil');
    await page.goto(`${BASE}/feed`);
    await id('my-story').waitFor();
    const [storyFile] = await Promise.all([page.waitForEvent('filechooser'), id('my-story').click()]);
    await storyFile.setFiles(path.join(fixtures, 'pet3.jpg'));
    // « Nouvelle story »: a description instead of a comment (10/12/2026), never a phone number.
    await id('new-story-caption').fill('Appelez-moi au 06 12 34 56 78');
    await page.getByText('pas autorisés dans la description').first().waitFor();
    await id('new-story-caption').fill('Voici la garde de la semaine');
    await shot('desktop-new-story');
    await id('new-story-publish').click();
    await id('new-story-caption').waitFor({ state: 'detached' });
    await page.locator('[data-testid^="story-sitter:"]').first().waitFor();
    await page.locator('[data-testid^="feed-caption-"]').getByText('Voici la garde de la semaine').waitFor();
    // Gold ring around the photo while the post is to see, grey once its story was opened.
    await page.locator('[data-testid^="feed-ring-new-"]').first().waitFor();
    await shot('desktop-my-story');
    // The bubble opens the story full screen (08/12/2026), not the profile: comments (no e-mail or phone), deletion.
    await page.locator('[data-testid^="story-sitter:"]').first().click();
    await id('story-viewer').waitFor();
    await id('story-caption').getByText('Voici la garde de la semaine').waitFor();
    await id('story-stats').click();
    await id('story-comments').waitFor();
    await id('story-comment-input').last().fill('Appelez-moi au 06 12 34 56 78');
    await id('story-comment-send').last().click();
    await id('story-sheet-error').getByText('numéros de téléphone').waitFor();
    await id('story-comment-input').last().fill('Merci à tous les propriétaires !');
    await id('story-comment-send').last().click();
    await id('story-comments').getByText('Merci à tous les propriétaires !').waitFor();
    await shot('desktop-story-comments');
    await hold(page.locator('[data-testid^="story-comment-delete-"]').first());
    await id('story-comments').getByText('Aucun commentaire pour l’instant.').waitFor();
    await page.keyboard.press('Escape');
    await id('story-delete').waitFor();
    await shot('desktop-story-viewer');
    await id('story-close').click();
    await page.waitForURL(/\/feed/);
    await page.locator('[data-testid^="feed-ring-seen-"]').first().waitFor();
    // Deleted from its feed post: « Supprimer » held in the confirmation.
    await page.locator('[data-testid^="feed-delete-"]').first().click();
    await hold(id('confirm-hold').last());
    await page.locator('[data-testid^="story-sitter:"]').first().waitFor({ state: 'detached' });
    // A new story, deleted from the viewer this time; the Profile lists the live ones.
    const [storyFile2] = await Promise.all([page.waitForEvent('filechooser'), id('my-story').click()]);
    await storyFile2.setFiles(path.join(fixtures, 'pet4.jpg'));
    await id('new-story-publish').click();
    await id('new-story-publish').waitFor({ state: 'detached' });
    await page.goto(`${BASE}/profile`);
    await id('my-stories').waitFor();
    await page.goto(`${BASE}/feed`);
    await page.locator('[data-testid^="story-sitter:"]').first().click();
    await hold(id('story-delete'));
    await page.waitForURL(/\/feed/);
    await page.locator('[data-testid^="story-sitter:"]').first().waitFor({ state: 'detached' });
    await page.goto(`${BASE}/profile`);
    await id('showcase-count').getByText('2 / 12').waitFor();
    await shot('desktop-showcase');
    const mine = await page.evaluate(() => JSON.parse(localStorage.getItem('4petsgo-local-v1')).state.mySitter);
    if (mine.extras.join() !== 'bath,injections') throw new Error('extras not saved: ' + mine.extras);
    await page.getByRole('button', { name: 'Voir mon profil public' }).click();
    await id('sitter-extras').getByText('Injections / insuline').waitFor();
    await id('sitter-showcase').waitFor();
    await shot('desktop-showcase-public');
    await page.setViewportSize({ width: 390, height: 844 });
    // Back to a free Pet Sitter without the finished mission for the next steps.
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      delete raw.state.mySitter.proUntil;
      raw.state.requests = raw.state.requests.filter((r) => r.id !== '4PG-DONE01');
      delete raw.state.wallet;
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    });
    await page.goto(`${BASE}/agenda`);
  });
  await step('priority alert: a mission cancelled by the Owner stays until read, then never again', async () => {
    // The server's cancellation reaches the Pet Sitter as a request with cancelledBy (here written into the store).
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      const st = raw.state;
      const me = st.mySitter.id;
      st.requests.push({
        id: '4PG-CANCEL', ownerId: 'owner-x', petIds: [], service: 'boarding', startDate: '2026-12-24', days: 3, country: 'CH',
        currency: 'CHF', createdAt: new Date().toISOString(), status: 'cancelled', lockedSitterId: me, threads: [],
        remote: true, ownerName: 'Julie41', cancelledBy: 'owner', cancelledAt: new Date().toISOString(),
      });
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    });
    await page.reload();
    await id('priority-alert').waitFor();
    await id('priority-alert').getByText('Mission annulée').waitFor();
    await id('priority-alert').getByText(/@Julie41 a annulé la mission du/).waitFor();
    await shot('priority-alert');
    await page.getByRole('tab', { name: /Profil/ }).click(); // the alert stays above every screen
    await id('priority-alert').waitFor();
    await id('priority-alert-ok').click();
    await id('priority-alert').waitFor({ state: 'detached' });
    await page.reload();
    await page.getByRole('tab', { name: /Profil/ }).waitFor();
    if (await id('priority-alert').count()) throw new Error('a read alert must not come back');
    // The Owner closed their account during a mission in progress: it ends, the Pet Sitter is paid in full.
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('4petsgo-local-v1'));
      raw.state.requests.push({
        id: '4PG-CLOSED', ownerId: 'owner-y', petIds: [], service: 'boarding', startDate: '2026-12-01', days: 4, country: 'CH',
        currency: 'CHF', createdAt: new Date().toISOString(), status: 'locked', lockedSitterId: raw.state.mySitter.id, threads: [],
        remote: true, ownerName: 'Membre1a2b3c', closedByAccount: 'owner', closedAt: new Date().toISOString(),
      });
      localStorage.setItem('4petsgo-local-v1', JSON.stringify(raw));
    });
    await page.reload();
    await id('priority-alert').getByText('Mission terminée').waitFor();
    await id('priority-alert').getByText(/Le propriétaire a supprimé son compte : la mission du .* est terminée\./).waitFor();
    await id('priority-alert').getByText('Vous êtes payé pour la totalité de la mission.').waitFor();
    await shot('priority-alert-account-closed');
    await id('priority-alert-ok').click();
  });
} finally {
  const relevant = errors.filter((e) => !/favicon|DevTools/.test(e));
  if (relevant.length) console.log('Console errors:\n' + relevant.join('\n'));
  await browser.close();
}
