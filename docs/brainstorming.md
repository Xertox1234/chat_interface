# Online Learning Platform: Project Plan

## 1. Core Concept

An interactive and engaging online platform for learning computer programming. The platform will differentiate itself through a highly interactive and narrated learning experience, moving beyond traditional video-based courses.

## 2. Core Features

### Content Delivery & Interaction
- **Narrated Lessons:** Audio narration to guide students through concepts, synchronized with on-screen elements.
- **Interactive Editor (CodeMirror 6):**
    - **Widgets & Decorators:** Enhance code with inline widgets and visual decorators to explain concepts directly within the code.
    - **Live State Management:** For complex, multi-step coding exercises that react to user input in real-time.
- **Interactive Learning Modules:**
    - **Code Puzzles:** Algorithmic and logic puzzles to solve.
    - **Quizzes:** Multiple choice and written questions to test knowledge.
- **Gamification:**
    - Points system for completing lessons and challenges.
    - Badges and achievements for milestones.
    - Leaderboards to foster friendly competition.

### Community & User Management
- **User Authentication:** Secure user registration and login (email/password, and potentially social logins).
- **User Profiles:** Public profiles to showcase progress, completed courses, and achievements.
- **Community Features:**
    - Discussion forums for each lesson or topic.
    - A space for users to share their solutions and provide feedback to others.

### Administration & Content Creation
- **Visual Course Builder:** An admin-only section using **React Flow** to visually map out course structures, lessons, quizzes, and interactive elements.
- **Content Player:** A dedicated interface that interprets the data from the React Flow builder to deliver the learning experience to the student.

## 3. Technical Stack & Infrastructure

- **Hosting:** VPS (Virtual Private Server).
- **AI Integration:** OpenAI API for potential features like AI-powered code explanations, feedback, or generating quiz questions.
- **Database:** Required for all user data, course content, and progress tracking.
- **Suggested Framework:** **Next.js** (React-based full-stack framework).

## 4. Next Steps & Open Questions

- ✅ **Database Choice:** PostgreSQL (locally installed and ready to use).
- Design the database schema for users, courses, lessons, and user progress.
- Plan the architecture for the React Flow course data and how the "player" will consume it.
- Flesh out the gamification and community features in more detail.
