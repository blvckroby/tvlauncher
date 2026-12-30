<div align="center">

<img src="docs/img/icon.png" width="112" alt="Icona di Lumen">

# Lumen

**La tua TV, finalmente calma.**
Un launcher per Android TV e Google TV con lo sport in calendario, le Top 10 e le app che scegli tu.

[**⬇️ Scarica l'ultima versione**](https://github.com/blvckroby/tvlauncher/releases/latest/download/Lumen.apk) · [Guida all'installazione](lumen/README.md)

`Android 8+` · `meno di 1 MB` · `senza pubblicità` · `senza account`

<img src="docs/img/sport.jpg" width="880" alt="Schermata Live Sport">

</div>

## Cosa fa

| | |
|---|---|
| ⚽ **Live Sport** | Calendario di Serie A, Premier, Liga, Bundesliga, Ligue 1, coppe europee, Formula 1 e MotoGP, con stemmi, colori delle squadre e puntino rosso sulle dirette. Apre l'app del canale: Lumen non trasmette. |
| 🎬 **Film e Serie TV** | Top 10 in streaming in Italia, con trama, durata e voti (IMDb, Rotten Tomatoes, Metacritic e altri, quando disponibili). |
| 📌 **Barra delle app** | Fino a 10 app. Tieni premuto OK per spostarle o toglierle. |
| 🗂️ **Tutte le app** | Riquadri 16:9, app di sistema nascoste. Tieni premuto OK per aggiungere alla barra, aprire o disinstallare. |
| 🔌 **Sorgenti** | Gli ingressi HDMI in ordine di porta, con i loghi di PlayStation, Xbox, Switch e Fire TV. |
| 📱 **Dal telefono** | QR code per inviare chiavi, nome e foto del profilo. |

## Schermate

| Film e Serie TV | Tutte le app |
|---|---|
| <img src="docs/img/film.jpg" alt="Film e Serie TV"> | <img src="docs/img/app.jpg" alt="Tutte le app"> |
| **Opzioni di un'app** | **Sorgenti** |
| <img src="docs/img/menu.jpg" alt="Menu app"> | <img src="docs/img/sorgenti.jpg" alt="Sorgenti"> |
| **Impostazioni** | **Collega il telefono** |
| <img src="docs/img/impostazioni.jpg" alt="Impostazioni"> | <img src="docs/img/qr.jpg" alt="QR code"> |

<sub>Schermate vere da una TV con Lumen 1.0.23. Loghi, locandine e nomi appartengono ai rispettivi proprietari.</sub>

## Rispetto alla Home di serie

| | Google TV di serie, in genere | Lumen |
|---|---|---|
| Contenuti sponsorizzati | Presenti nella Home | Nessuno |
| App | Tra righe di consigli | Sempre in basso, nel tuo ordine |
| Sport | Mescolato ai consigli | Calendario dedicato |
| Voti | Nella scheda del titolo | Subito in Home |
| Configurazione | Telecomando o account | Dal telefono, senza account |
| Peso dell'app (APK) | 24,6 MB | **0,62 MB** |

Peso misurato su una Haier con Google TV (Android 14), Lumen 1.0.23; Lumen usa il motore web già presente in Android. L'aspetto della Home di serie cambia secondo modello e versione.

## Installazione rapida

**Dalla TV** con l'app Downloader:

```
github.com/blvckroby/tvlauncher/releases/latest/download/Lumen.apk
```

**Dal computer** con adb:

```bash
adb connect IP-DELLA-TV:5555
adb install -r Lumen.apk
```

Dalla versione 1.0.26 Lumen controlla da sola se c'è una versione nuova e la installa dopo la tua conferma.

Per impostarla come Home, le chiavi API e la compilazione vedi la [guida](lumen/README.md).

## Chiavi (gratuite)

| Chiave | A cosa serve |
|---|---|
| [TMDB](https://www.themoviedb.org/settings/api) | Film e serie. Necessaria per quella sezione. |
| [MDBList](https://mdblist.com) | Più voti. Facoltativa. |
| [football-data.org](https://www.football-data.org) | Più partite. Facoltativa. |

## Privacy

Nessuna pubblicità e nessuna statistica propria. Le chiavi restano sulla TV. Per mostrare i contenuti Lumen interroga TMDB, TheSportsDB, Jolpica, football-data.org, Open-Meteo, MDBList, Wikidata e Cinemeta.

## Note

Progetto indipendente, non affiliato a Google, alle leghe, alle emittenti o ai servizi citati; marchi e loghi appartengono ai rispettivi proprietari. This product uses the TMDB API but is not endorsed or certified by TMDB. Disponibilità in streaming: JustWatch. Font Inter, licenza SIL OFL.
