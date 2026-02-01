const fs = require('fs');
const path = require('path');
const pool = require('../config/database');

const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('Running database migrations...');
    
    // Drop existing tables if they exist (in reverse order due to foreign keys)
    console.log('Dropping existing tables if they exist...');
    await client.query('DROP TABLE IF EXISTS note_tags CASCADE');
    await client.query('DROP TABLE IF EXISTS notes CASCADE');
    await client.query('DROP TABLE IF EXISTS tags CASCADE');
    await client.query('DROP TABLE IF EXISTS users CASCADE');
    
    // Drop existing function and triggers
    await client.query('DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE');
    
    // Now run the schema
    await client.query(schema);
    
    await client.query('COMMIT');
    console.log('Migrations completed successfully!');
    process.exit(0);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

migrate();
