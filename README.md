# Travel Pro — Travel Agency Management System

A full-stack educational project that automates the day-to-day operations of a travel agency. It supports tour discovery, reservations, traveler management, payment records, documents, notifications, and reporting through role-based dashboards.

## Features

| Role | Capabilities |
| --- | --- |
| Client | Browse and filter tours, book for multiple travelers, track reservation status, view payments and download documents. |
| Employee | Manage tours and reservations, register customers and book on their behalf, record payments, view reports. |
| Administrator | Manage users and reference data, oversee operations, access management analytics. |

Payments are recorded or simulated for demonstration; there is no real payment gateway or automatic refund integration. The application is an educational prototype, not a production-ready booking or financial system.

## Technology stack

- **Backend:** Java 25, Spring Boot 4.1.1, Spring MVC, Spring Security, JWT, Spring Data JPA, Hibernate, Lombok.
- **Database:** PostgreSQL 15, JDBC, Flyway migrations.
- **Frontend:** React 18, React Router, Axios, Vite, Tailwind CSS.
- **Documents and reports:** pdfmake (PDF), xlsx (Excel).
- **Infrastructure:** Docker, Docker Compose, Nginx.
- **API and testing:** SpringDoc OpenAPI / Swagger UI, Maven, integration tests.

## Architecture

The backend is organized as a modular monolith:

| Module | Responsibility |
| --- | --- |
| `shared-kernel` | Shared enums, reference entities and exception handling. |
| `user-module` | Accounts, JWT authentication and role-based access control. |
| `tour-module` | Tours, hotels, reference data and availability management. |
| `booking-module` | Reservations, travelers, payments, documents and notifications. |
| `app-module` | Application entry point, security configuration, database migrations and integration tests. |

```mermaid
flowchart LR
    Browser[React browser app] --> Nginx
    Nginx -->|/api| Backend[Spring Boot API]
    Backend --> PostgreSQL
```

The backend owns validation and business rules. Reservation creation checks the latest availability under a pessimistic database lock and saves the reservation, travelers and seat changes in one transaction. JWT authentication and role checks protect the API. Flyway manages the database schema.

## Quick start with Docker Compose

Requirements: Docker with the Compose plugin.

1. Copy the example configuration:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env`.

2. Edit the new, local `.env` file. Set a unique `POSTGRES_PASSWORD` and a randomly generated `JWT_SECRET` of at least **32 bytes**. Do not commit this file or reuse credentials from another system.

3. Build and start the application:

   ```bash
   docker compose up --build -d
   docker compose ps
   ```

4. Open [http://localhost](http://localhost). The API listens at [http://localhost:8080](http://localhost:8080), and Swagger UI is available at [http://localhost:8080/swagger-ui/index.html](http://localhost:8080/swagger-ui/index.html).

The default configuration binds HTTP ports to localhost, and PostgreSQL is available only within the Compose network. Start with a new database and use fictional users and traveler details when demonstrating the project.

### Try the different roles locally

Register a demo account through the UI. A new public registration has the client role. A fresh database has no preconfigured administrator credentials. If you want to explore the administrator dashboard in your own disposable local database, register a separate demo account, then use the local database console to promote that account:

```bash
docker compose exec postgres sh
psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'admin@example.test';
```

Replace the example email with the **demo account you registered**. Exit psql with `\q`, exit the container shell, sign out and sign in again. The administrator can then create demo employee and client accounts through the interface. Do not use manual role updates as a production account-management workflow.

### Data and logs

Compose creates a named PostgreSQL volume automatically. It is not stored in Git.

```bash
docker compose logs -f backend
docker compose down
```

The ordinary `down` command preserves data. Do not use `down -v` unless you intend to delete the database volume.

If you already have data from an earlier version with an external named volume, keep that volume. Before replacing your Compose configuration, identify its name with `docker inspect travel-agency-db`. To reuse it, create a **local, untracked** `docker-compose.override.yml`:

```yaml
volumes:
  postgres_data:
    external: true
    name: YOUR_EXISTING_VOLUME_NAME
```

Replace the placeholder with your existing volume name. The default configuration uses a fresh volume; it does not migrate existing data automatically.

## Local development

Requirements: JDK 25, PostgreSQL 15 or a compatible version, Node.js 20+ and npm.

Set environment variables in the terminal running Java: `DB_URL` (defaults to `jdbc:postgresql://localhost:5432/travel_agency_db`), `DB_USERNAME` (defaults to `postgres`), and the required `DB_PASSWORD` and `JWT_SECRET`. Flyway runs on startup; Hibernate validates the schema.

```bash
./mvnw clean test
./mvnw -pl app-module -am package -DskipTests
java -jar app-module/target/app-module-0.0.1-SNAPSHOT.jar
```

On Windows use `mvnw.cmd` instead of `./mvnw`.

In a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

Vite serves the frontend at [http://localhost:5173](http://localhost:5173) and proxies API requests to the local backend. To build the production frontend:

```bash
npm run build
npm test
```

## Testing and privacy

The integration tests cover authentication and access control, tours and reference data, reservations, payments and concurrent booking. Use only synthetic data. Keep local credentials, database exports, and personal or academic documents out of the repository.

This repository contains source code for the educational project. It is not intended for handling real customer data without additional security, privacy, operational, and payment-processing work.
