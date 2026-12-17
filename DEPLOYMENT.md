# Deploy Chat Connect for free

This project has a Vite/React frontend, a Spring Boot 3 backend (Java 17), and
uses MySQL. The steps below deploy the frontend to Vercel and the backend to
Render. A managed MySQL-compatible database is separate from both services;
TiDB Cloud Starter is one free option. Free-plan limits can change, so check
the provider's current terms before relying on it for important data.

## 1. Push the project to GitHub

Vercel and Render deploy from a Git repository. Push this project to a GitHub
repository and make sure both `chat-connect-frontend` and
`chat-connect-backend` are included.

## 2. Create the database

Create a TiDB Cloud Starter cluster, create a database named `chat_connect`,
and copy its host, port, username, and password. TiDB Cloud Starter requires a
TLS connection. Use the host and username exactly as shown in its connection
instructions; the username may not be just `root`. Your hosted database starts
empty; existing data in your local MySQL database is not copied automatically.

The backend uses environment variables for the JDBC connection. The URL format
for TiDB is:

```text
jdbc:mysql://<HOST>:4000/chat_connect?sslMode=VERIFY_IDENTITY
```

Configure TiDB's network access rules to accept connections from your Render
service. Render Free does not provide fixed outbound IP addresses, so check
the database provider's current guidance before opening network access broadly.
If you use a broad allowlist such as `0.0.0.0/0` for a student demo, the
database is reachable from the internet; use a unique, strong password and
TLS, and do not store sensitive data in it.

## 3. Deploy the backend to Render

1. In Render, create a **New Web Service** and connect the GitHub repository.
2. Set **Root Directory** to `chat-connect-backend`.
3. Select **Docker** as the runtime and the **Free** instance type.
4. Add these environment variables in Render's Environment settings:

   | Key | Value |
   | --- | --- |
   | `SPRING_DATASOURCE_URL` | `jdbc:mysql://<HOST>:4000/chat_connect?sslMode=VERIFY_IDENTITY` |
   | `SPRING_DATASOURCE_USERNAME` | TiDB username |
   | `SPRING_DATASOURCE_PASSWORD` | TiDB password |
   | `JWT_SECRET` | A new Base64-encoded random secret (see below) |
   | `APP_CORS_ALLOWED_ORIGINS` | Your exact Vercel site origin, e.g. `https://chat-connect-demo.vercel.app` |
   | `APP_COOKIE_SECURE` | `true` |

   `PORT` is assigned by Render and is read by the application automatically.
   The database schema setting defaults to `update`, so a service restart will
   not delete the tables and data. For a small project this creates/updates
   tables automatically; use a migration tool before making production schema
   changes.

   Generate `JWT_SECRET` locally in PowerShell; paste the output directly into
   Render and do not commit it:

   ```powershell
   $bytes = New-Object byte[] 32
   [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
   [Convert]::ToBase64String($bytes)
   ```

5. Wait for the first deployment to finish and copy the service URL, for
   example `https://chat-connect-api.onrender.com`.

## 4. Deploy the frontend to Vercel

1. In Vercel, import the same GitHub repository.
2. Set **Root Directory** to `chat-connect-frontend`.
3. Use the Vite defaults: build command `npm run build`, output directory
   `dist`, and install command `npm install`.
4. Add these environment variables for Production (and Preview if you want
   preview deployments to work):

   | Key | Value |
   | --- | --- |
   | `VITE_REACT_APP_PUBLIC_SOCKET_ENDPOINT` | Your Render URL plus `/ws`, e.g. `https://chat-connect-api.onrender.com/ws` |

   The frontend's REST API is proxied through Vercel using the Render URL in
   `chat-connect-frontend/vercel.json`. This keeps the browser's JWT cookie
   first-party on the Vercel origin, avoiding browser third-party-cookie
   blocking. If your Render service URL changes, update the REST rewrite
   destination in that file and redeploy. Do not set
   `VITE_REACT_APP_REST_BASE_URL` for the Vercel deployment.

5. Deploy and copy the Vercel production URL.

## 5. Connect the two deployments

In Render, set `APP_CORS_ALLOWED_ORIGINS` to the exact Vercel production
origin, with no trailing slash, then save the variable and redeploy. For
example: `https://chat-connect-demo.vercel.app`.

Open the Vercel site and test registration, login, refresh, logout, and
real-time chat. REST requests use the same-origin Vercel proxy, while the
WebSocket connects directly to Render. Keep the JWT cookie HttpOnly and Secure;
do not disable either attribute as a workaround.

## Free-plan limitations

- Render Free web services sleep after 15 minutes without inbound traffic.
  The first request after sleep can take about a minute. WebSocket connections
  also close when the service sleeps. The frontend now checks the backend's
  health endpoint on load and displays a startup message while the service wakes.
- Render Free services have limited monthly instance hours and resources.
- Database free-tier storage, connections, network requirements, and quotas
  depend on the database provider and may change.
- Never use `drop-and-create` with a hosted database; it deletes the schema
  and data on startup. This project now defaults to `update`.

## Local frontend environment

For local development, copy `chat-connect-frontend/.env.example` to
`chat-connect-frontend/.env.local`. Set the backend REST URL and SockJS
endpoint there. The backend allows both `http://localhost:5173` and
`http://127.0.0.1:5173` by default. If you set `APP_CORS_ALLOWED_ORIGINS`
locally, include whichever of those origins you use. Generate a separate
`JWT_SECRET` for local backend runs and provide it as an environment variable
before starting Spring Boot; use your local MySQL credentials for
`SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD`. Keep
`.env.local` and all real credentials out of Git.

## Official provider guides

- [Render Docker deploys](https://render.com/docs/docker)
- [Render Free services and limits](https://render.com/docs/free)
- [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [TiDB Java/JDBC connection guide](https://docs.pingcap.com/developer/dev-guide-sample-application-java-jdbc/)
