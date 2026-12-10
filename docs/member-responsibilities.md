# CineGo Member Responsibilities

## Project Overview

CineGo is a full-stack cinema booking system
developed by a team of six members.

Each member is responsible for developing,
testing and documenting their assigned module.

## Member 1: User Management

Branch: feature/users

Frontend: src/modules/users/

Responsibilities:
- Customer registration
- Customer and admin login
- User profile management
- Admin user management
- JWT authentication
- Role-based access control
- User CRUD operations
- Module testing

Database:
- Users

## Member 2: Movie Management

Branch: feature/movies

Frontend: src/modules/movies/

Responsibilities:
- Movie listing
- Movie search and filtering
- Movie details
- Admin movie management
- Movie CRUD operations
- Module testing

Database:
- Movies

## Member 3: Cinema and Hall Management

Branch: feature/cinemas

Frontend: src/modules/cinemas/

Responsibilities:
- Cinema listing
- Cinema details
- Cinema branch management
- Hall management
- Cinema and hall CRUD operations
- Module testing

Database:
- Cinemas
- Halls

## Member 4: Showtime Management

Branch: feature/showtimes

Frontend: src/modules/showtimes/

Responsibilities:
- Movie showtime listing
- Showtime selection
- Schedule management
- Ticket price management
- Prevent overlapping schedules
- Showtime CRUD operations
- Module testing

Database:
- Showtimes

## Member 5: Seat Management

Branch: feature/seats

Frontend: src/modules/seats/

Responsibilities:
- Cinema hall seat layout
- Interactive seat selection
- Seat availability
- Temporary seat reservations
- Real-time seat availability updates
- Admin seat management
- Seat CRUD operations
- Module testing

Database:
- Seats
- Seat Reservations (shared integration)

## Member 6: Booking Management

Branch: feature/bookings

Frontend: src/modules/bookings/

Responsibilities:
- Booking summary
- Booking confirmation
- Simulated payment
- Digital ticket generation
- Customer booking history
- Booking cancellation
- Admin booking management
- Prevent duplicate bookings
- Booking CRUD operations
- Module testing

Database:
- Bookings
- Seat Reservations (shared integration)

## Common Foundation

The shared project foundation includes:

- Frontend and backend configuration
- MongoDB configuration
- Docker configuration
- Shared customer and admin layouts
- Reusable UI components
- Common theme and styling
- API and Socket.IO configuration
- Database schema documentation
- API contracts
- Automated testing configuration
- CI/CD configuration

## Individual Member Requirements

Each member must:

1. Develop their assigned frontend pages.
2. Create their Mongoose models.
3. Implement backend controllers and routes.
4. Implement CRUD operations.
5. Validate inputs and handle errors.
6. Follow authentication and authorization rules.
7. Write automated tests.
8. Follow the shared UI design.
9. Follow database and API contracts.
10. Document their implementation.
11. Maintain meaningful Git commits.
12. Demonstrate their individual contribution.

## GitHub Workflow

- main: Stable project version
- develop: Integration branch
- feature/*: Individual development branches

Development Rules:

1. Never push directly to main.
2. Work on the assigned feature branch.
3. Commit changes regularly.
4. Use meaningful commit messages.
5. Create pull requests to develop.
6. Review and test changes before merging.
7. Coordinate changes to shared files.
8. Never commit passwords or .env files.
9. Never commit node_modules.
10. Resolve integration issues as a team.