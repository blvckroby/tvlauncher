# Lumen TV, installazione

Serve Android TV o Google TV con Android 8 o successivo. È provata su una Haier Google TV.

## Installare
1. Sulla TV: Impostazioni > Sistema > Informazioni, premi 7 volte su "Build". Poi in Opzioni sviluppatore attiva Debug USB (o Debug di rete).
2. Dal computer, con adb (Android platform-tools), TV e computer sulla stessa rete:

       adb connect IP-DELLA-TV:5555
       adb install -r Lumen.apk

   Accetta la richiesta che compare sulla TV.
   In alternativa copia l'APK su una chiavetta e aprilo con un file manager della TV.
3. Apri Lumen dalle app della TV e provala prima di renderla la Home.

Per una build di debug: `DEBUG=1 VERSION_CODE=2 ./build.sh`. Con la TV collegata via adb, apri
`chrome://inspect` in Chrome sul computer per vedere la pagina e la console.

## Tutti i voti
Crea una chiave gratuita su mdblist.com e mandala con "Foto e chiavi dal telefono".

## Primo avvio
- Icona ingranaggio in alto a destra > "Foto e chiavi dal telefono": apri l'indirizzo mostrato, inserisci il codice e incolla le chiavi.
  La pagina è in http sulla rete di casa: usalo solo sul tuo Wi-Fi.
- TMDB serve per film e serie. football-data.org è facoltativa. Senza chiave MDBList i voti IMDb arrivano da Cinemeta e quelli di
  Rotten Tomatoes e Metacritic da Wikidata, per i titoli che li hanno. Lo sport e il meteo funzionano senza chiavi
  (senza football-data lo sport mostra poche partite). Non serve più avvia.py.
- "Ordina per uso": concedi l'accesso ai dati di utilizzo. Se il menu non si apre:

       adb shell appops set it.lumen.tv GET_USAGE_STATS allow

## La barra delle app
- Tieni premuto OK su un'app della barra per spostarla (sinistra/destra, OK conferma) o toglierla (giù).
- In "Tutte le app" tieni premuto OK per aggiungerla, toglierla, aprirla o disinstallarla. Massimo 10 nella barra.

L'icona in alto a destra apre le impostazioni della TV. Con "Foto e chiavi dal telefono" puoi mandare nome e foto del profilo.

I loghi dei voti vengono da Simple Icons; i marchi restano dei rispettivi proprietari.

## Usarla come Home
Prova "Imposta come Home" nelle impostazioni di Lumen. Se la TV non lo permette:

    adb shell cmd package set-home-activity it.lumen.tv/.MainActivity

Alcuni Google TV ignorano il comando. Si può disattivare il launcher di serie, ma è più rischioso
(tieni adb collegato e prova prima che Lumen si apra):

    adb shell pm disable-user --user 0 com.google.android.apps.tv.launcherx
    adb shell pm enable com.google.android.apps.tv.launcherx      # per tornare indietro

Per rimuovere Lumen: adb uninstall it.lumen.tv (riattiva prima il launcher di serie, se l'avevi spento).

## I tuoi sfondi
Metti le immagini (1920x1080, jpg/png/webp) in assets/sfondi con questi nomi:

    serie-a  premier-league  la-liga  bundesliga  ligue-1  formula-1  motogp

Esempio: assets/sfondi/serie-a.jpg. Poi ricompila su Ubuntu o WSL:

    sudo apt install default-jdk python3 aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
    VERSION_CODE=2 ./build.sh

La chiave di firma (lumen.keystore) non è nel repository: tienila al sicuro e copiala accanto a build.sh
prima di compilare. Senza, lo script ne crea una nuova e per aggiornare l'app sulla TV devi prima disinstallarla.

## Scaricarla dalla TV
Installa Downloader (di AFTVnews), consentigli di installare app sconosciute e apri:

    https://github.com/blvckroby/tvlauncher/releases/latest/download/Lumen.apk

Font: Inter, licenza SIL Open Font License 1.1.
