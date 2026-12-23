# Maira Gironi

Sito personale di Maira Gironi, neurologa a Milano. Due versioni, entrambe in italiano e inglese.

| Cartella | Stile |
| --- | --- |
| A: [`v1/`](v1/) | Minimale e chiara, pensata per il telefono |
| B: [`v2/`](v2/) | Cervello e risonanze in falso colore, animata, pensata per il desktop |

Ogni versione è un solo file, `index.html`, che non carica nulla da fuori: si apre con un doppio clic e si pubblica così com'è. L'`index.html` nella radice è la pagina da cui si aprono entrambe.

## Cambiare testi e dati

In cima a `v1/index.html` e `v2/index.html` c'è il blocco **TESTI E DATI DEL SITO**. Basta modificare i valori tra virgolette e salvare. Un valore vuoto (`""`) nasconde la riga o il pulsante corrispondente.

Chi lavora sui sorgenti modifica invece `content.json` e ricompila. Attenzione: la compilazione riscrive `index.html`, comprese le modifiche fatte a mano.

## Compilare

Serve Node 20.11 o successivo.

```sh
cd v2        # oppure v1
npm install
npm run build
```

## Dove mettere le mani nella V2

| File | Cosa contiene |
| --- | --- |
| `src/App.tsx` | Struttura della pagina |
| `src/scan/stage.ts` | Regia: impulsi, cervello 3D, inquadrature legate allo scorrimento |
| `src/scan/renderer.ts` | Falso colore, contorni e lente (WebGL2) |
| `src/scan/volume.ts` | Cervello 3D |
| `src/scan/films.ts` | Copertine dei convegni |
| `src/scan/fibres.ts`, `src/scan/sheets.ts` | Le due copertine disegnate: fibre nervose e sezioni impilate |
| `src/mark.ts` | Logo mg |

Le animazioni sono lente e senza lampeggi, si fermano con il pulsante di pausa e rispettano l'impostazione "riduci movimento" del dispositivo. Dove WebGL2 non c'è, resta un'immagine fissa.

## Licenze di terzi

- Componenti di interfaccia: Motion Primitives di [ibelick](https://21st.dev/@ibelick), licenza MIT, testo in `src/components/ui/LICENCE-motion-primitives.md`.
- Carattere Inter, SIL Open Font License 1.1, testo in `fonts/Inter-LICENSE.txt`. Mac, iPhone e iPad usano l'SF Pro di sistema, che non è incluso.
