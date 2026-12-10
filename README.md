# CineGo - Cinema Booking System

CineGo is a full-stack cinema booking system developed
as a university group project by six team members.

## Technology Stack

### Frontend
- React
- Vite
- JavaScript
- HTML5
- CSS3
- React Router
- Axios
- Lucide React

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- Socket.IO
- JWT
- bcrypt

### Testing and DevOps
- Mocha
- Chai
- Supertest
- Docker
- Docker Compose
- Nginx
- GitHub Actions

## Project Modules

| Member | Module | Branch |
|--------|--------|--------|
| 1 | User Management | feature/users |
| 2 | Movie Management | feature/movies |
| 3 | Cinema and Hall Management | feature/cinemas |
| 4 | Showtime Management | feature/showtimes |
| 5 | Seat Management | feature/seats |
| 6 | Booking Management | feature/bookings |

## Project Structure

```text
CineGo/
├── .github/workflows/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── modules/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── context/
│   │   ├── hooks/
│   │   └── utils/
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
│   ├── utils/
│   ├── seeds/
│   ├── tests/
│   ├── app.js
│   ├── server.js
│   └── Dockerfile
├── docs/
├── docker-compose.yml
└── README.md
```

## Prerequisites

Install the following software:

- Git
- Node.js 26
- Docker Desktop
- Visual Studio Code

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/SLAash-Maxx/CineGo.git
cd CineGo
```

### 2. Run Using Docker

Start Docker Desktop and run:

```bash
docker compose up -d --build
```

### 3. Access the Application

- Customer Website: http://localhost:8080
- Admin Panel: http://localhost:8080/admin
- API Health Check: http://localhost:8080/api/health

### 4. Stop the Application

```bash
docker compose down
```

Do not use docker compose down -v unless you
intentionally want to delete the database volume.

## Local Development

### Start MongoDB

```bash
docker compose up -d mongodb
```

### Backend Setup

Open a terminal:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Backend URL: http://localhost:5000

### Frontend Setup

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

```powershell
cd backend
npm.cmd test
```

All members must write automated tests for
their assigned modules.

## GitHub Workflow

- main: Stable project version
- develop: Integration branch
- feature/*: Individual module development

After the team branches have been created,
switch to your assigned branch.

Example:

```bash
git fetch origin
git switch feature/bookings
```

Commit and push your changes:

```bash
git add .
git commit -m "Describe your changes"
git push origin feature/bookings
```

Create a pull request to the develop branch.

Never push directly to main.

## Project Documentation

- [Database Schema](docs/database-schema.md)
- [API Contracts](docs/api-contracts.md)
- [Member Responsibilities](docs/member-responsibilities.md)

## Development Rules

- Follow the shared project structure.
- Follow the database schema and API contracts.
- Use reusable UI components.
- Validate all user inputs.
- Write automated tests.
- Use meaningful Git commit messages.
- Never commit .env files or passwords.
- Never commit node_modules.
- Coordinate changes to shared files.

## Project Status

Shared project foundation prepared.

Individual module implementation is pending.

The Docker configuration is intended for local
development, not public production deployment.

Payments will be simulated.

Developed for academic purposes.