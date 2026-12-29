# CineGo - Cinema Booking System

[![CineGo CI](https://github.com/SLAash-Maxx/CineGo/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/SLAash-Maxx/CineGo/actions/workflows/ci.yml)
[![CineGo CD](https://github.com/SLAash-Maxx/CineGo/actions/workflows/cd.yml/badge.svg?branch=develop)](https://github.com/SLAash-Maxx/CineGo/actions/workflows/cd.yml)

CineGo is a full-stack cinema booking system developed
as a university group project by six team members.

The system combines cinema management, movie scheduling,
real-time seat availability, secure authentication,
and booking management.

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React, Vite, JavaScript, HTML5, CSS3 |
| UI & Networking | React Router, Axios, Lucide React |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Real-Time | Socket.IO |
| Security | JWT, bcrypt |
| Testing | Mocha, Chai, Supertest, Node.js Test Runner |
| DevOps | Docker, Nginx, GitHub Actions, GHCR |

## Project Modules

| Member | Module | Branch |
|--------|--------|--------|
| 1 | User Management | feature/users |
| 2 | Movie Management | feature/movies |
| 3 | Cinema and Hall Management | feature/cinemas |
| 4 | Showtime Management | feature/showtimes |
| 5 | Seat Management | feature/seats |
| 6 | Booking Management | feature/bookings |

## Key Features

- Customer and administrator interfaces.
- JWT authentication and role-based authorization.
- Movie, cinema, hall, and showtime management.
- Seat availability and temporary seat reservations.
- Real-time communication using Socket.IO.
- Booking CRUD APIs and ownership validation.
- Atomic MongoDB transactions.
- Concurrent booking and double-booking protection.
- Automatic booking expiry and seat release.
- Simulated payment and digital ticket interfaces.
- Automated testing and CI/CD pipelines.

## Project Structure

```text
CineGo/
├── .github/workflows/
├── frontend/
│   ├── src/
│   ├── tests/
│   ├── Dockerfile
│   └── nginx.conf
├── backend/
│   ├── config/
│   ├── models/
│   ├── controllers/
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   ├── sockets/
│   ├── tests/
│   ├── app.js
│   ├── server.js
│   └── Dockerfile
├── docs/
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Git
- Node.js 26
- Docker Desktop
- Visual Studio Code

## Getting Started

Clone the repository:

```bash
git clone https://github.com/SLAash-Maxx/CineGo.git
cd CineGo
git switch develop
```

Start Docker Desktop and run:

```bash
docker compose up -d --build
```

### Application URLs

| Service | URL |
|---------|-----|
| Customer Website | http://localhost:8080 |
| Admin Panel | http://localhost:8080/admin |
| API Health Check | http://localhost:8080/api/health |

Stop the application:

```bash
docker compose down
```

Do not use `docker compose down -v` unless you
intend to delete the database volume.

## Local Development

Start MongoDB:

```powershell
docker compose up -d mongodb
```

### Backend

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Backend URL: http://localhost:5000

Configure the required environment variables before
starting the backend. MongoDB replica set support
is required for booking transactions.

### Frontend

Open a separate terminal from the project root:

```powershell
cd frontend
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Frontend URL: http://localhost:5173

The commands above are intended for Windows PowerShell.

## Automated Testing

Run from the project root:

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
```

Database-backed booking integration tests require
a separate MongoDB replica set test instance.

### Latest Local Regression Results

Verification date: 29 December 2026.

| Component | Passed | Failed | Pending |
|-----------|-------:|-------:|--------:|
| Backend | 467 | 0 | 129 |
| Frontend | 474 | 0 | 0 |
| Total | 941 | 0 | 129 |

- Production build: Successful.
- Feature branch CI: Passed.

These results include database-backed booking tests
enabled during the verification run. Pending tests
were not executed.

Testing covers validation, authentication, authorization,
REST APIs, database transactions, concurrency,
Socket.IO communication, and frontend utilities.

## CI/CD Pipeline

GitHub Actions automates:

- Backend and frontend testing.
- Frontend production builds.
- Docker configuration and image build verification.
- Container image publishing to GHCR.
- Container-based deployment verification.
- Application health checks.

## GitHub Workflow

- `main`: Stable project version.
- `develop`: Integration branch.
- `feature/*`: Individual module development.

All members must work on their assigned branches,
use meaningful commits, and create pull requests
to `develop`.

Required CI checks must pass before merging.
Never push directly to `main`.

## Project Documentation

- [Database Schema](docs/database-schema.md)
- [API Contracts](docs/api-contracts.md)
- [Member Responsibilities](docs/member-responsibilities.md)

## Development Rules

- Follow shared API contracts and project structure.
- Validate inputs and protect restricted operations.
- Write automated tests.
- Coordinate changes to shared files.
- Never commit `.env` files, passwords, or `node_modules`.
- Preserve individual contribution history.

## Project Status

**Current phase: Feature Integration and System Testing**

Core booking APIs, database transactions, authentication,
automatic expiry, and real-time booking events have
been implemented.

Live booking frontend integration, digital ticket
integration, browser end-to-end testing, and final
system verification are in progress.

Payments are simulated for academic demonstration.
No real financial transactions are processed.

Docker supports local development and container-based
delivery verification. Permanent public production
hosting is not configured.

---

Developed for academic purposes.
