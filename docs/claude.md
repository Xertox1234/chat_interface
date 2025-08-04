# Claude AI Assistant - Learning Platform Context

## Project Overview
This is an interactive learning platform for programming education. The project uses a modern tech stack with React 19, TypeScript, Vite, Tailwind CSS 4, Express, and PostgreSQL.

## Development Commands

### Backend Commands
```bash
cd backend
npm run dev          # Start development server with nodemon
npm run build        # Compile TypeScript to JavaScript  
npm run start        # Start production server
npm run test         # Run tests (when implemented)
```

### Frontend Commands  
```bash
cd frontend
npm run dev          # Start Vite dev server (port 9001)
npm run build        # Build for production
npm run preview      # Preview production build
npm run lint         # Run ESLint
```

### Database Commands
```bash
# PostgreSQL is locally installed and ready
# Connection will be added in Phase 1
createdb learning_platform_dev
createdb learning_platform_test
```

## Code Standards & Conventions

### TypeScript
- **Strict mode enabled** - Use proper typing throughout
- **Interface over type** for object definitions
- **Explicit return types** for functions
- **No any types** unless absolutely necessary

### React Patterns
- **Functional components** with hooks
- **TypeScript interfaces** for props
- **Custom hooks** for reusable logic
- **Context** for global state management
- **Error boundaries** for error handling

### Backend Patterns
- **Express middleware** for common functionality
- **Async/await** instead of callbacks
- **Proper error handling** with try/catch
- **Input validation** on all endpoints
- **JWT authentication** with refresh tokens

### File Naming
- **Components**: PascalCase (e.g., `UserProfile.tsx`)
- **Hooks**: camelCase starting with 'use' (e.g., `useAuth.ts`)
- **Utils**: camelCase (e.g., `apiClient.ts`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `API_ENDPOINTS.ts`)

### Code Organization
```
backend/src/
├── routes/          # API route handlers
├── middleware/      # Express middleware
├── models/          # Database models
├── services/        # Business logic
├── utils/           # Utility functions
└── types/           # TypeScript type definitions

frontend/src/
├── components/      # Reusable UI components
├── pages/           # Route components
├── hooks/           # Custom React hooks
├── contexts/        # React contexts
├── utils/           # Utility functions
└── types/           # TypeScript type definitions
```

## Current Project State

### ✅ Completed
- Modern React 19 + TypeScript frontend
- Express backend with security middleware
- CodeMirror 6 integration for code editing
- Tailwind CSS 4 styling system
- Development tooling (ESLint, Vite, Nodemon)

### 🔄 In Progress
- MVP planning and task breakdown
- Database schema design
- Authentication system planning

### ❌ Not Started
- PostgreSQL integration
- User authentication
- Course/lesson management
- Admin interface
- Testing framework

## Development Priorities

### Phase 1: Foundation (Weeks 1-2)
1. **Database Setup** - PostgreSQL integration, schema creation
2. **Authentication** - JWT-based auth system
3. **API Foundation** - RESTful API structure

### Phase 2: Core Features (Weeks 3-4)
1. **Content System** - Courses, lessons, progress tracking
2. **Learning Interface** - Lesson player, code execution
3. **User Dashboard** - Progress overview

### Phase 3: Content Management (Weeks 5-6)
1. **Admin Interface** - Course creation tools
2. **Content Editor** - Rich lesson editor
3. **Publishing Workflow** - Draft/publish system

### Phase 4: Polish (Weeks 7-8)
1. **Gamification** - Points, badges, achievements
2. **Production Prep** - Security, performance, deployment
3. **Testing** - Unit, integration, E2E tests

## Key Files to Understand

### Current Implementation
- `backend/src/index.ts` - Main Express server
- `frontend/src/App.tsx` - Main React component with tech demos
- `frontend/src/main.tsx` - React app entry point
- `backend/package.json` & `frontend/package.json` - Dependencies

### Planning Documents
- `docs/completion_plan.md` - MVP roadmap
- `docs/tasks.md` - Detailed task breakdown
- `docs/planning.md` - Technical architecture decisions
- `docs/brainstorming.md` - Original project vision

## Development Guidelines

### When Working on Tasks
1. **Check tasks.md** for current priorities and dependencies
2. **Update task status** as you work (in_progress → completed)
3. **Follow the database schema** defined in planning.md
4. **Maintain TypeScript strict typing** throughout
5. **Add error handling** for all async operations
6. **Test locally** before marking tasks complete

### API Development
- Use **RESTful conventions** for endpoints
- Implement **input validation** with Joi or Zod
- Add **proper error responses** with consistent format
- Include **authentication middleware** for protected routes
- Use **async/await** for database operations

### Frontend Development
- Create **reusable components** in components/ directory  
- Use **TypeScript interfaces** for all props and data
- Implement **error boundaries** for error handling
- Add **loading states** for async operations
- Follow **responsive design** with Tailwind CSS

### Database Work
- Use **migrations** for schema changes
- Add **proper indexes** for query performance
- Implement **foreign key constraints** for data integrity
- Use **transactions** for multi-table operations
- Add **seed data** for development/testing

## Testing Strategy

### Unit Tests
- **Jest** for backend testing
- **React Testing Library** for component testing
- **Test database operations** with separate test DB
- **Mock external dependencies** (APIs, services)

### Integration Tests
- **API endpoint testing** with supertest
- **Database integration** testing
- **Authentication flow** testing

### E2E Tests
- **Cypress** for full user journey testing
- **Critical user paths**: registration → course → lesson completion
- **Admin workflows**: course creation and management

## Security Considerations

### Authentication
- **JWT tokens** with short expiration
- **Refresh token** mechanism
- **Password hashing** with bcrypt
- **Rate limiting** on auth endpoints

### API Security
- **Input validation** on all endpoints
- **SQL injection prevention** with parameterized queries
- **CORS configuration** for allowed origins
- **Security headers** with Helmet middleware

### Code Execution
- **Sandboxed environment** for user code
- **Timeout limits** for code execution
- **Resource restrictions** (memory, CPU)

## Common Issues & Solutions

### Development Issues
- **Port conflicts**: Backend uses 9000, frontend uses 9001
- **CORS errors**: Check backend CORS configuration
- **TypeScript errors**: Run `npm run build` to check all files
- **Database connection**: Ensure PostgreSQL is running locally

### Deployment Considerations
- **Environment variables** for database credentials
- **Build process** for frontend static files
- **Process management** with PM2 or similar
- **SSL certificates** for HTTPS in production

## AI Assistant Instructions

### When Helping with Development
1. **Always check current task status** in tasks.md
2. **Follow the established patterns** in existing code
3. **Maintain TypeScript strict typing** 
4. **Add proper error handling** for new code
5. **Update documentation** when adding new features
6. **Consider security implications** of new features
7. **Test changes locally** when possible

### Code Review Checklist
- [ ] TypeScript types are properly defined
- [ ] Error handling is implemented
- [ ] Security best practices followed
- [ ] Code follows project conventions
- [ ] No hardcoded credentials or secrets
- [ ] Responsive design considerations
- [ ] Performance implications considered

### When Stuck or Blocked
1. Check if dependencies are properly installed
2. Verify database connection and schema
3. Review error logs in both frontend and backend
4. Check network requests in browser dev tools
5. Validate environment configuration
6. Consider if task dependencies are complete

This context should help maintain consistency and quality throughout the development process.