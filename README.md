# DabbaBol

DabbaBol is a voice-first tiffin order book for home cooks. A cook can pause or resume a customer's lunch or dinner on a specific day and ask how many tiffins to prepare.

## Run with Docker

```sh
docker compose up --build
```

Open [DabbaBol on localhost](http://localhost:3000). The app opens with six sample customers and needs no account, database, API key, or environment file.

For local development with Node.js 22, use `npm start`. Run the command-flow tests with `npm test`.

The Node server defaults to port 3000. Set the optional `PORT` environment variable before starting Node to use another port. `.env.example` lists the default for reference.

## Try the demo

1. Select **Tomorrow** to see six lunches and six dinners.
2. Tap **बोलकर बताइए** and say “Kal Neha ka lunch band, dinner chalu.” You can also type the command or select **Try the Neha example**.
3. Reply “Gupta.” The assistant reads back the customer, date, lunch pause, and dinner status. You can say “Nahi, Sharma” to correct the name or “Rehne do” to discard the draft.
4. Say “Haan” or select **Confirm change**. Tomorrow now has five lunches and six dinners. The day after still has six of each.
5. Ask “Kal lunch ke kitne dabbe?” or type “कल lunch के कितने डब्बे?” The app reports five lunches.

## Voice and storage

The app uses the browser's Web Speech APIs for speech recognition and readback. Choose Hindi/Hinglish or English (India). The browser may require microphone permission and internet access for speech recognition. If the service fails or the app misses two replies, the same workflow works through typing and on-screen choices.

The command parser handles meal counts and date-specific edits using the six sample customers. The order book uses the India time zone, asks for confirmation before applying edits, and stores confirmed changes in the current browser's local storage.
