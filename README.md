# Digital Heroes frontend

React, Vite, Tailwind CSS, and Lucide React frontend for the Digital Heroes Web-to-Print Platform.

## Run the app

The frontend gets its site content from the Express API at `/api/site-content`. In development, Vite proxies `/api` to `http://localhost:5000`. Start the backend with a configured `MONGO_URI`, then publish the initial site content to MongoDB once:

```sh
# in ../backend
npm install
npm run seed:site-content
npm run dev

# in ./frontend
npm install
npm run dev
```

If the API is hosted at a different address, set `VITE_API_BASE_URL` to its API base (for example `https://example.com/api`). There is no local content fallback: when the API or MongoDB is unavailable, the app reports that site content could not be loaded.

## Build

```sh
npm run build
```
