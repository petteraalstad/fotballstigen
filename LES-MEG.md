# Fotballstigen – slik får du din egen nettside

Pakken inneholder:
- `index.html` – selve spillet
- `days/` – dagens spørsmålssett, én fil per dag (`ÅÅÅÅ-MM-DD.json`)
- `supabase.sql` – oppsett av databasen for innlogging, poeng og rangering

Spillet virker med en gang du laster det opp. Før databasen er koblet til, lagres poengene bare i nettleseren til hver spiller.

---

## Steg 1 – GitHub (her ligger filene)
1. Lag en gratis konto på github.com.
2. Trykk **New repository**, kall det `fotballstigen`, velg **Public** og trykk **Create repository**.
3. Trykk **uploading an existing file** og dra inn alt innholdet i denne mappen: `index.html`, `supabase.sql`, `LES-MEG.md` og hele mappen `days`. Trykk **Commit changes**.

## Steg 2 – Netlify (gjør filene til en nettside)
1. Lag en gratis konto på netlify.com og logg inn med GitHub.
2. Trykk **Add new site → Import an existing project → GitHub** og velg `fotballstigen`.
3. La alle feltene stå som de er og trykk **Deploy**.
4. Etter et halvt minutt har du en adresse som `noe-tilfeldig.netlify.app`. Spillet virker nå.
   Under **Site configuration → Change site name** kan du endre den til `fotballstigen.netlify.app`, hvis navnet er ledig.

## Steg 3 – Supabase (innlogging og felles rangering)
1. Lag en gratis konto på supabase.com og trykk **New project**. Velg region **Europe (Frankfurt)** eller **Stockholm**, og lag et databasepassord som du tar vare på.
2. Når prosjektet er klart: åpne **SQL Editor → New query**, lim inn hele innholdet i `supabase.sql` og trykk **Run**.
3. Gå til **Authentication → URL Configuration**:
   - **Site URL**: nettadressen din, for eksempel `https://fotballstigen.netlify.app`
   - **Redirect URLs**: legg til den samme adressen
4. Gå til **Project Settings → API** og kopier **Project URL** og **anon public key**.
5. Åpne `index.html` på GitHub og trykk på blyanten for å redigere. Finn linjen
   `const CFG={url:'',key:''};`
   og lim inn verdiene mellom fnuttene, slik:
   `const CFG={url:'https://xxxx.supabase.co',key:'eyJ...'};`
   Trykk **Commit changes**. Netlify oppdaterer nettsiden automatisk.

Anon-nøkkelen er laget for å ligge åpent i en nettside, så det er trygt. Den andre nøkkelen, **service_role**, må du aldri lime inn noe sted.

Nå kan alle logge inn med e-post. De får en innloggingslenke og trenger ikke passord.

**Google-innlogging (valgfritt):** I Supabase går du til **Authentication → Providers → Google** og følger veiledningen der. Den krever en gratis nøkkel fra Google Cloud. Fram til det er gjort, fungerer bare e-postinnlogging.

## Steg 4 – Eget domene (valgfritt)
1. Kjøp domenet, for eksempel `fotballstigen.no`, hos Domeneshop eller en annen leverandør.
2. Gå til **Domain management → Add a domain** i Netlify, skriv inn domenet og følg instruksjonene om DNS. De samme innstillingene legger du inn hos domeneleverandøren.
3. Oppdater **Site URL** og **Redirect URLs** i Supabase (steg 3.3) til den nye adressen.

## Nye spørsmål hver dag
Spillet henter `days/<dagens dato>.json`. Finnes ikke den filen, brukes de innebygde spørsmålene. Nye filer i `days`-mappen på GitHub blir publisert automatisk av Netlify.

## Greit å vite
- Poengene regnes ut i spillerens egen nettleser. En teknisk flink person kan derfor jukse seg til poeng. For en vennegjeng er det som regel greit.
- Gratisplanene til Netlify og Supabase holder godt for et spill av denne størrelsen.
