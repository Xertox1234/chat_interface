import fs from 'fs';
import path from 'path';
import { pool } from '../config/database';
import logger from '../config/logger';

export class DatabaseMigrator {
  private migrationsPath: string;
  private migrationFilesPath: string;

  constructor() {
    this.migrationsPath = path.join(__dirname);
    this.migrationFilesPath = path.join(__dirname, 'migrations');
  }

  async createDatabase(): Promise<void> {
    logger.info('Creating database schema...');
    
    try {
      const schemaPath = path.join(this.migrationsPath, 'schema.sql');
      const schemaSQL = fs.readFileSync(schemaPath, 'utf8');
      
      // Execute schema creation
      await pool.query(schemaSQL);
      logger.info('Database schema created successfully');
    } catch (error) {
      const err = error as Error;
      logger.error('Error creating database schema:', { error: err.message, stack: err.stack });
      throw error;
    }
  }

  async seedDatabase(): Promise<void> {
    logger.info('Seeding database with initial data...');
    
    try {
      const seedPath = path.join(this.migrationsPath, 'seed.sql');
      const seedSQL = fs.readFileSync(seedPath, 'utf8');
      
      // Execute seed data insertion
      await pool.query(seedSQL);
      logger.info('Database seeded successfully');
    } catch (error) {
      const err = error as Error;
      logger.error('Error seeding database:', { error: err.message, stack: err.stack });
      throw error;
    }
  }

  async dropDatabase(): Promise<void> {
    logger.info('Dropping all database tables...');
    
    try {
      const dropSQL = `
        DROP TABLE IF EXISTS user_lesson_sessions CASCADE;
        DROP TABLE IF EXISTS cached_audio CASCADE;
        DROP TABLE IF EXISTS lesson_steps CASCADE;
        DROP TABLE IF EXISTS user_sessions CASCADE;
        DROP TABLE IF EXISTS user_achievements CASCADE;
        DROP TABLE IF EXISTS achievements CASCADE;
        DROP TABLE IF EXISTS course_enrollments CASCADE;
        DROP TABLE IF EXISTS user_progress CASCADE;
        DROP TABLE IF EXISTS lessons CASCADE;
        DROP TABLE IF EXISTS courses CASCADE;
        DROP TABLE IF EXISTS users CASCADE;
        DROP TYPE IF EXISTS user_role CASCADE;
        DROP TYPE IF EXISTS progress_status CASCADE;
        DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
      `;
      
      await pool.query(dropSQL);
      logger.info('Database tables dropped successfully');
    } catch (error) {
      const err = error as Error;
      logger.error('Error dropping database tables:', { error: err.message, stack: err.stack });
      throw error;
    }
  }

  async resetDatabase(): Promise<void> {
    logger.info('Resetting database...');
    await this.dropDatabase();
    await this.createDatabase();
    await this.seedDatabase();
    logger.info('Database reset completed');
  }

  async checkDatabaseExists(): Promise<boolean> {
    try {
      const result = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'users'
        );
      `);
      return result.rows[0].exists;
    } catch (error) {
      return false;
    }
  }

  async runMigrations(): Promise<void> {
    logger.info('Running database migrations...');
    
    try {
      // Ensure migrations table exists
      await pool.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version VARCHAR(255) PRIMARY KEY,
          applied_at TIMESTAMP DEFAULT NOW()
        );
      `);
      
      // Get list of applied migrations
      const appliedResult = await pool.query('SELECT version FROM schema_migrations ORDER BY version');
      const appliedMigrations = new Set(appliedResult.rows.map(row => row.version));
      
      // Get list of migration files
      const migrationFiles = fs.readdirSync(this.migrationFilesPath)
        .filter(file => file.endsWith('.sql'))
        .sort();
      
      for (const file of migrationFiles) {
        const version = file.replace('.sql', '');
        
        if (appliedMigrations.has(version)) {
          logger.info(`Migration ${version} already applied, skipping`);
          continue;
        }
        
        logger.info(`Applying migration ${version}...`);
        
        const migrationSQL = fs.readFileSync(path.join(this.migrationFilesPath, file), 'utf8');
        
        // Run migration in a transaction
        await pool.query('BEGIN');
        try {
          await pool.query(migrationSQL);
          await pool.query('INSERT INTO schema_migrations (version) VALUES ($1)', [version]);
          await pool.query('COMMIT');
          logger.info(`Migration ${version} applied successfully`);
        } catch (error) {
          await pool.query('ROLLBACK');
          throw error;
        }
      }
      
      logger.info('All migrations completed successfully');
    } catch (error) {
      const err = error as Error;
      logger.error('Migration failed:', { error: err.message, stack: err.stack });
      throw error;
    }
  }

  async initializeDatabase(): Promise<void> {
    logger.info('Initializing database...');
    
    const exists = await this.checkDatabaseExists();
    
    if (exists) {
      logger.info('Database already exists. Running migrations...');
      await this.runMigrations();
      return;
    }
    
    await this.createDatabase();
    await this.runMigrations();
    await this.seedDatabase();
    logger.info('Database initialization completed');
  }
}

// CLI interface
if (require.main === module) {
  const migrator = new DatabaseMigrator();
  const command = process.argv[2];

  async function runCommand() {
    try {
      switch (command) {
        case 'create':
          await migrator.createDatabase();
          break;
        case 'seed':
          await migrator.seedDatabase();
          break;
        case 'drop':
          await migrator.dropDatabase();
          break;
        case 'reset':
          await migrator.resetDatabase();
          break;
        case 'migrate':
          await migrator.runMigrations();
          break;
        case 'init':
        default:
          await migrator.initializeDatabase();
          break;
      }
    } catch (error) {
      const err = error as Error;
      logger.error('Migration failed:', { error: err.message, command, stack: err.stack });
      process.exit(1);
    } finally {
      await pool.end();
    }
  }

  runCommand();
}