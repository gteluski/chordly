# Chordly 🎵

A chord chart management PWA for worship bands and musicians. Import, edit, organize, and transpose chord charts in a clean, dark/light themed interface.

## Features

- 📄 **Import .txt chord charts** — Automatically parses Brazilian worship music formats
- 🎹 **Intelligent Transposition** — Transpose chords with correct enharmonic spelling
- 🎸 **Capo Calculator** — See chord shapes when using a capo
- 📋 **Setlist Management** — Organize songs into setlists for worship services
- 🎨 **Color-coded Sections** — Visual section labels (Verso, Refrão, Ponte, etc.)
- 📱 **PWA** — Installable on iOS and Android, works offline
- 🌗 **Dark/Light Mode** — Toggle between themes
- 👥 **Multi-user** — Role-based access (admin, editor, viewer)

## Tech Stack

- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Backend**: Firebase (Authentication + Cloud Firestore + Firebase Storage)
- **PWA**: Custom service worker + manifest.json
- **Fonts**: Outfit (display) + Fira Code (monospace/chords)

## Setup

1. Clone the repo:
   ```bash
   git clone https://github.com/your-username/chordly.git
   cd chordly
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env.local` and fill in your Firebase keys:
   ```bash
   cp .env.example .env.local
   ```

4. Run locally:
   ```bash
   npm run dev
   ```

## Configuração do Firebase

1. Acesse o console do Firebase: https://console.firebase.google.com
2. Selecione seu projeto existente
3. Ative Authentication com e-mail e senha
4. Crie o banco Firestore em modo produção
5. Aplique as regras de segurança do arquivo `firestore.rules`
6. Copie as credenciais do seu app web e preencha o `.env.local`

## Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase API Key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase Auth Domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase Project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase Storage Bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase Messaging Sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase App ID |

## Deploy to Vercel

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) and import your repository
3. Add environment variables in the Vercel dashboard
4. Deploy!

## Project Structure

```
chordly/
├── app/
│   ├── (app)/           # Authenticated app routes
│   │   ├── setlist/     # Setlist management
│   │   ├── repertorio/  # Song library
│   │   ├── editar/      # Import & edit chord charts
│   │   └── configuracoes/ # Settings
│   ├── layout.tsx       # Root layout with providers
│   ├── page.tsx         # Login/register page
│   └── globals.css      # Design system & theme
├── components/          # Reusable UI components
├── lib/
│   ├── firebase.ts      # Firebase client configuration
│   ├── transpose.ts     # Transposition engine
│   ├── parseTxt.ts      # .txt chord chart parser
│   └── types.ts         # TypeScript definitions
├── public/
│   ├── manifest.json    # PWA manifest
│   ├── sw.js            # Service worker
│   └── icons/           # PWA icons
└── firestore.rules      # Firestore Security Rules
```

## License

MIT
