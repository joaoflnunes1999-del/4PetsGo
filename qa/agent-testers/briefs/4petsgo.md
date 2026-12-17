# Mission: test 4PetsGo as a real new user

First read `AGENT_BRIEF.md` and follow it entirely: tools, rules, the 30-action budget and the
final report (`report.md` and `findings.json`). This file only adds what you need to know
about this app.

## The app
4PetsGo connects pet owners ("Owners") with Pet Sitters in France and Switzerland: boarding
at the Pet Sitter's home, home visits and dog walks. Owners send a request, Pet Sitters answer
with a price, both can counter-offer, then the Owner pays and a mission chat opens.
The app is in French, Portuguese, English, Spanish, German, Italian and Dutch. It follows the
phone's language: **any text not in your persona's language is a finding** (except names,
reviews and descriptions written by members).

## This build is a demo build
- No real accounts, no e-mails, no payments: everything stays on the phone. Pet Sitters in the
  search are fictional demo profiles (Paris, Lyon, Marseille, Geneva, Lausanne). Their replies
  to a request are simulated: on a request you can accept, counter or decline for them.
- Paying shows "Mode démo" (or its translation) and confirms the mission without a card.
- There is no SMS code and no e-mail confirmation. Do not use "Continue with Apple" or
  "Continue with Google": use the e-mail form.

## Test data (never real data)
- E-mail: the `email` of your persona. Password: `Test1234pets` (8+ characters, a letter and a digit).
- Address: `5 Avenue Anatole France, 75007 Paris` (France) or `Rue du Rhône 1, 1204 Genève`
  (Switzerland), whichever is nearer your persona's `geo`. A postal code alone also works.
- Pet Sitter phone: `+33 6 12 34 56 78` (France) or `+41 79 123 45 67` (Switzerland).
  Date of birth: 12/03/1990 (or your persona's age).
- Pet name: any. Photos: if the photo library is empty or a permission is refused, skip the
  photo (it is optional) and note what the app said.

## Where to go
- First launch: a short intro (swipe), then "Comment allez-vous utiliser 4PetsGo ?":
  "J'ai un animal" (Owner) or "Je suis Pet Sitter".
- Owner sign-up: 8 steps (role, you, account, address, species, name, profile, care sheet).
  The care sheet must be scrolled to the end before "Je signe" becomes active.
- Owner tabs: Home, Search (map), Missions, Profile. A request starts from Search or from a
  Pet Sitter's profile.
- Pet Sitter sign-up: 8 steps (role, you, account, contact details, address, services,
  animals and prices, profile). Then tabs: Home, Requests, Agenda, Statistics, Profile.
- Android: if the Search map does not open or the app closes on it, that is a blocker: report
  it once, relaunch, and continue your goal without the map if you can.

## What matters most here
1. Text cut off, overlapping or pushed off screen by your text size or language
   (German, Dutch and Portuguese are long), above all on buttons, step headers and prices.
2. A "Continuer" / main button you cannot reach or that stays grey without telling you why.
3. The keyboard hiding the field you type in or the button under it.
4. Prices and dates in the wrong format for your language and country (€ in France, CHF in Switzerland).
5. Anything that makes you stop and wonder what to do next.
