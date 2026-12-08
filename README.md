# Norm's Bucketlist

UNC Charlotte campus traditions tracker for students.

## Project Structure

- `/src` - Node.js/Express backend
- `/frontend` - React web app (Vite)
- `/tests` - Jest integration tests
- `/uploads/traditions` - tradition banners, served publicly at `/uploads/traditions/...`
- `/uploads/photos` - students' entry photos and avatars (gitignored), served only to their owner through `GET /api/photos/:name`
- `/.github` - Project documentation

## Tech Stack

**Backend:**
- Node.js + Express.js
- PostgreSQL database
- Prisma ORM
- sharp, which re-encodes every uploaded image as WebP without its metadata
- Jest for testing
- dotenv for environment variables

**Frontend:**
- React + Vite
- Axios for API calls

## Setup Instructions

### Prerequisites
- Node.js (v18+)
- PostgreSQL (with pgAdmin)
- Git

### Backend Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
   *Note: This automatically generates the Prisma Client via postinstall script*

2. **Configure database:**
   - Copy `.env.example` to `.env`
   - Update `DATABASE_URL` with your PostgreSQL credentials:
     ```
     DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/norms_bucketlist
     ```
   - Set `JWT_SECRET` to a random string of at least 32 characters. It is required: the server will not start without it.

3. **Set up PostgreSQL database:**
   - Open pgAdmin and start your PostgreSQL server
   - Create a database named `norms_bucketlist` (or match your DATABASE_URL)
   - Verify the server is running on port 5432 

4. **Create the tables and seed them:**
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   ```
   The first applies the migrations; the second adds the admin account (`admin@charlotte.edu` / `admin123`, local only) and the 18 traditions.

5. **Run tests:**
   ```bash
   npm test
   ```
   Tests use their own database, named after the one in `DATABASE_URL` with `_test` appended (e.g. `norms_bucketlist_test`). It is created and migrated automatically and emptied before each test file; your development data is never touched.

6. **Start backend server:**
   ```bash
   npm start
   ```
   Server runs on `http://localhost:3000`

### Frontend Setup
   
   Ensure the backend is still running, open a new terminal (or tab) and run the following commands:

1. **Navigate to frontend:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start dev server:**
   ```bash
   npm run dev
   ```
   Frontend runs on `http://localhost:5173`

4. **Try it on a phone (optional):** with the phone on the same network, run
   ```bash
   npm run dev -- --host
   ```
   and open `http://<your computer's address>:5173` on the phone. Vite prints the address.

## Development

- Backend API: Port 3000
- Frontend dev server: Port 5173
- PostgreSQL: Port 5432

### Useful Database Commands

- `npm run db:migrate` - Create and apply new database migrations
- `npm run db:reset` - Reset database and apply all migrations (removes all data)
- `npm run db:studio` - Open Prisma Studio to view/edit database in browser
- `npm run db:push` - Push schema changes without creating migration files

