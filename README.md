# Edziban

Foodieland is a standalone food-ordering experience for local favourites and global flavours.

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `JWT_SECRET` to a random secret of at least 32 characters and choose a private `SELLER_PASSWORD`.
3. Install dependencies and start the app:

```bash
npm install
npm start
```

The local server runs at <http://localhost:3000>. The SQLite database is created locally and is not tracked by Git.

## Deploy the API to Vercel

Configure `JWT_SECRET`, `SELLER_NAME`, `SELLER_EMAIL`, `SELLER_PASSWORD`, `TURSO_DATABASE_URL`, and `TURSO_AUTH_TOKEN` as deployment environment variables. Never commit `.env` or database files.

The public contact address is `shemabaale1@gmail.com`. Payment instructions are provided by email; no personal phone or mobile-money account details are embedded in the site.
