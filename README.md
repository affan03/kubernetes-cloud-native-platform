# Professional Note-Keeping Application

A modern 3-tier note-keeping application built with React, Node.js/Express, and PostgreSQL. This application provides a complete solution for managing personal notes with user authentication, categorization, archiving, and search functionality.

## Architecture

This application follows a **3-tier architecture**:

1. **Presentation Tier (Frontend)**: React-based single-page application
2. **Application Tier (Backend)**: Node.js/Express REST API
3. **Data Tier (Database)**: PostgreSQL relational database

## Features

### Core Features
- 🔐 User authentication (Register/Login with JWT)
- 📝 Full CRUD operations for notes
- 🎨 Rich text editor with formatting (bold, italic, headers, lists, colors, etc.)
- 🏷️ Tag system with custom colors
- 📦 Archive/unarchive notes
- 📌 Pin important notes
- 🔍 Advanced search (title, content, tags)
- 📊 Statistics dashboard

### Advanced Features
- ⚡ Priority levels (Low, Normal, High, Urgent)
- ✅ Status tracking (Active, Completed, On Hold)
- 📅 Due dates with overdue indicators
- 🎨 Custom note colors
- 📈 Word count tracking
- 🏷️ Multiple tags per note
- 📂 Category organization
- 🔄 Advanced sorting (by date, title, priority, due date)
- 🎯 Multi-filter system (category, priority, status, tags, archived, pinned)
- 📊 Real-time statistics
- 💾 Rich content storage (JSON format for formatted text)

## Tech Stack

### Frontend
- React 18
- React Router DOM
- React Quill (Rich text editor)
- React Icons
- Axios for API calls
- date-fns for date formatting
- Modern CSS with gradients and animations

### Backend
- Node.js
- Express.js
- PostgreSQL (pg driver)
- JWT for authentication
- bcryptjs for password hashing
- express-validator for input validation

### Database
- PostgreSQL 15
- Relational schema with users and notes tables
- Automatic timestamp management
- Indexes for performance optimization

## Project Structure

```
.
├── backend/                 # Backend API
│   ├── config/             # Database configuration
│   ├── controllers/        # Request handlers
│   ├── middleware/         # Authentication middleware
│   ├── migrations/         # Database schema and migrations
│   ├── routes/             # API routes
│   ├── server.js           # Express server entry point
│   └── package.json
├── frontend/               # React frontend
│   ├── public/             # Static files
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── context/        # React context (Auth)
│   │   ├── services/       # API service layer
│   │   ├── App.js          # Main app component
│   │   └── index.js        # Entry point
│   └── package.json
├── docker-compose.yml      # Docker orchestration
└── README.md
```

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v15 or higher)
- npm or yarn
- Docker and Docker Compose (optional, for containerized deployment)

## Installation & Setup

### Option 1: Local Development (Without Docker)

#### 1. Database Setup

```bash
# Install PostgreSQL and create database
createdb notes_db

# Or using psql
psql -U postgres
CREATE DATABASE notes_db;
```

#### 2. Backend Setup

```bash
cd backend
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your database credentials
# Run migrations
npm run migrate

# Start the server
npm run dev  # Development mode with nodemon
# or
npm start    # Production mode
```

#### 3. Frontend Setup

```bash
cd frontend
npm install

# Start the development server
npm start
```

The frontend will run on `http://localhost:3000` and the backend on `http://localhost:5000`.

### Option 2: Docker Compose (Recommended)

```bash
# Build and start all services
docker-compose up --build

# Or run in detached mode
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

This will start:
- PostgreSQL on port 5432
- Backend API on port 5000
- Frontend on port 3000

## Environment Variables

### Backend (.env)

```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=notes_db
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=your-secret-key-change-in-production
NODE_ENV=development
```

### Frontend

Create a `.env` file in the frontend directory:

```env
REACT_APP_API_URL=http://localhost:5000/api
```

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register a new user
  ```json
  {
    "username": "user123",
    "email": "user@example.com",
    "password": "password123"
  }
  ```

- `POST /api/auth/login` - Login user
  ```json
  {
    "username": "user123",
    "password": "password123"
  }
  ```

### Notes (Requires Authentication)

- `GET /api/notes` - Get all notes
  - Query params: `category`, `archived`, `priority`, `status`, `tag`, `pinned`, `sortBy`, `sortOrder`
- `GET /api/notes/stats` - Get user statistics
- `GET /api/notes/categories` - Get all categories
- `GET /api/notes/tags` - Get all tags
- `GET /api/notes/:id` - Get a specific note with tags
- `POST /api/notes` - Create a new note
  ```json
  {
    "title": "My Note",
    "content": "Plain text content",
    "rich_content": "<p>Rich HTML content</p>",
    "category": "Work",
    "priority": "high",
    "status": "active",
    "color": "#ffffff",
    "due_date": "2024-12-31T23:59:59",
    "is_pinned": false,
    "tags": ["important", "work"]
  }
  ```
- `PUT /api/notes/:id` - Update a note (supports partial updates)
- `DELETE /api/notes/:id` - Delete a note

### Health Check

- `GET /health` - Server health status

## Database Schema

### Users Table
- `id` (SERIAL PRIMARY KEY)
- `username` (VARCHAR, UNIQUE)
- `email` (VARCHAR, UNIQUE)
- `password_hash` (VARCHAR)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### Notes Table
- `id` (SERIAL PRIMARY KEY)
- `user_id` (INTEGER, FOREIGN KEY)
- `title` (VARCHAR)
- `content` (TEXT) - Plain text version
- `rich_content` (JSONB) - Rich formatted content
- `category` (VARCHAR, nullable)
- `priority` (VARCHAR) - low, normal, high, urgent
- `status` (VARCHAR) - active, completed, on-hold
- `color` (VARCHAR) - Hex color code
- `due_date` (TIMESTAMP, nullable)
- `is_archived` (BOOLEAN, default: false)
- `is_pinned` (BOOLEAN, default: false)
- `word_count` (INTEGER)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### Tags Table
- `id` (SERIAL PRIMARY KEY)
- `user_id` (INTEGER, FOREIGN KEY)
- `name` (VARCHAR, UNIQUE per user)
- `color` (VARCHAR) - Hex color code
- `created_at` (TIMESTAMP)

### Note Tags Junction Table
- `note_id` (INTEGER, FOREIGN KEY)
- `tag_id` (INTEGER, FOREIGN KEY)
- PRIMARY KEY (note_id, tag_id)

## Usage

### Getting Started
1. **Register/Login**: Create an account or login with existing credentials
2. **Create Notes**: Click "New Note" to create a note with:
   - Title (required)
   - Rich text content with formatting
   - Category, Priority, Status
   - Due date
   - Tags
   - Custom color
   - Pin option

### Note Management
- **View Notes**: All notes displayed in a responsive grid layout
- **Search**: Search across titles, content, and tags
- **Filter**: Advanced filtering by category, priority, status, tags, archived, and pinned
- **Sort**: Sort by date, title, priority, or due date
- **Edit**: Click edit icon to modify any note
- **Pin**: Pin important notes to keep them at the top
- **Archive**: Archive notes to hide them from active view
- **Delete**: Permanently remove notes

### Rich Text Editor
- Format text with bold, italic, underline
- Add headers, lists, and blockquotes
- Insert links, images, and videos
- Use colors and backgrounds
- Text alignment options

### Statistics
- View total notes, active notes, pinned notes
- Track urgent and completed notes
- See word count statistics
- Category breakdown

## Development

### Running Migrations

```bash
cd backend
npm run migrate
```

### Backend Development

```bash
cd backend
npm run dev  # Uses nodemon for auto-reload
```

### Frontend Development

```bash
cd frontend
npm start  # Runs on http://localhost:3000
```

## Production Deployment

### Option 1: GitHub Actions CI/CD (Recommended)

This repository includes GitHub Actions workflows for automated deployment to Azure AKS.

**Quick Setup:**
1. See [`.github/SECRETS.md`](.github/SECRETS.md) for required secrets
2. Follow [`.github/workflows/setup-guide.md`](.github/workflows/setup-guide.md) for complete setup
3. Push to main branch to trigger automatic deployment

**Workflows:**
- **CI**: Lint and validate code
- **Terraform**: Deploy infrastructure (AKS, PostgreSQL, ACR)
- **Build-Push**: Build and push Docker images to ACR
- **Deploy**: Deploy application to Kubernetes

See [`.github/workflows/README.md`](.github/workflows/README.md) for detailed workflow documentation.

### Option 2: Manual Deployment

#### Build Frontend

```bash
cd frontend
npm run build
```

The production build will be in the `build/` directory.

#### Environment Variables

Make sure to set proper environment variables in production:
- Use a strong `JWT_SECRET`
- Set `NODE_ENV=production`
- Configure proper database credentials
- Update CORS settings if needed

### Option 3: Terraform + Kubernetes

See [terraform/README.md](terraform/README.md) for detailed Azure deployment instructions.

## Security Considerations

- Passwords are hashed using bcrypt
- JWT tokens for authentication
- Input validation on both client and server
- SQL injection protection via parameterized queries
- CORS configuration for API security

## Troubleshooting

### Database Connection Issues

- Ensure PostgreSQL is running
- Check database credentials in `.env`
- Verify database exists: `psql -U postgres -l`

### Port Already in Use

- Change ports in `.env` or `docker-compose.yml`
- Kill processes using the ports: `lsof -ti:5000 | xargs kill`

### Migration Errors

- Ensure database exists
- Check database user permissions
- Review migration logs for specific errors

## License

This project is open source and available for educational purposes.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

